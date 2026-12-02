/** Board cards — reading from the database. Server only. Every query is filtered by `scope` (lib/records/access.ts). */
import { randomBytes } from "node:crypto";

import { appConfig } from "@/app.config";
import { boardsConfig } from "@/boards.config";
import { one, query } from "@/lib/db";
import { money } from "@/lib/i18n";
import { dataScope, featureCheck } from "@/lib/records/access";
import { withExtra } from "@/lib/records/extra";
import { fieldProblems, relationKeys, relKey, renderLine, resolve, withComputed, type Relations, type Values } from "@/lib/records/fields";
import { asValues, ownValues, relationsFor, seedOnce, seedRecordExamples } from "@/lib/records/store";
import { recordsConfig } from "@/records.config";

import { boardProblems, columnOf } from "./check";
import type { BoardColumn, BoardConfig, ColumnKind } from "./config";

export type Card = {
  id: string;
  column: string;
  /** Order inside its column, smallest first. */
  position: number;
  title: string;
  values: Values;
  /** Read-only values the product works out on the server from other tables (lib/records/extra.ts): a sum of payments. */
  extra?: Values;
  /** Why it was refused — set by a drop on a refusal column. */
  reason: string | null;
  isExample: boolean;
  /** "YYYY-MM-DD" — the day the card was made (for reports by period). */
  createdOn: string;
};

if (process.env.NODE_ENV !== "production") {
  for (const p of boardProblems(boardsConfig, recordsConfig.map((r) => r.kind), fieldProblems)) console.warn(`[boards.config] ${p}`);
}

const fmt = { money, locale: appConfig.locale };
const isId = (id: unknown): id is string => typeof id === "string" && /^\d{1,18}$/.test(id);

export function boardOf(id: string): BoardConfig | null {
  return boardsConfig.find((b) => b.id === id) ?? null;
}

/** The `Relations` keys a board's relation fields choose from. */
export function relationKinds(board: BoardConfig): string[] {
  return relationKeys(board.fields);
}

// Columns ------------------------------------------------------------------------------------------------

/** Columns live in the database when the account makes them itself. */
export const columnsAreData = (board: BoardConfig): boolean => !!board.customColumns || !!board.many;

const newKey = () => "c" + randomBytes(6).toString("hex");

async function readColumns(scope: string, boardId: string, instance: string | null): Promise<BoardColumn[]> {
  const rows = await query<{ key: string; name: string; kind: string | null; position: number }>(
    "select key, name, kind, position::float8 as position from board_columns where scope = $1 and board = $2 and instance_id is not distinct from $3::bigint order by position, id",
    [scope, boardId, instance],
  );
  return rows.map((r) => ({ id: r.key, name: r.name, kind: (r.kind as ColumnKind | null) ?? undefined, position: Number(r.position) || 0 }));
}

export async function insertColumns(scope: string, boardId: string, instance: string | null, columns: readonly { id?: string; name: string; kind?: ColumnKind }[], from = 0): Promise<void> {
  for (const [i, c] of columns.entries()) {
    await query("insert into board_columns (scope, board, instance_id, key, name, kind, position) values ($1, $2, $3::bigint, $4, $5, $6, $7)", [scope, boardId, instance, c.id ?? newKey(), c.name.slice(0, 80), c.kind ?? null, from + i]);
  }
}

/**
 * The columns of a board as it stands now: the config's — or, when the account makes its own
 * (`customColumns`, `many`), the database's. A single board gets the config's set the first time it is opened.
 */
export async function columnsFor(scope: string, board: BoardConfig, instance: string | null = null): Promise<BoardColumn[]> {
  if (!columnsAreData(board)) return board.columns;
  let columns = await readColumns(scope, board.id, instance);
  if (!columns.length && !instance && (await seedOnce(scope, `columns:${board.id}`))) {
    await insertColumns(scope, board.id, null, board.columns);
    columns = await readColumns(scope, board.id, null);
  }
  return columns;
}

// Boards the account creates (`many`) --------------------------------------------------------------------

export type BoardTile = { id: string; name: string; isExample: boolean; cards: number; columns: { name: string; cards: number }[] };

/** The account's board of a kind by id — or null (an id of somebody else's board is nobody's). */
export async function instanceOf(scope: string, board: BoardConfig, id: unknown): Promise<{ id: string; name: string; isExample: boolean } | null> {
  if (!board.many || !isId(id)) return null;
  const row = await one<{ id: string; name: string; is_example: boolean }>("select id::text as id, name, is_example from board_instances where id = $1 and scope = $2 and board = $3", [id, scope, board.id]);
  return row ? { id: row.id, name: row.name, isExample: !!row.is_example } : null;
}

/** How many of the account's OWN boards of a kind — what `many.limit` counts (the example is free). */
export async function countBoards(scope: string, boardId: string): Promise<number> {
  const row = await one<{ n: number }>("select count(*)::int as n from board_instances where scope = $1 and board = $2 and not is_example", [scope, boardId]);
  return Number(row?.n ?? 0);
}

export async function insertBoard(scope: string, board: BoardConfig, name: string, columns: readonly { id?: string; name: string; kind?: ColumnKind }[], isExample = false): Promise<string> {
  const row = await one<{ id: string }>(
    "insert into board_instances (scope, board, name, position, is_example) values ($1, $2, $3, (select coalesce(max(position), 0) + 1 from board_instances where scope = $1 and board = $2), $4) returning id::text as id",
    [scope, board.id, name.slice(0, 120), isExample],
  );
  await insertColumns(scope, board.id, row!.id, columns);
  return row!.id;
}

export async function listBoards(scope: string, board: BoardConfig): Promise<BoardTile[]> {
  const [rows, columns, counts] = await Promise.all([
    query<{ id: string; name: string; is_example: boolean }>("select id::text as id, name, is_example from board_instances where scope = $1 and board = $2 order by position, id", [scope, board.id]),
    query<{ instance: string; key: string; name: string }>("select instance_id::text as instance, key, name from board_columns where scope = $1 and board = $2 and instance_id is not null order by position, id", [scope, board.id]),
    query<{ instance: string; key: string; n: number }>("select instance_id::text as instance, column_id as key, count(*)::int as n from board_cards where scope = $1 and board = $2 and instance_id is not null group by 1, 2", [scope, board.id]),
  ]);
  return rows.map((r) => {
    const mine = counts.filter((c) => c.instance === r.id);
    return {
      id: r.id,
      name: r.name,
      isExample: !!r.is_example,
      cards: mine.reduce((s, c) => s + Number(c.n), 0),
      columns: columns.filter((c) => c.instance === r.id).map((c) => ({ name: c.name, cards: Number(mine.find((m) => m.key === c.key)?.n ?? 0) })),
    };
  });
}

export type BoardsData = { board: string; boards: BoardTile[] };

/** Everything `<BoardsGrid>` needs, for the signed-in account: `<BoardsGrid {...(await loadBoards("projects"))} />`. */
export async function loadBoards(boardId: string): Promise<BoardsData> {
  const board = boardOf(boardId);
  if (!board?.many) throw new Error(`boards.config.ts: board "${boardId}" has no "many"`);
  const scope = await dataScope();
  await seedBoardExamples(scope, board);
  return { board: boardId, boards: await listBoards(scope, board) };
}

// Cards --------------------------------------------------------------------------------------------------

type Row = { id: string; column_id: string; position: number; title: string; data: unknown; reason: string | null; is_example: boolean; created_on: string };

// ponytail: the whole board goes to the browser — fine to ~3000 cards; past that archive the closed columns or page them.
/** The board's cards, with the product's extra values on them. `instance` — one board of a `many` kind; "all" — every board of the kind (a «My tasks» list). */
export async function listCards(scope: string, board: BoardConfig, instance: string | null | "all" = null, columns?: readonly BoardColumn[]): Promise<Card[]> {
  const rows = await query<Row>(
    `select id::text as id, column_id, position::float8 as position, title, data, reason, is_example, to_char(created_at, 'YYYY-MM-DD') as created_on
     from board_cards where scope = $1 and board = $2 ${instance === "all" ? "" : "and instance_id is not distinct from $3::bigint"} order by position, id limit 3000`,
    instance === "all" ? [scope, board.id] : [scope, board.id, instance],
  );
  const known = { columns: columns ?? (instance === "all" ? [] : await columnsFor(scope, board, instance)) };
  const cards = rows.map<Card>((r) => ({
    id: r.id,
    column: known.columns.length ? columnOf(known, r.column_id) : r.column_id,
    position: Number(r.position) || 0,
    title: r.title,
    values: asValues(r.data),
    reason: r.reason,
    isExample: !!r.is_example,
    createdOn: r.created_on,
  }));
  return withExtra("cards", board.id, scope, cards);
}

/** How many of the person's OWN cards — what a plan's limit counts (examples are free). */
export async function countCards(scope: string, boardId: string): Promise<number> {
  const row = await one<{ n: number }>("select count(*)::int as n from board_cards where scope = $1 and board = $2 and not is_example", [scope, boardId]);
  return Number(row?.n ?? 0);
}

/** The place of a card that enters a column: on top of it, or (`addTo: "bottom"`) after its last card. Parameters: $1 scope, $2 board, $3 column, $4 instance. */
export const ENTER = (board: BoardConfig): string =>
  `(select ${board.addTo === "bottom" ? "coalesce(max(position), 0) + 1" : "coalesce(min(position), 1) - 1"} from board_cards where scope = $1 and board = $2 and column_id = $3 and instance_id is not distinct from $4::bigint)`;

/** The card's name: the board's `title` template over its values, or what was typed. */
export function cardTitle(board: BoardConfig, values: Values, relations: Relations, typed = ""): string {
  const named = board.title ? renderLine(board.title, [...board.fields, ...(board.computed ?? [])], withComputed(values, board.computed), fmt, relations) : typed.trim();
  return named.slice(0, 300) || board.noun.one;
}

/** What a column adds up, kept beside the data so totals need no JSON. */
export function cardAmount(board: BoardConfig, values: Values): number | null {
  const sum = board.sum ? withComputed(values, board.computed)[board.sum] : null;
  return typeof sum === "number" && Number.isFinite(sum) ? sum : null;
}

/**
 * A card made by the product's own code, not by a signed-in person: a student's answer, a webhook, a public
 * form. `scope` = the account it belongs to — the caller knows it, it never comes from the browser. Lands
 * where every card that enters a column lands. The plan's limit is the caller's to ask.
 */
export async function createCard(scope: string, boardId: string, input: { column?: string; instance?: string | null; title?: string; values: Record<string, unknown> }): Promise<string | null> {
  const board = boardOf(boardId);
  if (!board || !scope) return null;
  const instance = board.many ? ((await instanceOf(scope, board, input.instance))?.id ?? null) : null;
  if (board.many && !instance) return null;
  const columns = await columnsFor(scope, board, instance);
  const column = columns.find((c) => c.id === input.column) ?? columns[0];
  if (!column) return null;
  const { values, relations } = await ownValues(scope, board.fields, input.values ?? {});
  const row = await one<{ id: string }>(
    `insert into board_cards (scope, board, column_id, instance_id, position, title, amount, data) values ($1, $2, $3, $4::bigint, ${ENTER(board)}, $5, $6::numeric, $7::jsonb) returning id::text as id`,
    [scope, board.id, column.id, instance, cardTitle(board, values, relations, input.title), cardAmount(board, values), JSON.stringify(values)],
  );
  return row?.id ?? null;
}

/** Puts the config's example cards (and the example records they point at) into a new account — once. */
export async function seedBoardExamples(scope: string, board: BoardConfig): Promise<void> {
  const examples = resolve(board.examples) ?? [];
  if (!examples.length && !board.many?.example) return;
  if (!(await seedOnce(scope, `board:${board.id}`))) return;
  const kinds = relationKinds(board);
  for (const kind of kinds) if (!kind.includes(":")) await seedRecordExamples(scope, kind);
  // A kind of many boards: the examples live on an example board with the config's columns.
  const instance = board.many ? await insertBoard(scope, board, board.many.example ?? board.many.noun.one, board.columns, true) : null;
  const columns = await columnsFor(scope, board, instance);
  const relations = await relationsFor(scope, kinds);
  const idOf = (key: string, title: string) => relations[key]?.find((r) => r.title === title)?.id ?? null;
  for (const [i, e] of examples.entries()) {
    const values: Values = { ...e.values };
    for (const f of board.fields) {
      const v = values[f.key];
      // An example names what it links to by TITLE — here it becomes that one's id.
      if (f.type === "relation" && v != null) values[f.key] = idOf(relKey(f), String(v));
      else if (f.type === "tags" && v != null) values[f.key] = String(v).split(",").map((t) => idOf(relKey(f), t.trim())).filter(Boolean).join(",") || null;
      // A list with a default choice (the team: whoever is signed in) gives it to an example that names nobody.
      else if (f.type === "relation" && f.list) values[f.key] = relations[relKey(f)]?.find((r) => r.data.default)?.id ?? null;
    }
    const column = columns.find((c) => c.id === e.column) ?? columns[0];
    if (!column) continue;
    await query("insert into board_cards (scope, board, column_id, instance_id, position, title, amount, data, reason, is_example) values ($1, $2, $3, $4::bigint, $5, $6, $7::numeric, $8::jsonb, $9, true)", [
      scope,
      board.id,
      column.id,
      instance,
      i,
      // Called the way the board calls its cards (the title template), so another list can point at it by name.
      e.title ?? cardTitle(board, values, relations),
      cardAmount(board, values),
      JSON.stringify(values),
      column.kind === "refusal" ? (e.reason ?? null) : null,
    ]);
  }
}

export type BoardData = {
  board: string;
  cards: Card[];
  relations: Relations;
  /** The columns as they stand now (the config's, or the account's own). */
  columns: BoardColumn[];
  /** The account may add, rename, drag and delete columns here. */
  columnsEditable: boolean;
  /** One board of a `many` kind: which one. Null on a single board. */
  instance: { id: string; name: string } | null;
  /** "Download as a table": null — the board has none; otherwise open on this plan, or where to upgrade. */
  download: { open: boolean; upgradeHref: string | null } | null;
};

/** Everything `<Board>` and `<AddCardButton>` need, for the signed-in account: `const data = await loadBoard("requests")`. */
export async function loadBoard(boardId: string): Promise<BoardData> {
  const board = boardOf(boardId);
  if (!board || board.many) throw new Error(board ? `board "${boardId}" is a kind of many boards — open one with loadBoardOf("${boardId}", id)` : `boards.config.ts has no board "${boardId}"`);
  const scope = await dataScope();
  await seedBoardExamples(scope, board);
  return load(scope, board, null);
}

/** One board of a `many` kind, by the id from the address: null when the account has no such board (the page answers `notFound()`). */
export async function loadBoardOf(boardId: string, instanceId: string): Promise<BoardData | null> {
  const board = boardOf(boardId);
  if (!board?.many) throw new Error(`boards.config.ts: board "${boardId}" has no "many"`);
  const scope = await dataScope();
  const instance = await instanceOf(scope, board, instanceId);
  return instance ? load(scope, board, instance) : null;
}

async function load(scope: string, board: BoardConfig, instance: { id: string; name: string } | null): Promise<BoardData> {
  const boardId = board.id;
  const columns = await columnsFor(scope, board, instance?.id ?? null);
  const [cards, relations, feature] = await Promise.all([listCards(scope, board, instance?.id ?? null, columns), relationsFor(scope, relationKinds(board)), board.exportFeature ? featureCheck(board.exportFeature) : null]);
  return {
    board: boardId,
    cards,
    relations,
    columns,
    columnsEditable: columnsAreData(board),
    instance: instance ? { id: instance.id, name: instance.name } : null,
    download: feature ? { open: feature.ok, upgradeHref: feature.upgradeHref } : null,
  };
}
