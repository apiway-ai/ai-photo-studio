/**
 * The shape of `boards.config.ts` — a board described by data: its columns, the card's fields, what the
 * card's face shows, what a column adds up. Types only (the checks are in ./check.ts).
 */
import type { ComputedDef, FieldDef, Related, Values } from "@/lib/records/fields";

/** `open` — work in progress; `success` — done and won; `refusal` — lost (a drop here can ask why). */
export type ColumnKind = "open" | "success" | "refusal";
export type BoardColumn = { id: string; name: string; kind?: ColumnKind; /** Its place in the row — set for columns the account makes itself. */ position?: number };

/** A line under the card that asks for attention; `alert` = urgent (a red dot). */
export type Hint = { text: string; alert?: boolean };

export type HintContext = {
  /** "YYYY-MM-DD". */
  today: string;
  column: BoardColumn;
  /** The record a `relation` field points at ("tourist" → that tourist), or null. */
  related: (fieldKey: string) => Related | null;
};

/** What `moveAsk` offers: the field (a date or a text one), the value to start with, the question and one line under it. */
export type MoveAsk = { field: string; value: string; title: string; text?: string };

export type BoardExample = { column: string; title?: string; values: Values; /** For a card in a refusal column. */ reason?: string };

export type BoardConfig = {
  /** Stored in board_cards.board — never rename one that already holds cards. */
  id: string;
  /** The page that shows this board ("/app/requests"). With `many`: the page of the boards' tiles — a board itself opens at `<path>/<its id>`. */
  path: string;
  /** How the product calls a card: { one: "Request", many: "Requests", add: "New request" }. */
  noun: { one: string; many: string; add: string };
  /** In order, left to right. Column ids are stored — rename the names freely, never the ids. With `customColumns` / `many`: what a new board starts with. */
  columns: BoardColumn[];
  /**
   * The account makes its own columns: adds, renames, drags, marks one as closing, deletes (its cards move to
   * the first column). `columns` are then only the starting set; the rest lives in the database.
   */
  customColumns?: boolean;
  /**
   * SEVERAL boards of this kind per account (projects, pipelines): each with its own name, columns and cards.
   * `limit` — a gate key that caps how many boards an account keeps; `presets` — sets of columns «New board»
   * offers (none = `columns`); `example` — the name of the example board the `examples` cards go to. The
   * account always makes its own columns on such a board.
   */
  many?: { noun: { one: string; many: string; add: string }; limit?: string; presets?: { id: string; name: string; columns: string[] }[]; example?: string };
  /**
   * What the card is called. A template over its fields ("{tourist}") — then nobody types a title;
   * leave it out and the pop-up starts with a «Title» field.
   */
  title?: string;
  fields: FieldDef[];
  computed?: ComputedDef[];
  /** 0–4 lines of the card's face under its title, each a template: "{destination} · {depart}". A `checklist` field prints «2/4». */
  face: string[];
  /** `tags` and toned `select` fields drawn as coloured pills above the card's title: labels, people, a priority. */
  chips?: string[];
  /** A `date` field that is the card's deadline: its chip turns red once the day has passed (never in a `success` column) and yellow on the day. */
  due?: string;
  /** The field a column adds up (a money or number field, or a computed one). */
  sum?: string;
  /** Small lines on the card that ask for attention: «pay by 5 Oct», «check the passport». */
  hints?: (values: Values, ctx: HintContext) => Hint[];
  /** Given → a drop on a `refusal` column asks why, offering these. */
  refusalReasons?: string[];
  /**
   * A card that ENTERS a column can be offered a value for one of its fields (the next contact date after «Offer
   * sent», a comment on «Returned»): asked in a small dialog — the person confirms it, changes it or skips. Null = nothing to ask.
   */
  moveAsk?: (column: BoardColumn, values: Values, ctx: { today: string }) => MoveAsk | null;
  /** A line «+ Add …» at the bottom of every column: a title, Enter — and the card is there (needs a typed title: no `title` template). */
  quickAdd?: boolean;
  /** Where a card that enters a column lands: on top (the default — the newest request first) or at the bottom (a task list). */
  addTo?: "top" | "bottom";
  /** Notes with an author and a time under the card's fields, saved at once. */
  comments?: boolean;
  /** A gate key from plans.config.ts that caps how many cards an account keeps (examples do not count). */
  limit?: string;
  /** A gate key that opens "Download as a table" for the board's cards; leave out and the board has no download. */
  exportFeature?: string;
  /**
   * Cards a new account starts with, marked as examples. A relation's value = the TITLE of an example record.
   * Write it as a function when it has dates — `examples: () => [{ … inDays(5) }]` — so they are counted on
   * the day the account is made, not when the server started.
   */
  examples?: BoardExample[] | (() => BoardExample[]);
};
