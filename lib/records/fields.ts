/**
 * Fields of a card — the shapes `records.config.ts` and `boards.config.ts` are written in, and the pure
 * arithmetic over them: cleaning what a form sent, formatting a value, filling a line template.
 * Safe for the browser and for tests: no database, no imports from the app.
 */

export type Value = string | number | null;
export type Values = Record<string, Value>;
/** `tone` — a status colour (the kit's StatusPill tones: ok · warn · danger · info · scheduled · neutral · solid): the table and the card's face then draw the value as a pill. */
export type Option = string | { value: string; label: string; tone?: string };

/**
 * `relation` — ONE linked thing; `tags` — SEVERAL of them (labels, people), stored as their ids joined by a
 * comma; `checklist` — items with a tick, stored as lines "[x] done" / "[ ] to do"; `switch` — yes / no;
 * `datetime` — a day with a time ("YYYY-MM-DDTHH:MM"); `url` and `email` are checked and drawn as links.
 */
export type FieldType = "text" | "number" | "money" | "date" | "datetime" | "select" | "textarea" | "relation" | "tags" | "checklist" | "url" | "email" | "switch";

export type FieldDef = {
  /** The key in the card's data. Never rename one that already holds data — add a new field instead. */
  key: string;
  label: string;
  type: FieldType;
  /** `select`: what to choose from. */
  options?: Option[];
  /** `relation` / `tags`: a kind from records.config.ts (the request's tourist, the lesson's student, the card's labels). */
  kind?: string;
  /** `relation` / `tags` to CARDS of a board (the payment's request): a board id from boards.config.ts — instead of `kind`. */
  board?: string;
  /** `relation` / `tags` to a list registered on the server (lib/records/extra.ts → `registerList`): "team" = the account's people. Instead of `kind`. */
  list?: string;
  /** Columns of the dialog's 4-column grid the field takes (a `textarea` and a `checklist` take all four by default). */
  span?: 1 | 2 | 3 | 4;
  /** The heading the field sits under in the dialog: who · what · when · money. */
  section?: string;
  required?: boolean;
  placeholder?: string;
  /** The value a NEW card starts with. A function is asked each time a card is opened (`() => today()`). */
  initial?: string | number | (() => string | number);
  /** Offered while the field is empty ("10% of the price") — one tap fills it in, never forced. */
  suggest?: (values: Values) => number | null;
  /** Shown in the pop-up as text, never edited there: the product's own code writes it (where a request came from). */
  readOnly?: boolean;
  /** Not shown in the pop-up at all (still a column, a filter, a line of the export): a technical value the screen sets. */
  hidden?: boolean;
};

/** A value worked out from the others ("left to pay"): shown read-only in the dialog, usable in lines and hints. */
export type ComputedDef = {
  key: string;
  label: string;
  type: "number" | "money" | "date" | "text";
  value: (values: Values) => Value;
  section?: string;
};

/** A linked record as the browser knows it. */
export type Related = { id: string; title: string; data: Values };
/** Relation key (`relKey`) → what `relation` and `tags` fields choose from. */
export type Relations = Record<string, Related[]>;

/** Where a relation field's choices live in `Relations`: the records kind, "board:<id>" or "list:<name>". */
export function relKey(f: Pick<FieldDef, "kind" | "board" | "list">): string {
  return f.board ? `board:${f.board}` : f.list ? `list:${f.list}` : (f.kind ?? "");
}

const isLink = (f: Pick<FieldDef, "type">) => f.type === "relation" || f.type === "tags";

/** The `Relations` keys a list of fields needs. */
export function relationKeys(fields: readonly Pick<FieldDef, "type" | "kind" | "board" | "list">[]): string[] {
  return [...new Set(fields.filter(isLink).map(relKey).filter(Boolean))];
}

export type Format = { money: (amount: number) => string; locale: string; today?: string };

const DAY = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const parseDay = (d: string) => Date.parse(d + "T00:00:00Z");

/** Dates are "YYYY-MM-DD" strings everywhere: a tour date or a deadline has no time zone. */
export function today(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** A date `days` from today — for example rows, so their deadlines stay near "now". Use it inside `examples: () => […]`. */
export function inDays(days: number, from = today()): string {
  return new Date(parseDay(from) + days * DAY).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`; negative = `to` is in the past. Null when either is not a date. */
export function daysBetween(from: Value | undefined, to: Value | undefined): number | null {
  if (typeof from !== "string" || typeof to !== "string" || !DATE.test(from) || !DATE.test(to)) return null;
  return Math.round((parseDay(to) - parseDay(from)) / DAY);
}

/** A number out of a value, 0 when it is not one — for sums in `computed` and `hints`. */
export function num(v: Value | undefined): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** "12 Oct" — the year only when it is not the current one. */
export function shortDate(date: string, locale: string, now = today()): string {
  if (!DATE.test(date)) return "";
  const sameYear = date.slice(0, 4) === now.slice(0, 4);
  try {
    return new Intl.DateTimeFormat(locale || "en", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" }).format(parseDay(date));
  } catch {
    return date;
  }
}

/**
 * A number as people type it: "1 500", "1,500", "1,500,000" (a comma before exactly three digits groups
 * thousands), "12,5" (a decimal comma), "1.500,50" / "1,500.50" (the later mark is the decimal one).
 */
export function parseNumber(text: string): number | null {
  const neg = /^\s*[-−]/.test(text);
  let s = text.replace(/[^\d.,]/g, "");
  if (!/\d/.test(s)) return null;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (comma >= 0) s = s.replace(/,(?=\d{3}(?!\d))/g, "").replace(",", ".");
  else if (s.indexOf(".") !== dot) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

export function optionList(field: Pick<FieldDef, "options">): { value: string; label: string; tone?: string }[] {
  return (field.options ?? []).map((o) => (typeof o === "string" ? { value: o, label: o } : o));
}

/** The ids a `tags` value holds ("12,15" → ["12", "15"]). */
export function tagIds(value: Value | undefined): string[] {
  return typeof value === "string" ? [...new Set(value.split(",").filter((x) => /^\d{1,18}$/.test(x)))] : [];
}

export type CheckItem = { text: string; done: boolean };

/** The items a `checklist` value holds: one per line, "[x] done" / "[ ] to do". */
export function checkItems(value: Value | undefined): CheckItem[] {
  if (typeof value !== "string") return [];
  return value
    .split("\n")
    .map((line) => /^\[( |x)\] (.+)$/.exec(line.trim()))
    .filter((m) => !!m)
    .map((m) => ({ done: m[1] === "x", text: m[2].trim() }));
}

export function checkText(items: readonly CheckItem[]): string {
  return items
    .filter((i) => i.text.trim())
    .map((i) => `[${i.done ? "x" : " "}] ${i.text.trim().replace(/\s+/g, " ")}`)
    .join("\n");
}

/** A value or a function that gives it — `examples` and `initial` may be either, so dates are counted when asked, not when the server started. */
export function resolve<T>(v: T | (() => T) | undefined): T | undefined {
  return typeof v === "function" ? (v as () => T)() : v;
}

/**
 * What a form sent → what is stored: only the config's keys, each by its type. Anything unreadable is
 * null (never a crash, never a stranger's key in the data). `missing` = labels of required fields left
 * empty; `invalid` = labels of an email / a link that was typed but is not one.
 */
export function cleanValues(fields: readonly FieldDef[], input: Record<string, unknown>): { values: Values; missing: string[]; invalid: string[] } {
  const values: Values = {};
  const missing: string[] = [];
  const invalid: string[] = [];
  for (const f of fields) {
    const raw = input[f.key];
    const text = raw == null ? "" : String(raw).trim();
    let v: Value = null;
    if (f.type === "number" || f.type === "money") v = typeof raw === "number" && Number.isFinite(raw) ? raw : parseNumber(text);
    else if (f.type === "date") v = DATE.test(text) ? text : null;
    else if (f.type === "datetime") v = DATETIME.test(text) ? text.slice(0, 16) : null;
    else if (f.type === "select") v = optionList(f).some((o) => o.value === text) ? text : null;
    else if (f.type === "relation") v = /^\d{1,18}$/.test(text) ? text : null;
    else if (f.type === "tags") v = tagIds(text).join(",") || null;
    else if (f.type === "checklist") v = checkText(checkItems(text)).slice(0, 4000) || null;
    else if (f.type === "switch") v = raw === true || ["yes", "true", "1", "on"].includes(text.toLowerCase()) ? "yes" : null;
    else if (f.type === "email") {
      v = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text.toLowerCase().slice(0, 300) : null;
      if (text && !v) invalid.push(f.label);
    } else if (f.type === "url") {
      const url = text && !/^[a-z][a-z0-9+.-]*:/i.test(text) ? "https://" + text : text;
      v = /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) ? url.slice(0, 2000) : null;
      if (text && !v) invalid.push(f.label);
    } else v = text ? text.slice(0, f.type === "textarea" ? 4000 : 300) : null;
    values[f.key] = v;
    if (f.required && v === null) missing.push(f.label);
  }
  return { values, missing, invalid };
}

/** The stored values plus the worked-out ones. A rule that throws gives null — a card never fails to draw. */
export function withComputed(values: Values, computed: readonly ComputedDef[] = []): Values {
  const out: Values = { ...values };
  for (const c of computed) {
    try {
      out[c.key] = c.value(out);
    } catch {
      out[c.key] = null;
    }
  }
  return out;
}

type Def = Pick<FieldDef, "key" | "type" | "options" | "kind" | "board" | "list"> & { label?: string };

/** One value as a person reads it: money in the app's currency, a short date, the option's label, the linked record's name. */
export function formatValue(def: Def | undefined, value: Value | undefined, fmt: Format, relations: Relations = {}): string {
  if (value === null || value === undefined || value === "") return "";
  if (!def) return String(value);
  if (def.type === "money") return fmt.money(num(value));
  if (def.type === "number") return new Intl.NumberFormat(fmt.locale || "en", { maximumFractionDigits: 2 }).format(num(value));
  if (def.type === "date") return shortDate(String(value), fmt.locale, fmt.today);
  if (def.type === "datetime") return `${shortDate(String(value).slice(0, 10), fmt.locale, fmt.today)}, ${String(value).slice(11, 16)}`;
  if (def.type === "select") return optionList(def).find((o) => o.value === value)?.label ?? String(value);
  if (def.type === "relation") return relations[relKey(def)]?.find((r) => r.id === String(value))?.title ?? "";
  if (def.type === "tags") {
    const list = relations[relKey(def)] ?? [];
    return tagIds(value).map((id) => list.find((r) => r.id === id)?.title ?? "").filter(Boolean).join(", ");
  }
  if (def.type === "checklist") {
    const items = checkItems(value);
    return items.length ? `${items.filter((i) => i.done).length}/${items.length}` : "";
  }
  if (def.type === "switch") return def.label ?? String(value);
  return String(value);
}

/**
 * Fills a line template: "{destination} · {depart} · {nights} nights". Parts are split by " · "; a part
 * whose fields are all empty is dropped, so a half-filled card never shows "· · nights".
 */
export function renderLine(template: string, defs: readonly Def[], values: Values, fmt: Format, relations: Relations = {}): string {
  const byKey = new Map(defs.map((d) => [d.key, d]));
  return template
    .split(" · ")
    .map((part) => {
      let filled = 0;
      let asked = 0;
      const text = part.replace(/\{(\w+)\}/g, (_, key: string) => {
        asked++;
        const s = formatValue(byKey.get(key), values[key], fmt, relations);
        if (s) filled++;
        return s;
      });
      return asked > 0 && filled === 0 ? "" : text.trim();
    })
    .filter(Boolean)
    .join(" · ");
}

/** Everything a search box should find a row by, lower-cased. */
export function searchText(title: string, defs: readonly Def[], values: Values, fmt: Format, relations: Relations = {}): string {
  return [title, ...defs.map((d) => (d.type === "checklist" ? String(values[d.key] ?? "") : formatValue(d, values[d.key], fmt, relations)))].join(" ").toLowerCase();
}

/** What is wrong with a list of fields, in words for the builder. Empty = fine. */
export function fieldProblems(where: string, fields: readonly FieldDef[], computed: readonly ComputedDef[] = [], kinds: readonly string[] = []): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const f of [...fields, ...computed]) {
    if (!/^[a-z][a-zA-Z0-9_]*$/.test(f.key)) out.push(`${where}: field key "${f.key}" — use letters and digits, starting with a small letter`);
    if (seen.has(f.key)) out.push(`${where}: field key "${f.key}" is used twice`);
    seen.add(f.key);
    if (!f.label.trim()) out.push(`${where}: field "${f.key}" has no label`);
  }
  for (const f of fields) {
    if (f.type === "select" && !optionList(f).length) out.push(`${where}: select "${f.key}" has no options`);
    if (isLink(f) && !f.board && !f.list && !kinds.includes(f.kind ?? "")) out.push(`${where}: relation "${f.key}" points at "${f.kind ?? ""}" — no such kind in records.config.ts`);
    if (f.span !== undefined && ![1, 2, 3, 4].includes(f.span)) out.push(`${where}: field "${f.key}" span must be 1–4`);
    if (f.suggest && f.type !== "number" && f.type !== "money") out.push(`${where}: "suggest" on "${f.key}" works for number and money fields only`);
  }
  return out;
}

// records.config.ts -------------------------------------------------------------------------------------

export type RecordExample = { /** Left out when the kind has a `title` template. */ title?: string; values: Values };

export type RecordsConfig = {
  /** Stored in records.kind — never rename one that already holds data. */
  kind: string;
  /** The page that shows this table ("/app/tourists"). */
  path: string;
  /** How the product calls them: { one: "Tourist", many: "Tourists", add: "New tourist" }. */
  noun: { one: string; many: string; add: string };
  /** The label of the record's name field ("Name", "Company"). */
  titleLabel: string;
  /**
   * A template over the fields ("{request}") — then nobody types a name: the record is called by it (a payment
   * is called by its request). Leave it out and the pop-up starts with the name field.
   */
  title?: string;
  fields: FieldDef[];
  computed?: ComputedDef[];
  /** Field keys shown as the table's columns after the name, in this order. The first one stays on a phone. */
  columns: string[];
  /** The table's order: by this field instead of by the name ("created" = when it was added); `desc` — the newest / largest first. */
  sort?: { by: string; desc?: boolean };
  /** Field keys the table can be narrowed by — a small «…: all» list per key beside the search. */
  filters?: string[];
  /** Records that come by themselves (from a form, a bot) and nobody adds by hand: what the empty table says. */
  emptyText?: string;
  /** One action right in the row («Mark as done»): shown while `when` holds; a press sets `set` and says `done`. */
  quick?: { label: string; done: string; when: (values: Values) => boolean; set: Values };
  /** Notes with an author and a time under the card's fields, saved at once. */
  comments?: boolean;
  /** A gate key from plans.config.ts that caps how many records an account keeps (examples do not count). */
  limit?: string;
  /** A gate key that opens "Download as a table"; leave out and the button is there for everyone. */
  exportFeature?: string;
  /**
   * Rows a new account starts with, marked as examples. Write it as a function when it has dates —
   * `examples: () => [{ … inDays(5) }]` — so they are counted on the day the account is made. A relation's
   * value = the TITLE of an example record (or card) it points at.
   */
  examples?: RecordExample[] | (() => RecordExample[]);
};

export function recordsProblems(all: readonly RecordsConfig[]): string[] {
  const out: string[] = [];
  const kinds = all.map((r) => r.kind);
  for (const r of all) {
    const where = `records "${r.kind}"`;
    if (!/^[a-z][a-z0-9_-]*$/.test(r.kind)) out.push(`${where}: kind — small letters, digits and dashes`);
    if (kinds.filter((k) => k === r.kind).length > 1) out.push(`${where}: this kind is defined twice`);
    if (!r.path.startsWith("/")) out.push(`${where}: path must start with "/"`);
    out.push(...fieldProblems(where, r.fields, r.computed, kinds));
    const keys = new Set([...r.fields, ...(r.computed ?? [])].map((f) => f.key));
    // A value the product adds on the server (lib/records/extra.ts) becomes a column through a `computed` line that reads it.
    for (const c of r.columns) if (!keys.has(c)) out.push(`${where}: column "${c}" is not one of its fields`);
    if (r.sort && r.sort.by !== "created" && !keys.has(r.sort.by)) out.push(`${where}: sort "${r.sort.by}" is not one of its fields`);
    for (const c of r.filters ?? []) if (!r.fields.some((f) => f.key === c)) out.push(`${where}: filter "${c}" is not one of its fields`);
    if (r.title !== undefined && !/\{\w+\}/.test(r.title)) out.push(`${where}: title must name a field, like "{client}" — or leave it out for a typed name`);
    for (const k of Object.keys(r.quick?.set ?? {})) if (!r.fields.some((f) => f.key === k)) out.push(`${where}: quick sets "${k}" — not one of its fields`);
    let examples: RecordExample[] = [];
    try {
      examples = resolve(r.examples) ?? [];
    } catch {
      out.push(`${where}: examples() throws`);
    }
    for (const e of examples) for (const k of Object.keys(e.values)) if (!keys.has(k)) out.push(`${where}: example "${e.title ?? ""}" sets "${k}" — not one of its fields`);
    if (!r.title && examples.some((e) => !e.title)) out.push(`${where}: an example has no title`);
  }
  return out;
}
