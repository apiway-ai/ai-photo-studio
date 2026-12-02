/** Records — reading from the database. Server only. Every query is filtered by `scope` (lib/records/access.ts). */
import { randomBytes } from "node:crypto";

import { appConfig } from "@/app.config";
import { one, query } from "@/lib/db";
import { money } from "@/lib/i18n";
import { recordsConfig } from "@/records.config";

import { dataScope, featureCheck } from "./access";
import { listOf, recordSaved, removeRegisteredExamples, seedList, withExtra } from "./extra";
import { cleanValues, recordsProblems, relationKeys, relKey, renderLine, resolve, tagIds, withComputed, type FieldDef, type RecordsConfig, type Related, type Relations, type Values } from "./fields";
// What the product registers for its records and boards (extra values, lists, example removers) — loaded with the store, so pages and actions both see it.
import "./setup";

export type RecordRow = {
  id: string;
  title: string;
  values: Values;
  /** Read-only values the product works out on the server from other tables (lib/records/extra.ts). */
  extra?: Values;
  isExample: boolean;
};

if (process.env.NODE_ENV !== "production") for (const p of recordsProblems(recordsConfig)) console.warn(`[records.config] ${p}`);

const fmt = { money, locale: appConfig.locale };

export function recordsOf(kind: string): RecordsConfig | null {
  return recordsConfig.find((r) => r.kind === kind) ?? null;
}

type Row = { id: string; title: string; data: unknown; is_example: boolean };

/** jsonb comes back parsed from Postgres and as text from some drivers — both become an object. */
export function asValues(data: unknown): Values {
  if (typeof data === "string") {
    try {
      return JSON.parse(data) as Values;
    } catch {
      return {};
    }
  }
  return data && typeof data === "object" ? (data as Values) : {};
}

// ponytail: the whole list goes to the browser (search and sort happen there) — fine to ~3000 rows; page and search on the server past that.
export async function listRecords(scope: string, kind: string): Promise<RecordRow[]> {
  const rows = await query<Row>("select id::text as id, title, data, is_example from records where scope = $1 and kind = $2 order by lower(title), id limit 3000", [scope, kind]);
  return rows.map((r) => ({ id: r.id, title: r.title, values: asValues(r.data), isExample: !!r.is_example }));
}

/** A kind's rows with the product's extra values on them — what the table and the export show. */
export async function listRecordsFull(scope: string, kind: string): Promise<RecordRow[]> {
  return withExtra("records", kind, scope, await listRecords(scope, kind));
}

/** How many of the person's OWN records of a kind — what a plan's limit counts (examples are free). */
export async function countRecords(scope: string, kind: string): Promise<number> {
  const row = await one<{ n: number }>("select count(*)::int as n from records where scope = $1 and kind = $2 and not is_example", [scope, kind]);
  return Number(row?.n ?? 0);
}

/**
 * What `relation` and `tags` fields choose from, by key (`relKey`): a records kind; "board:<id>" — a board's
 * cards (the board module registers them); "list:<name>" — a list registered in lib/records/extra.ts.
 */
export async function relationsFor(scope: string, keys: readonly string[]): Promise<Relations> {
  const out: Relations = {};
  for (const key of new Set(keys)) {
    if (key.startsWith("board:")) out[key] = await listOf(key, scope);
    else if (key.startsWith("list:")) out[key] = await listOf(key.slice(5), scope);
    else out[key] = (await listRecords(scope, key)).map<Related>((r) => ({ id: r.id, title: r.title, data: r.values }));
  }
  return out;
}

/** The linked thing a relation field's value points at — only when it is this account's; otherwise null. */
export async function findRelated(scope: string, field: FieldDef, id: unknown): Promise<Related | null> {
  if (id === null || id === undefined || id === "") return null;
  const key = relKey(field);
  return (await relationsFor(scope, [key]))[key]?.find((r) => r.id === String(id)) ?? null;
}

/**
 * What a form (or the product's own code) sent → what may be stored for this account: cleaned by type, every
 * link checked to be the same account's (an id of somebody else's row is dropped, never stored).
 */
export async function ownValues(scope: string, fields: readonly FieldDef[], input: Record<string, unknown>): Promise<{ values: Values; missing: string[]; invalid: string[]; relations: Relations }> {
  const { values, missing, invalid } = cleanValues(fields, input);
  const relations = await relationsFor(scope, relationKeys(fields.filter((f) => values[f.key])));
  for (const f of fields) {
    if (!values[f.key]) continue;
    const list = relations[relKey(f)] ?? [];
    if (f.type === "relation") {
      if (!list.some((r) => r.id === values[f.key])) values[f.key] = null;
    } else if (f.type === "tags") {
      values[f.key] = tagIds(values[f.key]).filter((id) => list.some((r) => r.id === id)).join(",") || null;
    } else continue;
    if (f.required && values[f.key] === null && !missing.includes(f.label)) missing.push(f.label);
  }
  return { values, missing, invalid, relations };
}

/** The record's name: the kind's `title` template over its values, or what was typed. */
export function recordTitle(config: RecordsConfig, values: Values, relations: Relations, typed = ""): string {
  const named = config.title ? renderLine(config.title, [...config.fields, ...(config.computed ?? [])], withComputed(values, config.computed), fmt, relations) : typed.trim();
  return named.slice(0, 300);
}

/**
 * A record made by the product's own code, not by a signed-in person: a request from a public form, a
 * subscriber a bot met. `scope` = the account it belongs to — the caller knows it (the page's owner), it never
 * comes from the browser. The plan's limit is the caller's to ask (`checkLimit(scope, key, used)`).
 */
export async function insertRecord(scope: string, kind: string, input: { title?: string; values: Record<string, unknown> }): Promise<string | null> {
  const config = recordsOf(kind);
  if (!config || !scope) return null;
  const { values, relations } = await ownValues(scope, config.fields, input.values ?? {});
  const title = recordTitle(config, values, relations, input.title) || config.noun.one;
  const row = await one<{ id: string }>("insert into records (scope, kind, title, data) values ($1, $2, $3, $4::jsonb) returning id::text as id", [scope, kind, title, JSON.stringify(values)]);
  if (row) await recordSaved(kind, scope, row.id);
  return row?.id ?? null;
}

/** «Was this already put here once?» — true the FIRST time for an account, so what a person removed never comes back. For the product's own example rows too. */
export async function seedOnce(scope: string, name: string): Promise<boolean> {
  return !!(await one("insert into data_seeds (scope, name) values ($1, $2) on conflict do nothing returning name", [scope, name]));
}

/** Puts the config's example rows into a new account — once: examples a person removed never come back. */
export async function seedRecordExamples(scope: string, kind: string): Promise<void> {
  const config = recordsOf(kind);
  const examples = resolve(config?.examples) ?? [];
  if (!config || !examples.length) return;
  if (!(await seedOnce(scope, `records:${kind}`))) return;
  // What the examples point at comes first: the linked kind's own examples, a linked board's example cards.
  for (const key of relationKeys(config.fields)) {
    if (key === kind) continue;
    if (key.startsWith("board:")) await seedList(key, scope);
    else if (!key.startsWith("list:")) await seedRecordExamples(scope, key);
  }
  const relations = await relationsFor(scope, relationKeys(config.fields));
  const idOf = (f: FieldDef, title: string) => relations[relKey(f)]?.find((r) => r.title === title)?.id ?? null;
  for (const e of examples) {
    const values: Values = { ...e.values };
    // An example names what it links to by TITLE — here it becomes that one's id.
    for (const f of config.fields) {
      const v = values[f.key];
      if (v == null) continue;
      if (f.type === "relation") values[f.key] = idOf(f, String(v));
      else if (f.type === "tags") values[f.key] = String(v).split(",").map((t) => idOf(f, t.trim())).filter(Boolean).join(",") || null;
    }
    const title = e.title ?? recordTitle(config, values, relations);
    await query("insert into records (scope, kind, title, data, is_example) values ($1, $2, $3, $4::jsonb, true)", [scope, kind, title || config.noun.one, JSON.stringify(values)]);
  }
}

/** ONE "remove the examples" for the whole product: example records, example board cards and boards, and what the product registered (`registerExamples`). */
export async function removeRecordExamples(scope: string): Promise<void> {
  // The board module may not be in this app — then its tables are simply not there.
  await query("delete from board_instances where scope = $1 and is_example", [scope]).catch(() => undefined);
  await query("delete from board_cards where scope = $1 and is_example", [scope]).catch(() => undefined);
  await query("delete from records where scope = $1 and is_example", [scope]);
  await removeRegisteredExamples(scope);
}

// A record's page for someone without an account ---------------------------------------------------------

/** The unguessable key of a record's own page (made on first ask, the same one afterwards). Put it into the product's public address: `/s/<key>`. */
export async function recordLink(scope: string, kind: string, id: string): Promise<string | null> {
  if (!/^\d{1,18}$/.test(id) || !(await one("select 1 as x from records where id = $1 and scope = $2 and kind = $3", [id, scope, kind]))) return null;
  const key = randomBytes(18).toString("base64url");
  await query("insert into record_links (key, scope, kind, record_id) values ($1, $2, $3, $4) on conflict (record_id) do nothing", [key, scope, kind, id]);
  return (await one<{ key: string }>("select key from record_links where record_id = $1", [id]))?.key ?? null;
}

/**
 * Who a key belongs to: the account (`scope`), the kind and the record — or null. The ONLY door for a page
 * and for the server actions of someone without an account: they take the key and nothing else, and read or
 * change only what hangs on this record.
 */
export async function recordByKey(key: unknown): Promise<{ scope: string; kind: string; record: RecordRow } | null> {
  if (typeof key !== "string" || !/^[\w-]{16,64}$/.test(key)) return null;
  const row = await one<Row & { scope: string; kind: string }>(
    "select r.id::text as id, r.title, r.data, r.is_example, l.scope, l.kind from record_links l join records r on r.id = l.record_id and r.scope = l.scope where l.key = $1",
    [key],
  );
  if (!row) return null;
  await query("update record_links set seen_at = now() where key = $1 and (seen_at is null or seen_at < now() - interval '10 minutes')", [key]).catch(() => undefined);
  return { scope: row.scope, kind: row.kind, record: { id: row.id, title: row.title, values: asValues(row.data), isExample: !!row.is_example } };
}

// The table's page ---------------------------------------------------------------------------------------

export type RecordsData = {
  kind: string;
  rows: RecordRow[];
  relations: Relations;
  /** "Download as a table": open on this plan, or where to upgrade. */
  exportOpen: boolean;
  upgradeHref: string | null;
};

/** Everything `<RecordsTable>` needs, for the signed-in account: `<RecordsTable {...(await loadRecords("tourists"))} />`. */
export async function loadRecords(kind: string): Promise<RecordsData> {
  const config = recordsOf(kind);
  if (!config) throw new Error(`records.config.ts has no kind "${kind}"`);
  const scope = await dataScope();
  await seedRecordExamples(scope, kind);
  const [rows, relations, feature] = await Promise.all([listRecordsFull(scope, kind), relationsFor(scope, relationKeys(config.fields)), featureCheck(config.exportFeature)]);
  return { kind, rows, relations, exportOpen: feature.ok, upgradeHref: feature.upgradeHref };
}
