"use server";

/**
 * Everything a person changes on a board. Each action asks `dataScope()` first (an action is a public
 * endpoint) and every statement carries that scope — a card id from the browser is never trusted alone.
 */
import { revalidatePath } from "next/cache";

import { appConfig } from "@/app.config";
import { one, query } from "@/lib/db";
import { money } from "@/lib/i18n";
import { dataScope, featureCheck, limitCheck } from "@/lib/records/access";
import { cleanValues, formatValue, withComputed } from "@/lib/records/fields";
import { countRecords, ownValues, recordsOf, relationsFor } from "@/lib/records/store";

import type { BoardColumn, BoardConfig } from "./config";
import { boardOf, cardAmount, cardTitle, columnsAreData, columnsFor, countBoards, countCards, ENTER, insertBoard, insertColumns, instanceOf, listCards, relationKinds } from "./store";
import { t } from "./t";

export type Result = { ok: true; id?: string } | { ok: false; message: string; upgradeHref?: string | null };

const isId = (id: unknown): id is string => typeof id === "string" && /^\d{1,18}$/.test(id);
const INVALID = { ok: false as const, message: t("Check the fields and try again.") };
const GONE = { ok: false as const, message: t("This card no longer exists — refresh the page.") };
const overLimit = (limit: { limit: number | null; upgradeHref: string | null }): Result => ({
  ok: false,
  message: t("Your plan keeps up to {n}. Upgrade to add more.", { n: limit.limit ?? 0 }),
  upgradeHref: limit.upgradeHref,
});
const fmt = { money, locale: appConfig.locale };
/** Other screens are made of the same cards (a «Today» list, a summary, the boards' tiles) — the whole app is refreshed, not one page. */
const changed = () => revalidatePath("/", "layout");

type Ctx = { scope: string; board: BoardConfig; instance: string | null; columns: BoardColumn[] };

/** The board a request is about, as this account has it: its instance (for a `many` kind) and its columns now. */
async function boardCtx(boardId: unknown, instanceId: unknown): Promise<Ctx | null> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  if (!board) return null;
  const instance = board.many ? ((await instanceOf(scope, board, instanceId))?.id ?? null) : null;
  if (board.many && !instance) return null;
  return { scope, board, instance, columns: await columnsFor(scope, board, instance) };
}

/** The same for an existing card — the card itself says which board of the kind it is on. */
async function cardCtx(boardId: unknown, cardId: unknown): Promise<Ctx | null> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  if (!board || !isId(cardId)) return null;
  const card = await one<{ instance: string | null }>("select instance_id::text as instance from board_cards where id = $1 and scope = $2 and board = $3", [cardId, scope, board.id]);
  return card ? { scope, board, instance: card.instance, columns: await columnsFor(scope, board, card.instance) } : null;
}

export type CardInput = {
  column: string;
  /** A board of a `many` kind: which one a NEW card goes to. */
  instance?: string | null;
  /** Used when the board has no title template. */
  title?: string;
  values: Record<string, unknown>;
  /** Relation field key → the name of a NEW record typed right in the card. */
  newRelated?: Record<string, string>;
  reason?: string | null;
};

/** Create (`id` null) or change one card. */
export async function saveCard(boardId: string, id: string | null, input: CardInput): Promise<Result> {
  const ctx = id === null ? await boardCtx(boardId, input?.instance) : await cardCtx(boardId, id);
  if (!ctx) return id === null ? INVALID : GONE;
  const { scope, board, instance } = ctx;
  const column = ctx.columns.find((c) => c.id === input?.column);
  if (!column) return INVALID;
  // A read-only field is written by the product's own code: a NEW card may start with it, a change from the pop-up never touches it.
  const fields = id ? board.fields.filter((f) => !f.readOnly) : board.fields;
  const { values, missing, invalid, relations } = await ownValues(scope, fields, input.values ?? {});
  if (invalid.length) return { ok: false, message: t("Check: {fields}", { fields: invalid.join(", ") }) };

  // A NEW linked record typed right in the card is created below, once everything else is fine.
  const toCreate: { key: string; kind: NonNullable<ReturnType<typeof recordsOf>>; name: string }[] = [];
  for (const f of fields) {
    if (f.type !== "relation" || values[f.key] || f.board || f.list) continue;
    const kind = recordsOf(f.kind ?? "");
    const name = String(input.newRelated?.[f.key] ?? "").trim().slice(0, 300);
    if (!kind || !name) continue;
    toCreate.push({ key: f.key, kind, name });
    const at = missing.indexOf(f.label);
    if (at >= 0) missing.splice(at, 1);
  }
  const typedTitle = String(input.title ?? "").trim().slice(0, 300);
  if (!board.title && !typedTitle) missing.unshift(t("Title"));
  if (missing.length) return { ok: false, message: t("Fill in: {fields}", { fields: missing.join(", ") }) };

  if (!id) {
    const limit = await limitCheck(board.limit, await countCards(scope, board.id));
    if (!limit.ok) return overLimit(limit);
  }
  for (const n of toCreate) {
    const limit = await limitCheck(n.kind.limit, await countRecords(scope, n.kind.kind));
    if (!limit.ok) return overLimit(limit);
    const row = await one<{ id: string; title: string }>("insert into records (scope, kind, title) values ($1, $2, $3) returning id::text as id, title", [scope, n.kind.kind, n.name]);
    values[n.key] = row!.id;
    relations[n.kind.kind] = [...(relations[n.kind.kind] ?? []), { id: row!.id, title: row!.title, data: {} }];
  }

  const title = cardTitle(board, values, relations, typedTitle);
  const amount = cardAmount(board, values);
  const refusal = column.kind === "refusal";
  const reason = refusal ? String(input.reason ?? "").trim().slice(0, 300) || null : null;
  const data = JSON.stringify(values);

  if (id) {
    // `data || new`: keys the config does not list (what the product's own code keeps on the card) stay.
    await query(
      `update board_cards set title = $6, amount = $7::numeric, data = data || $8::jsonb,
         reason = case when $9::boolean then coalesce($10, reason) else null end,
         position = case when column_id = $3 then position else ${ENTER(board)} end, column_id = $3, updated_at = now()
       where id = $5 and scope = $1 and board = $2`,
      [scope, board.id, column.id, instance, id, title, amount, data, refusal, reason],
    );
    changed();
    return { ok: true, id };
  }
  const row = await one<{ id: string }>(
    `insert into board_cards (scope, board, column_id, instance_id, position, title, amount, data, reason)
     values ($1, $2, $3, $4::bigint, ${ENTER(board)}, $5, $6::numeric, $7::jsonb, $8) returning id::text as id`,
    [scope, board.id, column.id, instance, title, amount, data, reason],
  );
  changed();
  return { ok: true, id: row!.id };
}

/** `quickAdd`: one line at the bottom of a column — a title, Enter, and the card is there (at the column's end). */
export async function quickCard(boardId: string, instanceId: string | null, columnId: string, rawTitle: string): Promise<Result> {
  const ctx = await boardCtx(boardId, instanceId);
  const column = ctx?.columns.find((c) => c.id === columnId);
  const title = String(rawTitle ?? "").trim().slice(0, 300);
  if (!ctx || !column || !ctx.board.quickAdd || !title) return INVALID;
  const { scope, board, instance } = ctx;
  const limit = await limitCheck(board.limit, await countCards(scope, board.id));
  if (!limit.ok) return overLimit(limit);
  // Starts with the fields' `initial` values and the lists' default choices (its author as the assignee).
  const start: Record<string, unknown> = {};
  const relations = await relationsFor(scope, relationKinds(board));
  for (const f of board.fields) {
    const v = typeof f.initial === "function" ? f.initial() : f.initial;
    if (v !== undefined) start[f.key] = v;
    else if ((f.type === "relation" || f.type === "tags") && f.list) start[f.key] = relations[`list:${f.list}`]?.find((r) => r.data.default)?.id ?? "";
  }
  const { values } = await ownValues(scope, board.fields, start);
  const row = await one<{ id: string }>(
    `insert into board_cards (scope, board, column_id, instance_id, position, title, amount, data)
     values ($1, $2, $3, $4::bigint, (select coalesce(max(position), 0) + 1 from board_cards where scope = $1 and board = $2 and column_id = $3 and instance_id is not distinct from $4::bigint), $5, $6::numeric, $7::jsonb)
     returning id::text as id`,
    [scope, board.id, column.id, instance, title, cardAmount(board, values), JSON.stringify(values)],
  );
  changed();
  return { ok: true, id: row!.id };
}

/**
 * A drag on the board: a new column and/or a new place in it. `patch` — values the move sets on the way (what
 * `moveAsk` offered and the person confirmed): only the board's own plain fields, cleaned by their types.
 */
export async function moveCard(boardId: string, id: string, columnId: string, position: number, reason?: string | null, patch?: Record<string, unknown>): Promise<Result> {
  const ctx = await cardCtx(boardId, id);
  if (!ctx) return GONE;
  const { scope, board } = ctx;
  const column = ctx.columns.find((c) => c.id === columnId);
  if (!column || typeof position !== "number" || !Number.isFinite(position)) return INVALID;
  const why = column.kind === "refusal" ? String(reason ?? "").trim().slice(0, 300) || null : null;
  const fields = board.fields.filter((f) => f.type !== "relation" && f.type !== "tags" && patch && Object.prototype.hasOwnProperty.call(patch, f.key));
  const set = cleanValues(fields, patch ?? {}).values;
  const row = await one<{ id: string }>(
    `update board_cards set column_id = $4, position = $5, reason = case when $6::boolean then coalesce($7, reason) else null end,
       data = data || $8::jsonb, updated_at = now()
     where id = $1 and scope = $2 and board = $3 returning id::text as id`,
    [id, scope, board.id, column.id, position, column.kind === "refusal", why, JSON.stringify(set)],
  );
  if (!row) return GONE;
  changed();
  return { ok: true, id };
}

export async function deleteCard(boardId: string, id: string): Promise<Result> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  if (!board || !isId(id)) return INVALID;
  await query("delete from board_cards where id = $1 and scope = $2 and board = $3", [id, scope, board.id]);
  await query("delete from card_comments where scope = $1 and target = $2", [scope, `card:${id}`]).catch(() => undefined);
  changed();
  return { ok: true };
}

// Columns the account makes itself (`customColumns`, `many`) ---------------------------------------------

async function columnCtx(boardId: unknown, instanceId: unknown): Promise<Ctx | null> {
  const ctx = await boardCtx(boardId, instanceId);
  return ctx && columnsAreData(ctx.board) ? ctx : null;
}
const COLUMN = "scope = $1 and board = $2 and instance_id is not distinct from $3::bigint and key = $4";

export async function addColumn(boardId: string, instanceId: string | null, rawName: string): Promise<Result> {
  const ctx = await columnCtx(boardId, instanceId);
  const name = String(rawName ?? "").trim().slice(0, 80);
  if (!ctx || !name) return { ok: false, message: t("Give the column a name.") };
  if (ctx.columns.length >= 30) return INVALID;
  await insertColumns(ctx.scope, ctx.board.id, ctx.instance, [{ name }], Math.max(0, ...ctx.columns.map((c) => c.position ?? 0)) + 1);
  changed();
  return { ok: true };
}

/** Rename a column and/or mark it as the closing one (`closing`: cards in it are done — never overdue). */
export async function updateColumn(boardId: string, instanceId: string | null, key: string, input: { name?: string; closing?: boolean }): Promise<Result> {
  const ctx = await columnCtx(boardId, instanceId);
  const column = ctx?.columns.find((c) => c.id === key);
  if (!ctx || !column) return INVALID;
  const name = input?.name === undefined ? column.name : String(input.name).trim().slice(0, 80);
  if (!name) return { ok: false, message: t("Give the column a name.") };
  const kind = input?.closing === undefined ? (column.kind ?? null) : input.closing ? "success" : null;
  await query(`update board_columns set name = $5, kind = $6 where ${COLUMN}`, [ctx.scope, ctx.board.id, ctx.instance, key, name, kind]);
  changed();
  return { ok: true };
}

export async function moveColumn(boardId: string, instanceId: string | null, key: string, position: number): Promise<Result> {
  const ctx = await columnCtx(boardId, instanceId);
  if (!ctx || !ctx.columns.some((c) => c.id === key) || typeof position !== "number" || !Number.isFinite(position)) return INVALID;
  await query(`update board_columns set position = $5 where ${COLUMN}`, [ctx.scope, ctx.board.id, ctx.instance, key, position]);
  changed();
  return { ok: true };
}

/** The column goes; its cards move to the first column that is left — nothing is lost. The last column cannot be deleted. */
export async function deleteColumn(boardId: string, instanceId: string | null, key: string): Promise<Result> {
  const ctx = await columnCtx(boardId, instanceId);
  if (!ctx || !ctx.columns.some((c) => c.id === key)) return INVALID;
  const rest = ctx.columns.filter((c) => c.id !== key);
  if (!rest.length) return { ok: false, message: t("A board needs at least one column.") };
  await query("update board_cards set column_id = $5, reason = null where scope = $1 and board = $2 and instance_id is not distinct from $3::bigint and column_id = $4", [ctx.scope, ctx.board.id, ctx.instance, key, rest[0].id]);
  await query(`delete from board_columns where ${COLUMN}`, [ctx.scope, ctx.board.id, ctx.instance, key]);
  changed();
  return { ok: true };
}

// Boards the account creates (`many`) --------------------------------------------------------------------

export async function createBoard(boardId: string, input: { name: string; preset?: string }): Promise<Result> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  if (!board?.many) return INVALID;
  const name = String(input?.name ?? "").trim().slice(0, 120);
  if (!name) return { ok: false, message: t("Give the board a name.") };
  const limit = await limitCheck(board.many.limit, await countBoards(scope, board.id));
  if (!limit.ok) return overLimit(limit);
  const preset = board.many.presets?.find((p) => p.id === input?.preset);
  // A preset's last column is the closing one; the config's own set keeps its ids and kinds.
  const columns = preset ? preset.columns.map((n, i, all) => ({ name: n, kind: i === all.length - 1 && all.length > 1 ? ("success" as const) : undefined })) : board.columns;
  const id = await insertBoard(scope, board, name, columns);
  changed();
  return { ok: true, id };
}

export async function renameBoard(boardId: string, id: string, rawName: string): Promise<Result> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  const name = String(rawName ?? "").trim().slice(0, 120);
  if (!board?.many || !isId(id)) return INVALID;
  if (!name) return { ok: false, message: t("Give the board a name.") };
  if (!(await one("update board_instances set name = $4 where id = $1 and scope = $2 and board = $3 returning id", [id, scope, board.id, name]))) return GONE;
  changed();
  return { ok: true, id };
}

/** The board goes with its columns and cards (the browser asks first). */
export async function deleteBoard(boardId: string, id: string): Promise<Result> {
  const scope = await dataScope();
  const board = boardOf(String(boardId));
  if (!board?.many || !isId(id)) return INVALID;
  await query("delete from board_instances where id = $1 and scope = $2 and board = $3", [id, scope, board.id]);
  changed();
  return { ok: true };
}

// Download -----------------------------------------------------------------------------------------------

/** One CSV cell: quoted; a leading = + - @ is defused so a cell never runs as a formula. */
const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;

/** "Download as a table": the board's cards as CSV text — the stage, the fields, the worked-out values, the refusal reason. */
export async function exportCards(boardId: string, instanceId?: string | null): Promise<{ ok: true; csv: string } | { ok: false; message: string; upgradeHref?: string | null }> {
  const ctx = await boardCtx(boardId, instanceId);
  if (!ctx?.board.exportFeature) return INVALID;
  const { scope, board } = ctx;
  const feature = await featureCheck(board.exportFeature);
  if (!feature.ok) return { ok: false, message: t("This is available on a higher plan."), upgradeHref: feature.upgradeHref };
  const defs = [...board.fields, ...(board.computed ?? [])];
  const [cards, relations] = await Promise.all([listCards(scope, board, ctx.instance, ctx.columns), relationsFor(scope, relationKinds(board))]);
  const own = cards.filter((x) => !x.isExample);
  if (!own.length) return { ok: false, message: t("Examples are not downloaded — the file will have your own cards once you add them.") };
  const asks = !!board.refusalReasons?.length;
  const head = board.title ? [] : [t("Title")];
  const lines = [[t("Stage"), ...head, ...defs.map((d) => d.label), ...(asks ? [t("Refusal reason")] : [])].map(cell).join(",")];
  for (const c of own) {
    const v = withComputed({ ...c.values, ...c.extra }, board.computed);
    lines.push(
      [
        cell(ctx.columns.find((col) => col.id === c.column)?.name ?? ""),
        ...(board.title ? [] : [cell(c.title)]),
        ...defs.map((d) => (d.type === "money" || d.type === "number" ? String(v[d.key] ?? "") : cell(formatValue(d, v[d.key], fmt, relations)))),
        ...(asks ? [cell(c.reason ?? "")] : []),
      ].join(","),
    );
  }
  return { ok: true, csv: "﻿" + lines.join("\r\n") };
}
