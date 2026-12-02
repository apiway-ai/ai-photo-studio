/**
 * What the PRODUCT adds to records and board cards on the server — registered once in `lib/records/setup.ts`:
 *
 *   registerCardExtra("requests", async (scope, cards) => ({ [cardId]: { paid: 50000 } }))
 *     values worked out from OTHER tables (a sum of payments), read-only: `computed`, `hints`, the pop-up's
 *     worked-out lines and the export see them next to the card's own fields. To show one as a column or on
 *     the card's face, give it a `computed` line: `{ key: "paidShown", …, value: (v) => v.paid }`;
 *   registerRecordExtra("tourists", …) — the same for a kind of records;
 *   registerList("team", async (scope) => [{ id, title, data }]) — what a `relation` / `tags` field with
 *     `list: "team"` chooses from. An item with `data.default` is preselected in a NEW card; `data.color`
 *     (a StatusPill tone) colours its pill;
 *   registerRecordSaved("payments", async (scope, id) => …) — what else happens when a record of a kind is
 *     added or changed (the last payment moves its request to «Paid»);
 *   registerExamples("lessons", async (scope) => …) — how the product's OWN tables lose their example rows
 *     when the person presses «Remove examples» (records and board cards go by themselves).
 *
 * Server only. On globalThis: Next bundles pages and server actions apart, each with its own copy of a module.
 */
import type { Related, Values } from "./fields";

type Item = { id: string; values: Values };
export type ExtraFn = (scope: string, items: Item[]) => Promise<Record<string, Values>>;
export type ListFn = (scope: string) => Promise<Related[]>;
export type SavedFn = (scope: string, id: string) => Promise<void>;
export type ScopeFn = (scope: string) => Promise<void>;

type Registry = {
  cards: Map<string, ExtraFn>;
  records: Map<string, ExtraFn>;
  lists: Map<string, { list: ListFn; seed?: ScopeFn }>;
  saved: Map<string, SavedFn>;
  examples: Map<string, ScopeFn>;
};
const registry = ((globalThis as unknown as { __recordsExtra?: Registry }).__recordsExtra ??= { cards: new Map(), records: new Map(), lists: new Map(), saved: new Map(), examples: new Map() });
// A registry made by an older copy of this file (a dev server that kept running through an update) has no `examples`.
registry.examples ??= new Map();

export const registerCardExtra = (board: string, fn: ExtraFn): void => void registry.cards.set(board, fn);
export const registerRecordExtra = (kind: string, fn: ExtraFn): void => void registry.records.set(kind, fn);
/** `seed` — puts the list's own examples in place before an example that names one of them is stored. */
export const registerList = (name: string, list: ListFn, seed?: ScopeFn): void => void registry.lists.set(name, { list, seed });
export const registerRecordSaved = (kind: string, fn: SavedFn): void => void registry.saved.set(kind, fn);
export const registerExamples = (name: string, remove: ScopeFn): void => void registry.examples.set(name, remove);

export const listOf = (name: string, scope: string): Promise<Related[]> => registry.lists.get(name)?.list(scope).catch(() => []) ?? Promise.resolve([]);
export const seedList = async (name: string, scope: string): Promise<void> => void (await registry.lists.get(name)?.seed?.(scope));

/** After a record is added or changed. A rule that throws never fails the save. */
export async function recordSaved(kind: string, scope: string, id: string): Promise<void> {
  await registry.saved.get(kind)?.(scope, id).catch(() => undefined);
}

/** «Remove examples» for the product's own tables. One that throws never stops the others. */
export async function removeRegisteredExamples(scope: string): Promise<void> {
  for (const remove of registry.examples.values()) await remove(scope).catch(() => undefined);
}

/** Adds `extra` to each item. A rule that throws leaves the items as they are — a screen never fails to draw. */
export async function withExtra<T extends Item>(where: "cards" | "records", name: string, scope: string, items: T[]): Promise<(T & { extra?: Values })[]> {
  const fn = registry[where].get(name);
  if (!fn || !items.length) return items;
  const extra = await fn(scope, items).catch(() => null);
  return extra ? items.map((x) => (extra[x.id] ? { ...x, extra: extra[x.id] } : x)) : items;
}
