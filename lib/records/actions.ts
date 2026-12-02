"use server";

/**
 * Everything a person changes in a table of records. Each action asks `dataScope()` first (an action is a
 * public endpoint) and every statement carries that scope — a row id from the browser is never trusted alone.
 */
import { revalidatePath } from "next/cache";

import { appConfig } from "@/app.config";
import { one, query } from "@/lib/db";
import { money } from "@/lib/i18n";

import { actorName, dataScope, featureCheck, limitCheck } from "./access";
import { recordSaved } from "./extra";
import { formatValue, relationKeys, withComputed } from "./fields";
import { countRecords, listRecordsFull, ownValues, recordsOf, recordTitle, relationsFor, removeRecordExamples } from "./store";
import { t } from "./t";

export type Result = { ok: true; id?: string } | { ok: false; message: string; upgradeHref?: string | null };

const isId = (id: unknown): id is string => typeof id === "string" && /^\d{1,18}$/.test(id);
const fmt = { money, locale: appConfig.locale };
const INVALID = { ok: false as const, message: t("Check the fields and try again.") };
const GONE = { ok: false as const, message: t("This record no longer exists — refresh the page.") };
/** Other screens show the same records (a board's card names its tourist, a «Today» list) — the whole app is refreshed, not one page. */
const changed = () => revalidatePath("/", "layout");

/** Create (`id` null) or change one record. */
export async function saveRecord(kind: string, id: string | null, input: { title: string; values: Record<string, unknown> }): Promise<Result> {
  const scope = await dataScope();
  const config = recordsOf(String(kind));
  if (!config || (id !== null && !isId(id))) return INVALID;
  // A read-only field is written by the product's own code: a NEW record may start with it, a change from the pop-up never touches it.
  const fields = id ? config.fields.filter((f) => !f.readOnly) : config.fields;
  const { values, missing, invalid, relations } = await ownValues(scope, fields, input?.values ?? {});
  if (invalid.length) return { ok: false, message: t("Check: {fields}", { fields: invalid.join(", ") }) };
  const title = recordTitle(config, values, relations, String(input?.title ?? ""));
  if (!config.title && !title) missing.unshift(config.titleLabel);
  if (missing.length) return { ok: false, message: t("Fill in: {fields}", { fields: missing.join(", ") }) };
  const data = JSON.stringify(values);
  if (id) {
    // `data || new`: keys the config does not list (what the product's own code keeps on the row) stay.
    const row = await one<{ id: string }>("update records set title = $4, data = data || $5::jsonb, updated_at = now() where id = $1 and scope = $2 and kind = $3 returning id::text as id", [id, scope, kind, title || config.noun.one, data]);
    if (!row) return GONE;
    await recordSaved(config.kind, scope, id);
    changed();
    return { ok: true, id };
  }
  const limit = await limitCheck(config.limit, await countRecords(scope, config.kind));
  if (!limit.ok) return { ok: false, message: t("Your plan keeps up to {n}. Upgrade to add more.", { n: limit.limit ?? 0 }), upgradeHref: limit.upgradeHref };
  const row = await one<{ id: string }>("insert into records (scope, kind, title, data) values ($1, $2, $3, $4::jsonb) returning id::text as id", [scope, config.kind, title || config.noun.one, data]);
  await recordSaved(config.kind, scope, row!.id);
  changed();
  return { ok: true, id: row!.id };
}

export async function deleteRecord(kind: string, id: string): Promise<Result> {
  const scope = await dataScope();
  const config = recordsOf(String(kind));
  if (!config || !isId(id)) return INVALID;
  await query("delete from records where id = $1 and scope = $2 and kind = $3", [id, scope, kind]);
  await query("delete from card_comments where scope = $1 and target = $2", [scope, `record:${id}`]).catch(() => undefined);
  changed();
  return { ok: true };
}

/** The row's quick action (records.config.ts → `quick`): what it sets comes from the config, never from the browser. */
export async function quickRecord(kind: string, id: string): Promise<Result> {
  const scope = await dataScope();
  const config = recordsOf(String(kind));
  if (!config?.quick || !isId(id)) return INVALID;
  const row = await one<{ id: string }>("update records set data = data || $4::jsonb, updated_at = now() where id = $1 and scope = $2 and kind = $3 returning id::text as id", [id, scope, kind, JSON.stringify(config.quick.set)]);
  if (!row) return GONE;
  await recordSaved(config.kind, scope, id);
  changed();
  return { ok: true, id };
}

/** The examples notice's button: example records, example board cards and the product's own example rows (`registerExamples`) go at once. */
export async function removeExamples(): Promise<void> {
  await removeRecordExamples(await dataScope());
  changed();
}

/** One CSV cell: quoted; a leading = + - @ is defused so a cell never runs as a formula. */
const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;

/** "Download as a table": the whole list as CSV text (the browser saves it). Refused when the plan does not include it. */
export async function exportRecords(kind: string): Promise<{ ok: true; csv: string } | { ok: false; message: string; upgradeHref?: string | null }> {
  const scope = await dataScope();
  const config = recordsOf(String(kind));
  if (!config) return INVALID;
  const feature = await featureCheck(config.exportFeature);
  if (!feature.ok) return { ok: false, message: t("This is available on a higher plan."), upgradeHref: feature.upgradeHref };
  const defs = [...config.fields, ...(config.computed ?? [])];
  const [rows, relations] = await Promise.all([listRecordsFull(scope, config.kind), relationsFor(scope, relationKeys(config.fields))]);
  const own = rows.filter((x) => !x.isExample);
  if (!own.length) return { ok: false, message: t("Examples are not downloaded — the file will have your own records once you add them.") };
  // Numbers leave bare (a spreadsheet must be able to add them up). A record named by a template has no name column of its own.
  const head = config.title ? [] : [config.titleLabel];
  const lines = [[...head, ...defs.map((d) => d.label)].map(cell).join(",")];
  for (const r of own) {
    const v = withComputed({ ...r.values, ...r.extra }, config.computed);
    lines.push([...(config.title ? [] : [cell(r.title)]), ...defs.map((d) => (d.type === "money" || d.type === "number" ? String(v[d.key] ?? "") : cell(formatValue(d, v[d.key], fmt, relations))))].join(","));
  }
  return { ok: true, csv: "﻿" + lines.join("\r\n") };
}

// Comments under a card (`comments: true`) ---------------------------------------------------------------

export type Comment = { id: string; author: string; body: string; at: string };

/** "record:<id>" / "card:<id>" of THIS account, or null. */
async function ownTarget(scope: string, target: unknown): Promise<string | null> {
  const m = typeof target === "string" ? /^(record|card):(\d{1,18})$/.exec(target) : null;
  if (!m) return null;
  const table = m[1] === "record" ? "records" : "board_cards";
  return (await one(`select 1 as x from ${table} where id = $1 and scope = $2`, [m[2], scope]).catch(() => null)) ? m[0] : null;
}

export async function listComments(target: string): Promise<Comment[]> {
  const scope = await dataScope();
  const own = await ownTarget(scope, target);
  if (!own) return [];
  const rows = await query<{ id: string; author: string; body: string; at: string }>(
    "select id::text as id, author, body, to_char(created_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as at from card_comments where scope = $1 and target = $2 order by id limit 500",
    [scope, own],
  );
  return rows;
}

/** Saved at once — a comment does not wait for the card's «Save». */
export async function addComment(target: string, body: string): Promise<{ ok: true; comments: Comment[] } | { ok: false; message: string }> {
  const scope = await dataScope();
  const own = await ownTarget(scope, target);
  const text = String(body ?? "").trim().slice(0, 4000);
  if (!own || !text) return { ok: false, message: t("Check the fields and try again.") };
  await query("insert into card_comments (scope, target, author, body) values ($1, $2, $3, $4)", [scope, own, await actorName(), text]);
  return { ok: true, comments: await listComments(own) };
}
