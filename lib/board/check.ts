/**
 * What is wrong with `boards.config.ts`, in words for the builder — and where a card of a removed column goes.
 * Pure and import-free (the shapes below are the parts of BoardConfig these checks read), so it runs in tests.
 */
type FieldLike = { key: string; label: string; type: string; kind?: string };
type BoardLike = {
  id: string;
  path: string;
  columns: { id: string; kind?: string }[];
  title?: string;
  fields: FieldLike[];
  computed?: FieldLike[];
  face: string[];
  sum?: string;
  refusalReasons?: string[];
  chips?: string[];
  due?: string;
  quickAdd?: boolean;
  customColumns?: boolean;
  many?: unknown;
  examples?: Example[] | (() => Example[]);
};
type Example = { column: string; values: Record<string, unknown> };

/** A column the config no longer has shows its cards in the first column instead of losing them. */
export function columnOf(board: { columns: readonly { id: string }[] }, columnId: string): string {
  return board.columns.some((c) => c.id === columnId) ? columnId : (board.columns[0]?.id ?? columnId);
}

const keysOf = (template: string) => [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

/**
 * Empty = fine. `kinds` = the kinds of records.config.ts; `fieldProblems` = the fields' own check
 * (lib/records/fields) — passed in, so this file imports nothing.
 */
export function boardProblems<B extends BoardLike>(
  all: readonly B[],
  kinds: readonly string[],
  fieldProblems: (where: string, fields: B["fields"], computed: B["computed"], kinds: readonly string[]) => string[],
): string[] {
  const out: string[] = [];
  for (const b of all) {
    const where = `board "${b.id}"`;
    if (!/^[a-z][a-z0-9_-]*$/.test(b.id)) out.push(`${where}: id — small letters, digits and dashes`);
    if (all.filter((x) => x.id === b.id).length > 1) out.push(`${where}: this id is defined twice`);
    if (!b.path.startsWith("/")) out.push(`${where}: path must start with "/"`);
    if (b.columns.length < 2) out.push(`${where}: a board needs at least two columns`);
    const ids = b.columns.map((c) => c.id);
    for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) out.push(`${where}: column id "${id}" is used twice`);
    out.push(...fieldProblems(where, b.fields, b.computed, kinds));
    const defs = [...b.fields, ...(b.computed ?? [])];
    const keys = new Set(defs.map((f) => f.key));
    if (b.face.length > 4) out.push(`${where}: the card's face takes up to 4 lines (2–4 read best)`);
    for (const k of b.chips ?? []) {
      const d = b.fields.find((f) => f.key === k);
      if (!d || (d.type !== "tags" && d.type !== "select")) out.push(`${where}: chip "${k}" must be a tags or select field`);
    }
    if (b.due && b.fields.find((f) => f.key === b.due)?.type !== "date") out.push(`${where}: due "${b.due}" must be a date field`);
    if (b.quickAdd && b.title !== undefined) out.push(`${where}: quickAdd needs a typed title — leave "title" out`);
    for (const line of [...b.face, ...(b.title ? [b.title] : [])]) {
      for (const k of keysOf(line)) if (!keys.has(k) && k !== "reason") out.push(`${where}: "${line}" asks for "{${k}}" — not one of its fields`);
    }
    if (b.title !== undefined && !keysOf(b.title).length) out.push(`${where}: title must name a field, like "{client}" — or leave it out for a typed title`);
    if (b.sum) {
      const d = defs.find((f) => f.key === b.sum);
      if (!d || (d.type !== "money" && d.type !== "number")) out.push(`${where}: sum "${b.sum}" must be a money or number field`);
    }
    if (b.refusalReasons && !b.columns.some((c) => c.kind === "refusal")) out.push(`${where}: refusalReasons are set, but no column has kind "refusal"`);
    let examples: Example[] = [];
    try {
      examples = (typeof b.examples === "function" ? b.examples() : b.examples) ?? [];
    } catch {
      out.push(`${where}: examples() throws`);
    }
    for (const e of examples) {
      if (!ids.includes(e.column)) out.push(`${where}: an example sits in column "${e.column}" — no such column`);
      for (const k of Object.keys(e.values)) if (!b.fields.some((f) => f.key === k)) out.push(`${where}: an example sets "${k}" — not one of its fields`);
    }
  }
  return out;
}
