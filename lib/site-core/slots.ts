/**
 * Element slots — the address of every editable thing on the site, for the visual editor in Apiway.
 *
 * Every text, picture, button and card the site draws carries `data-slot="<id>"` and
 * `data-slot-kind="text|image|button|item|section"`. The id IS where its content lives in
 * `site.config.ts`, as a dotted path:
 *
 *   hero.title · hero.image · titles.services · services.2.name · business.stats.0.value
 *   slots.<section>.<key> · slots.<section>.<list>.3.<key>          (own sections, see Slot* helpers)
 *   section:<home ref>                                               (a home section: "section:faq", "section:custom:intro")
 *
 * A path that ends in a number is a card of a list (kind `item`): it can be moved, duplicated and
 * deleted. Section ids never change; a card's index is its place in the config list, so after a
 * move the editor renumbers the page with `remapSlot` (the same arithmetic Apiway applies to the config).
 *
 * Imports nothing: the site's editor script and Apiway both read it (the message contract below).
 */

/**
 * `block` — a container drawn by the design (a form, a group): it can be moved, sized and split into columns by hand.
 * `box` — something the design draws whose content is not edited here, only moved, sized and hidden: the header's
 * and the footer's pieces (`frame.logo`, `frame.menu.2`, `footer.phone`…) and invisible wrappers (`w.…`, below).
 */
export const SLOT_KINDS = ["text", "image", "button", "item", "section", "block", "box"] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];

/** A config path or `section:<ref>`: letters, digits, dashes, dots, `@n`, `:` of the section prefix. */
const SLOT_ID = /^(section:(custom:)?[a-z][a-z0-9-]*(@[0-9]{1,3})?|[a-zA-Z][\w-]*(@[0-9]{1,3})?(\.[\w-]+(@[0-9]{1,3})?)*)$/;
/** Keys a path may never walk through — the editor writes into a plain object by this path. */
const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);

export function isSlotId(id: unknown): id is string {
  return typeof id === "string" && id.length <= 200 && SLOT_ID.test(id) && !id.split(/[.:]/).some((s) => FORBIDDEN.has(s));
}

export function slotAttrs(id: string, kind: SlotKind): { "data-slot": string; "data-slot-kind": SlotKind } {
  return { "data-slot": id, "data-slot-kind": kind };
}

export const sectionSlot = (ref: string) => `section:${ref}`;

/**
 * A picture's place that has no picture yet (components/site-core/slots.tsx `SlotImage placeholder`): an image element
 * like any other — a file dropped on it replaces it — whose `<img>` holds this empty pixel and whose frame carries
 * `data-slot-empty` (the label is drawn by CSS from `data-slot-ph`, never an editable text).
 */
export const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/**
 * An invisible wrapper the design draws around elements (a row, a frame around a picture) has no slot of its own;
 * its address is its PLACE: `w.<anchor>.<i>.<j>…` — child after child from a home section (`custom-intro@2` stands
 * for `section:custom:intro@2`, `faq` for `section:faq`) or from the frame (`header`, `footer`). The same id makes a
 * CSS selector (tweaks on the published site, where the editor never runs) and finds the element in the editor.
 * A rebuilt section may move it: a tweak of a wrapper is over the design, like every tweak.
 */
const WRAP_ID = /^w\.([a-z][a-z0-9-]*(?:@[0-9]{1,3})?)((?:\.[0-9]{1,3}){1,24})$/;

/** The CSS selector of a slot: `[data-slot="…"]`, or a wrapper's place under its anchor. Null — not an address. */
export function slotSelector(slot: string): string | null {
  if (!isSlotId(slot)) return null;
  if (!slot.startsWith("w.")) return `[data-slot="${slot}"]`;
  const m = WRAP_ID.exec(slot);
  if (!m) return null;
  const anchor = m[1] === "header" || m[1] === "footer" ? `frame.${m[1]}` : `section:${m[1].replace(/^custom-/, "custom:")}`;
  return `[data-slot="${anchor}"]` + m[2].slice(1).split(".").map((n) => `>:nth-child(${Number(n) + 1})`).join("");
}

/** The anchor token of a wrapper id for an anchor's slot (`section:custom:intro` → `custom-intro`), or null. */
export function wrapAnchorOf(slot: string): string | null {
  if (slot === "frame.header" || slot === "frame.footer") return slot.slice(6);
  const ref = sectionRefOf(slot);
  return ref === null ? null : ref.replace(/^custom:/, "custom-");
}
export const sectionRefOf = (slot: string): string | null => (slot.startsWith("section:") ? slot.slice(8) : null);

/** `services.2` → { list: "services", index: 2 }; not a card → null. */
export function listItemOf(slot: string): { list: string; index: number } | null {
  const m = /^(.+)\.(\d{1,4})$/.exec(slot);
  return m && !slot.startsWith("section:") ? { list: m[1], index: Number(m[2]) } : null;
}

/** The own section's config key for a home ref: `custom:intro@2` → `intro@2`; a library section → null. */
export const customKeyOf = (ref: string): string | null => (ref.startsWith("custom:") ? ref.slice(7) : null);

/**
 * What the law puts on the site — the legal bar's documents and requisites, the form's consent tick. The canvas moves
 * and sizes them like anything else, but never hides or deletes them (Apiway's toolbar says why; the save refuses it).
 */
export const isRequiredSlot = (slot: string): boolean => /^(frame\.legal|footer\.(legal(\.\d{1,3})?|requisites)|leads\.consent)$/.test(slot);

/**
 * A card moved, was duplicated or removed in `list`: the slot's new id, by `map` (old index → new
 * index). An index missing from the map was removed → null. Slots outside the list are untouched.
 */
export function remapSlot(slot: string, list: string, map: Readonly<Record<number, number>>): string | null {
  const head = `${list}.`;
  if (!slot.startsWith(head)) return slot;
  const rest = slot.slice(head.length);
  const m = /^(\d{1,4})(\..*)?$/.exec(rest);
  if (!m) return slot;
  const to = map[Number(m[1])];
  return to === undefined ? null : `${head}${to}${m[2] ?? ""}`;
}

/** `slot` renamed from `from` to `to` when it is `from` itself or under it (a copied card or section). */
export function rebaseSlot(slot: string, from: string, to: string): string {
  if (slot === from) return to;
  return slot.startsWith(`${from}.`) ? `${to}${slot.slice(from.length)}` : slot;
}

// The message contract between the site (in the preview frame) and Apiway ------------------------------

/** Every message carries this tag; anything else on the channel is not ours. */
export const EDITOR_CHANNEL = "apiway-site-editor";

/**
 * What THIS copy of the site core understands, said in its "ready" message — Apiway never sends or saves what the site
 * cannot take (a site built on an older core says nothing: only its texts and pictures are edited; 2026-10-02 — a
 * `tweaks` field written into a site whose schema had none failed its build, and every build after it).
 *  - `tweaks` — hand-made changes (`tweaks` in site.config.ts): move, size, columns, hide, delete.
 *  - `group`  — several elements sized together by the handles of their common frame.
 *  - `style`  — a tweak may carry a look: bold, italic, text colour (`ink`), background (`fill`), corner radius
 *               (`round`), a picture shown whole (`whole`).
 *  - `theme`  — the whole site's colours and fonts are shown live (the "theme" command) and kept in style.json.
 *  - `place`  — the canvas of 2026-10-05: a picture's place with no picture says so (`select.empty`) and is emptied
 *               again by Undo; a click past the selection and Escape clear it; a list row is one element with its
 *               marker. Nothing new is written into the site — a core without it is simply brought up to date.
 *  - `levels` — 2026-10-05: H1, H2 and H3 each take a font family of their own (`fonts.h1…h3` in style.json), and an
 *               element dragged sideways leaves its neighbours where they stand.
 *  - `slides` — 2026-10-09: a presentation is edited slide by slide. The "slide" command shows ONE slide of the deck in
 *               its final frame (lib/site-core/editor-deck.ts — the PDF's frame, no motion) instead of the column of
 *               all slides, and the page says which slide stands there; with the editor off the same command scrolls
 *               the story to that slide. A core without it keeps the column.
 */
export const EDITOR_CAPS = ["tweaks", "group", "style", "theme", "place", "levels", "slides"] as const;
export type EditorCap = (typeof EDITOR_CAPS)[number];

export type Rect = { x: number; y: number; w: number; h: number };

/** A hand-made change of one element at one screen width — the same shape as `Tweak` in schema.ts (this file imports nothing). */
export type TweakData = {
  mt?: number; ml?: number; mb?: number; mr?: number; w?: number; h?: number; fit?: boolean; fs?: number; cols?: number; ib?: boolean; hidden?: boolean; split?: number[];
  /** The look (capability `style`). */
  bold?: boolean; italic?: boolean; whole?: boolean; ink?: string; fill?: string; round?: number;
};
/** The tweak keys that need the `style` capability. */
export const STYLE_TWEAK_KEYS = ["bold", "italic", "whole", "ink", "fill", "round"] as const;
export type TweakDeviceName = "desktop" | "phone";

const TWEAK_NUM: Record<string, [number, number]> = { mt: [-2000, 2000], ml: [-2000, 2000], mb: [-2000, 2000], mr: [-2000, 2000], w: [8, 4000], h: [8, 4000], fs: [6, 400], cols: [1, 6], round: [0, 200] };
const TWEAK_BOOL = new Set(["fit", "ib", "hidden", "bold", "italic", "whole"]);
const TWEAK_HEX = new Set(["ink", "fill"]);
const HEX = /^#[0-9a-fA-F]{6}$/;

/** A well-formed tweak, null for "back to the design", undefined for anything else. Pure. */
export function readTweak(v: unknown): TweakData | null | undefined {
  if (v === null) return null;
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const out: Record<string, number | boolean | number[] | string> = {};
  for (const [k, x] of Object.entries(v)) {
    if (TWEAK_HEX.has(k)) {
      if (typeof x !== "string" || !HEX.test(x)) return undefined;
      out[k] = x.toLowerCase();
    } else if (k === "split") {
      // A row's shares (its columns, left to right): 2–12 numbers, each 1–10000.
      if (!Array.isArray(x) || x.length < 2 || x.length > 12 || !x.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 1 && n <= 10000)) return undefined;
      (out as Record<string, unknown>).split = x.map((n) => Math.round(n));
    } else if (k in TWEAK_NUM) {
      const [lo, hi] = TWEAK_NUM[k];
      if (typeof x !== "number" || !Number.isFinite(x) || x < lo || x > hi || (k === "cols" && !Number.isInteger(x))) return undefined;
      out[k] = Math.round(x * 10) / 10;
    } else if (TWEAK_BOOL.has(k)) {
      if (typeof x !== "boolean") return undefined;
      if (x) out[k] = true;
    } else return undefined;
  }
  return out as TweakData;
}
const isDevice = (d: unknown): d is TweakDeviceName => d === "desktop" || d === "phone";

/** What the site tells Apiway. */
export type SiteToApiway =
  /** `active` — already in edit mode (it answers "start"); false — just loaded, waiting for it. */
  | { type: "ready"; path: string; slots: number; active: boolean; caps?: EditorCap[] }
  /** `dashed` — the invisible wrapper under the pointer, outlined dashed so the person sees it is there. */
  | { type: "hover"; slot: string | null; kind?: SlotKind; rect?: Rect; dashed?: Rect | null }
  /**
   * `box` — the card or section around the element (or the element itself): what dragging to a new place acts on.
   * `path` — the levels above it, outermost first (section › row › …): the breadcrumbs. `tweakSlot` — where the hand's
   * changes go when it is not the element itself (a picture filling a frame: the frame is sized). `row` — it stands
   * in a row of blocks: its side edges move the seam between them. `more` — the rest of a multiple selection.
   */
  | {
      type: "select";
      slot: string | null;
      kind?: SlotKind;
      rect?: Rect;
      text?: string;
      src?: string;
      box?: string;
      boxKind?: "item" | "section";
      kids?: number;
      path?: SlotRef[];
      tweakSlot?: string;
      row?: boolean;
      more?: SlotPick[];
      /** How the element looks now (computed) — what the inspector shows where no tweak says otherwise. */
      look?: SlotLook;
      /** A picture's place with no picture yet: Apiway offers «Upload a picture» / «Generate» at it. */
      empty?: boolean;
    }
  /** `gaps` — the top edge of every home section in the window (but the first): where the space between sections is pulled. */
  | { type: "rects"; hover?: Rect | null; select?: Rect | null; dashed?: Rect | null; more?: Rect[]; gaps?: SlotGap[] }
  /** A text is being typed in place (`slot`), or the typing ended (null) — Apiway shows the format bubble. */
  | { type: "editing"; slot: string | null }
  /** The right button pressed on the selection, at this point of the window — Apiway opens the canvas menu. */
  | { type: "menu"; x: number; y: number }
  /** Cmd/Ctrl+C, V, D pressed while the frame had the focus (never while a text is typed): Apiway's canvas clipboard. */
  | { type: "key"; key: ClipKey }
  /**
   * A picture file dropped on a picture (`slot`), at this point of the window: nothing is shown yet — Apiway asks what
   * to do with it. `back` — that picture is its section's backdrop; `backdrop` — the backdrop under it, when there is one.
   */
  | { type: "dropped"; file: Blob; x: number; y: number; slot: string; back?: boolean; backdrop?: string }
  /** `before` — what the text was (the undo shows it again). */
  | { type: "text"; slot: string; value: string; before?: string }
  | { type: "drop"; slot: string; target: string; after: boolean }
  | { type: "file"; slot: string; file: Blob }
  | { type: "escape" }
  /** The hand moved or sized an element (or reset it: null) at the screen width the frame has now. */
  | { type: "tweak"; slot: string; device: TweakDeviceName; tweak: TweakData | null }
  /** Several elements changed by one gesture (a group moved, aligned; a row's seam with its neighbour): one undo step. */
  | { type: "tweaks"; list: TweakItem[] }
  /** Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, Ctrl+Y pressed while the frame had the focus (never while a text is being typed). */
  | { type: "undo" }
  | { type: "redo" }
  /** Delete / Backspace pressed while the frame had the focus: Apiway deletes the selection (one undo step). */
  | { type: "delete" }
  /** A drag is running in the page (a move, a size, a selection frame) — Apiway takes its floating things out of the way. */
  | { type: "gesture"; on: boolean }
  /** The page's elements as a tree (the layers panel): slots in page order, `depth` — slots around each. */
  | { type: "tree"; nodes: TreeNode[] }
  /** Capability `slides`: the deck shows this slide alone, in its final frame (`count` — how many slides the page has). */
  | { type: "slide"; index: number; count: number }
  /** The slide in the frame as it stands now (its own markup) — Apiway's list of slides redraws that slide's thumbnail from it after a change by hand. */
  | { type: "slide-html"; index: number; html: string }
  /** For «Правки», from any viewer of the preview: a picture pasted in the frame, a file dragged over it. */
  | { type: "paste-image"; file: Blob }
  | { type: "dragenter" }
  /** The screenshot hotkey pressed while the frame had the focus (Alt+Shift+4 — an area, Alt+Shift+3 — all of it). */
  | { type: "hotkey"; action: ShotAction }
  /**
   * A key pressed with Ctrl, Cmd or Alt held while the frame had the focus — and it is not one of the built-in
   * screenshot hotkeys. Apiway's page compares it with the person's own screenshot shortcut (they can change it), so
   * that shortcut works with the focus in the preview too. Plain typing is never sent.
   */
  | { type: "chord"; key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }
  /**
   * The answer to "view?": which page the frame shows and where it is scrolled — the screenshot is taken there.
   * `title`, `slots` (every element inside the window, in the window's CSS px) and `sections` (all the page's
   * sections, in order) are the shot's «where»: Apiway tells the agent what is in the frame. A site core from
   * before them sends none — Apiway then says the place is not determined.
   */
  | { type: "view"; path: string; scrollY: number; width: number; height: number; title?: string; slots?: SlotPick[]; sections?: string[] };

/** What Apiway tells the site. */
export type ApiwayToSite =
  | { type: "start" }
  | { type: "stop" }
  /** `reveal` — scroll it into view when it is off screen (picked in the layers panel). */
  | { type: "select"; slot: string | null; reveal?: boolean }
  /** Outline an element as if hovered (the layers panel); null — none. */
  | { type: "peek"; slot: string | null }
  /** A text shown again as it was / as it is (undo, redo). */
  | { type: "set-text"; slot: string; value: string }
  /** A list's cards put in a new order: old index → new index (undo / redo of a drag). */
  | { type: "reorder"; list: string; map: Record<number, number> }
  /** Line up the selected elements (several), or spread them evenly. */
  | { type: "align"; how: AlignHow }
  /** Arrow keys pressed with the focus on Apiway: the selection moves by this many px (the page sends the tweaks back). */
  | { type: "nudge"; dx: number; dy: number }
  | { type: "edit-text"; slot: string }
  | { type: "set-image"; slot: string; file?: Blob; src?: string }
  | { type: "focus"; slot: string; x: number; y: number }
  | { type: "move"; slot: string; target: string; after: boolean }
  | { type: "remap"; list: string; map: Record<number, number> }
  | { type: "clone"; slot: string; as: string; rebase: [string, string][] }
  | { type: "remove"; slot: string }
  | { type: "hide"; slot: string; hidden: boolean }
  /** A tweak set from Apiway's toolbar (columns, hide here, reset): the page redraws its sheet. */
  | { type: "tweak"; slot: string; device: TweakDeviceName; tweak: TweakData | null }
  /** The whole site's look shown live (capability `theme`): palette colours as CSS variables, fonts by family name. */
  | { type: "theme"; colors?: Partial<Record<ThemeColor, string>>; heading?: string; body?: string; h1?: string; h2?: string; h3?: string }
  /**
   * Capability `slides`: show this slide of the deck alone, in its final frame (null — the column of all slides again).
   * With the editor off — scroll the story to that slide.
   */
  | { type: "slide"; index: number | null }
  | { type: "view?" };

export type SlotRef = { slot: string; kind: SlotKind };
export type SlotPick = { slot: string; kind: SlotKind; rect: Rect; tweakSlot?: string };
export type TweakItem = { slot: string; device: TweakDeviceName; tweak: TweakData | null };
export type SlotGap = { slot: string; rect: Rect };
/** Computed px and colours (hex, or "" for none / not a plain colour). */
export type SlotLook = { fs: number; mt: number; ml: number; mb: number; mr: number; round: number; ink: string; fill: string };
export const CLIP_KEYS = ["copy", "paste", "duplicate"] as const;
export type ClipKey = (typeof CLIP_KEYS)[number];
/** The palette's colours (schema.ts `Palette`) — each is the CSS variable `--s-<name>` (theme.ts). */
export const THEME_COLORS = ["bg", "text", "muted", "primary", "primaryText", "accent", "surface", "border"] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];
export const themeVar = (c: ThemeColor): string => `--s-${c === "primaryText" ? "primary-text" : c}`;
export type TreeNode = { slot: string; kind: SlotKind; depth: number; label?: string };
export const ALIGN_HOWS = ["left", "center", "right", "top", "middle", "bottom", "spread-x", "spread-y"] as const;
export type AlignHow = (typeof ALIGN_HOWS)[number];

const isRect = (r: unknown): r is Rect =>
  !!r && typeof r === "object" && ["x", "y", "w", "h"].every((k) => Number.isFinite((r as Record<string, unknown>)[k]));
const isKind = (k: unknown): k is SlotKind => typeof k === "string" && (SLOT_KINDS as readonly string[]).includes(k);
const isBlob = (b: unknown): b is Blob => typeof Blob !== "undefined" && b instanceof Blob;
const optRect = (r: unknown) => r === undefined || r === null || isRect(r);

/**
 * Reads one message off `postMessage`: the right channel and a known, well-formed shape, or null.
 * Origin is the listener's check (`event.origin`), this is the shape — both sides run both.
 */
export function readSiteMessage(data: unknown): SiteToApiway | null {
  if (!data || typeof data !== "object" || (data as { source?: unknown }).source !== EDITOR_CHANNEL) return null;
  const m = data as Record<string, unknown>;
  switch (m.type) {
    case "ready":
      return typeof m.path === "string" && Number.isFinite(m.slots)
        ? { type: "ready", path: m.path.slice(0, 500), slots: Number(m.slots), active: m.active === true, caps: Array.isArray(m.caps) ? EDITOR_CAPS.filter((c) => (m.caps as unknown[]).includes(c)) : [] }
        : null;
    case "hover":
    case "select": {
      if (m.slot === null) return { type: m.type, slot: null };
      if (!isSlotId(m.slot) || !isKind(m.kind) || !isRect(m.rect)) return null;
      const base = { slot: m.slot, kind: m.kind, rect: m.rect };
      if (m.type === "hover") return { type: "hover", ...base, ...(isRect(m.dashed) ? { dashed: m.dashed } : {}) };
      const box = isSlotId(m.box) && (m.boxKind === "item" || m.boxKind === "section") ? { box: m.box, boxKind: m.boxKind as "item" | "section" } : {};
      const kids = Number.isInteger(m.kids) && (m.kids as number) >= 0 && (m.kids as number) < 1000 ? { kids: m.kids as number } : {};
      const path = listOf(m.path, 30, readRef);
      const more = listOf(m.more, 300, readPick);
      return {
        type: "select",
        ...base,
        ...box,
        ...kids,
        ...(typeof m.text === "string" ? { text: m.text.slice(0, 5000) } : {}),
        ...(typeof m.src === "string" ? { src: m.src.slice(0, 2000) } : {}),
        ...(path ? { path } : {}),
        ...(more?.length ? { more } : {}),
        ...(isSlotId(m.tweakSlot) ? { tweakSlot: m.tweakSlot } : {}),
        ...(m.row === true ? { row: true } : {}),
        ...(readLook(m.look) ? { look: readLook(m.look) as SlotLook } : {}),
        ...(m.empty === true ? { empty: true } : {}),
      };
    }
    case "rects": {
      if (!optRect(m.hover) || !optRect(m.select) || !optRect(m.dashed)) return null;
      const more = listOf(m.more, 300, (r) => (isRect(r) ? r : null));
      const gaps = listOf(m.gaps, 100, (g) => {
        const x = g as { slot?: unknown; rect?: unknown } | null;
        return x && typeof x === "object" && isSlotId(x.slot) && isRect(x.rect) ? { slot: x.slot, rect: x.rect } : null;
      });
      return { type: "rects", hover: (m.hover as Rect | null) ?? null, select: (m.select as Rect | null) ?? null, ...(m.dashed !== undefined ? { dashed: (m.dashed as Rect | null) ?? null } : {}), ...(more ? { more } : {}), ...(gaps ? { gaps } : {}) };
    }
    case "editing":
      return m.slot === null || isSlotId(m.slot) ? { type: "editing", slot: m.slot as string | null } : null;
    case "menu":
      return isPoint(m) ? { type: "menu", x: m.x, y: m.y } : null;
    case "key":
      return (CLIP_KEYS as readonly unknown[]).includes(m.key) ? { type: "key", key: m.key as ClipKey } : null;
    case "dropped":
      return isSlotId(m.slot) && isBlob(m.file) && isPoint(m)
        ? { type: "dropped", file: m.file, x: m.x, y: m.y, slot: m.slot, ...(m.back === true ? { back: true } : {}), ...(isSlotId(m.backdrop) ? { backdrop: m.backdrop } : {}) }
        : null;
    case "text":
      return isSlotId(m.slot) && typeof m.value === "string" && m.value.length <= 20_000
        ? { type: "text", slot: m.slot, value: m.value, ...(typeof m.before === "string" ? { before: m.before.slice(0, 20_000) } : {}) }
        : null;
    case "tweaks": {
      const list = listOf(m.list, 300, readTweakItem);
      return list?.length ? { type: "tweaks", list } : null;
    }
    case "undo":
    case "redo":
    case "delete":
      return { type: m.type };
    case "gesture":
      return { type: "gesture", on: m.on === true };
    case "tree": {
      const nodes = listOf(m.nodes, 3000, (n) => {
        const ref = readRef(n);
        const d = (n as { depth?: unknown }).depth;
        const label = (n as { label?: unknown }).label;
        return ref && Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 40 ? { ...ref, depth: d as number, ...(typeof label === "string" ? { label: label.slice(0, 80) } : {}) } : null;
      });
      return nodes ? { type: "tree", nodes } : null;
    }
    case "slide":
      return isIndex(m.index) && isIndex(m.count) ? { type: "slide", index: m.index, count: m.count } : null;
    case "slide-html":
      return isIndex(m.index) && typeof m.html === "string" && m.html.length <= 600_000 ? { type: "slide-html", index: m.index, html: m.html } : null;
    case "drop":
      return isSlotId(m.slot) && isSlotId(m.target) && typeof m.after === "boolean" ? { type: "drop", slot: m.slot, target: m.target, after: m.after } : null;
    case "file":
      return isSlotId(m.slot) && isBlob(m.file) ? { type: "file", slot: m.slot, file: m.file } : null;
    case "escape":
    case "dragenter":
      return { type: m.type };
    case "tweak": {
      const item = readTweakItem(m);
      return item ? { type: "tweak", ...item } : null;
    }
    case "paste-image":
      return isBlob(m.file) ? { type: "paste-image", file: m.file } : null;
    case "hotkey":
      return m.action === "region" || m.action === "full" ? { type: "hotkey", action: m.action } : null;
    case "chord":
      return typeof m.key === "string" && m.key.length <= 20 && [m.ctrlKey, m.metaKey, m.altKey, m.shiftKey].every((b) => typeof b === "boolean") && (m.ctrlKey || m.metaKey || m.altKey)
        ? { type: "chord", key: m.key, ctrlKey: !!m.ctrlKey, metaKey: !!m.metaKey, altKey: !!m.altKey, shiftKey: !!m.shiftKey }
        : null;
    case "view":
      if (typeof m.path !== "string" || !m.path.startsWith("/") || ![m.scrollY, m.width, m.height].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)) return null;
      {
        const slots = listOf(m.slots, VIEW_SLOTS, readPick);
        const sections = listOf(m.sections, 100, (x) => (isSlotId(x) ? x : null));
        return {
          type: "view",
          path: m.path.slice(0, 500),
          scrollY: m.scrollY as number,
          width: m.width as number,
          height: m.height as number,
          ...(typeof m.title === "string" ? { title: m.title.slice(0, 200) } : {}),
          ...(slots ? { slots } : {}),
          ...(sections ? { sections } : {}),
        };
      }
    default:
      return null;
  }
}

/** Every entry read by `read`, or null when it is not a list, is too long or has one bad entry. */
function listOf<T>(v: unknown, max: number, read: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > max) return null;
  const out: T[] = [];
  for (const x of v) {
    const r = read(x);
    if (r === null) return null;
    out.push(r);
  }
  return out;
}
const isIndex = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 10_000;
const isPoint = (m: Record<string, unknown>): m is Record<string, unknown> & { x: number; y: number } => [m.x, m.y].every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 100_000);
function readLook(v: unknown): SlotLook | null {
  const l = v as Record<string, unknown> | null;
  if (!l || typeof l !== "object") return null;
  const nums = ["fs", "mt", "ml", "mb", "mr", "round"].map((k) => l[k]);
  if (!nums.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 10_000)) return null;
  const hex = (x: unknown) => (typeof x === "string" && HEX.test(x) ? x.toLowerCase() : "");
  const [fs, mt, ml, mb, mr, round] = nums as number[];
  return { fs, mt, ml, mb, mr, round, ink: hex(l.ink), fill: hex(l.fill) };
}
function readRef(v: unknown): SlotRef | null {
  const r = v as { slot?: unknown; kind?: unknown } | null;
  return r && typeof r === "object" && isSlotId(r.slot) && isKind(r.kind) ? { slot: r.slot, kind: r.kind } : null;
}
function readPick(v: unknown): SlotPick | null {
  const ref = readRef(v);
  const r = v as { rect?: unknown; tweakSlot?: unknown };
  return ref && isRect(r.rect) ? { ...ref, rect: r.rect, ...(isSlotId(r.tweakSlot) ? { tweakSlot: r.tweakSlot } : {}) } : null;
}
function readTweakItem(v: unknown): TweakItem | null {
  const m = v as { slot?: unknown; device?: unknown; tweak?: unknown } | null;
  if (!m || typeof m !== "object") return null;
  const tweak = readTweak(m.tweak);
  return isSlotId(m.slot) && isDevice(m.device) && tweak !== undefined ? { slot: m.slot, device: m.device, tweak } : null;
}

const isIndexMap = (v: unknown): v is Record<number, number> =>
  !!v && typeof v === "object" && Object.entries(v).every(([k, n]) => /^\d{1,4}$/.test(k) && Number.isInteger(n) && (n as number) >= 0);

export function readApiwayMessage(data: unknown): ApiwayToSite | null {
  if (!data || typeof data !== "object" || (data as { source?: unknown }).source !== EDITOR_CHANNEL) return null;
  const m = data as Record<string, unknown>;
  switch (m.type) {
    case "start":
    case "stop":
      return { type: m.type };
    case "select":
      return m.slot === null || isSlotId(m.slot) ? { type: "select", slot: m.slot as string | null, ...(m.reveal === true ? { reveal: true } : {}) } : null;
    case "peek":
      return m.slot === null || isSlotId(m.slot) ? { type: "peek", slot: m.slot as string | null } : null;
    case "set-text":
      return isSlotId(m.slot) && typeof m.value === "string" && m.value.length <= 20_000 ? { type: "set-text", slot: m.slot, value: m.value } : null;
    case "reorder":
      return typeof m.list === "string" && isSlotId(m.list) && isIndexMap(m.map) ? { type: "reorder", list: m.list, map: m.map } : null;
    case "align":
      return (ALIGN_HOWS as readonly unknown[]).includes(m.how) ? { type: "align", how: m.how as AlignHow } : null;
    case "nudge":
      return [m.dx, m.dy].every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 100) ? { type: "nudge", dx: m.dx as number, dy: m.dy as number } : null;
    case "edit-text":
    case "remove":
      return isSlotId(m.slot) ? { type: m.type, slot: m.slot } : null;
    case "set-image":
      if (!isSlotId(m.slot)) return null;
      if (isBlob(m.file)) return { type: "set-image", slot: m.slot, file: m.file };
      // Only a picture address, never `javascript:`: the site puts it into an <img src>.
      return typeof m.src === "string" && /^(https:\/\/|\/(?!\/)|data:image\/)/.test(m.src) ? { type: "set-image", slot: m.slot, src: m.src } : null;
    case "focus":
      return isSlotId(m.slot) && [m.x, m.y].every((n) => typeof n === "number" && n >= 0 && n <= 100) ? { type: "focus", slot: m.slot, x: m.x as number, y: m.y as number } : null;
    case "move":
      return isSlotId(m.slot) && isSlotId(m.target) && typeof m.after === "boolean" ? { type: "move", slot: m.slot, target: m.target, after: m.after } : null;
    case "remap":
      return typeof m.list === "string" && isSlotId(m.list) && isIndexMap(m.map) ? { type: "remap", list: m.list, map: m.map } : null;
    case "clone":
      return isSlotId(m.slot) && isSlotId(m.as) && Array.isArray(m.rebase) && m.rebase.every((p) => Array.isArray(p) && p.length === 2 && p.every(isSlotId))
        ? { type: "clone", slot: m.slot, as: m.as, rebase: m.rebase as [string, string][] }
        : null;
    case "hide":
      return isSlotId(m.slot) && typeof m.hidden === "boolean" ? { type: "hide", slot: m.slot, hidden: m.hidden } : null;
    case "view?":
      return { type: "view?" };
    case "slide":
      return m.index === null || isIndex(m.index) ? { type: "slide", index: m.index as number | null } : null;
    case "tweak": {
      const item = readTweakItem(m);
      return item ? { type: "tweak", ...item } : null;
    }
    case "theme": {
      // Colours only as #rrggbb, fonts only as a family NAME (the page finds its own loaded face): nothing else reaches a style sheet.
      const colors: Partial<Record<ThemeColor, string>> = {};
      if (m.colors && typeof m.colors === "object") for (const c of THEME_COLORS) {
          const v = (m.colors as Record<string, unknown>)[c];
          if (typeof v === "string" && HEX.test(v)) colors[c] = v.toLowerCase();
        }
      const family = (v: unknown) => (typeof v === "string" && /^[\w .'-]{1,80}$/.test(v) ? v : undefined);
      const fonts = Object.fromEntries((["heading", "body", "h1", "h2", "h3"] as const).flatMap((k) => (family(m[k]) ? [[k, family(m[k]) as string]] : [])));
      return { type: "theme", ...(Object.keys(colors).length ? { colors } : {}), ...fonts };
    }
    default:
      return null;
  }
}

// Several elements as one object: their common frame and its handles -------------------------------------

/** The frame around several rects; null for none. */
export function unionRect(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
}

/**
 * A group sized by a handle of its common frame: `zone` (n, s, e, w or a corner) pulled by (dx, dy). The opposite
 * edge stays where it was and every rect keeps its share of the frame — it grows and moves away from that edge in
 * proportion. A corner keeps the frame's proportions (the larger pull wins); the frame never gets smaller than 8 px.
 */
export function scaleRects(rects: readonly Rect[], zone: string, dx: number, dy: number): Rect[] {
  const box = unionRect(rects);
  if (!box) return [];
  const sx = zone.includes("e") ? 1 : zone.includes("w") ? -1 : 0;
  const sy = zone.includes("s") ? 1 : zone.includes("n") ? -1 : 0;
  let kx = sx ? Math.max(8, box.w + sx * dx) / Math.max(1, box.w) : 1;
  let ky = sy ? Math.max(8, box.h + sy * dy) / Math.max(1, box.h) : 1;
  if (sx && sy) kx = ky = Math.max(kx, ky);
  // The edge that stays: the right one when the left is pulled, the bottom one when the top is.
  const ax = sx < 0 ? box.x + box.w : box.x;
  const ay = sy < 0 ? box.y + box.h : box.y;
  return rects.map((r) => ({ x: ax + (r.x - ax) * kx, y: ay + (r.y - ay) * ky, w: r.w * kx, h: r.h * ky }));
}

/** The origin of an address, or null: Apiway's own (from APIWAY_HOME_URL) on the site's side, the preview's on Apiway's. */
export function originOf(url: string | undefined): string | null {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

// Screenshots for «Правки» (Edits Pool) — shared by Apiway and the preview's own page -------------------

export type ShotAction = "region" | "full";

/** At most this many elements in a "view" answer (the page sends the first ones inside the window). */
export const VIEW_SLOTS = 300;

/**
 * A page that takes edit screenshots itself (App Factory's editor, the preview's own tab) carries this attribute on
 * <html>; whoever else catches the screenshot keys first (Apiway's browser extension) fires this event on `window`
 * instead of opening its own editor — ONE screenshot editor for every way in.
 */
export const SHOT_PAGE_ATTR = "data-apiway-edits-shot";
export const SHOT_EVENT = "apiway:edits-shot";

/**
 * The screenshot editor for the preview's own tab is Apiway's — the same one as in App Factory — in a frame over
 * the page (`<Apiway>/code-apps/shot`). The frame says "shot-ready"; the page answers with its "view" at once
 * (`{ type: "shot-view", view }` — the tools open over the live page while the picture is still being taken) and
 * hands over the frozen frame when it is in (`{ type: "shot-frame", image: Blob, view }`; a site core older than
 * "shot-view" sends only this); the frame answers "shot-done" with the marked picture and
 * the «where», or "shot-cancel". The frame holds no session and no token: the page itself sends the edit.
 */
export const SHOT_EDITOR_PATH = "/code-apps/shot";

/**
 * Apiway's session recorder (voice the whole time, the screen optional — owner, 2026-11-04), framed by the owner's
 * preview the same way (lib/site-core/preview-record.ts). It says "rec-ready", then "rec-started", "rec-screen" { on },
 * "rec-draw" { tool | null } and "rec-alt" { on } (the page's drawing layer), "rec-done" { voice, video?, frames, total,
 * videoStart } or "rec-cancel"; the page answers "rec-start" and "rec-stroke" (a frame is due), keeps the timeline of
 * where the person was and sends the session itself.
 */
export const REC_EDITOR_PATH = "/code-apps/rec";

/**
 * Alt+Shift+4 (and Alt+Shift+3, kept for the hand that learned it): a screenshot of the whole preview, drawing mode
 * at once — one action; both answer the same. By the physical key (`code`): on a Mac, Option+Shift+4 types "›".
 */
export function shotHotkey(e: { altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; code: string }): ShotAction | null {
  // Cmd/Ctrl+Shift+E — the one-hand combo (2026-10-06); Apiway's own page also hears the person's own binding.
  if (!e.altKey && e.shiftKey && e.ctrlKey !== e.metaKey && e.code === "KeyE") return "region";
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null;
  return e.code === "Digit4" ? "region" : e.code === "Digit3" ? "full" : null;
}

/**
 * Is a captured frame (RGBA pixels, any size) still black — a display track before its first painted
 * frame? Black = nearly every sampled pixel darker than `level`. A dark site has some light pixels; a
 * blank frame has none.
 */
export function isBlankFrame(rgba: ArrayLike<number>, level = 12): boolean {
  let light = 0;
  let total = 0;
  for (let i = 0; i + 2 < rgba.length; i += 4) {
    total++;
    if (rgba[i] > level || rgba[i + 1] > level || rgba[i + 2] > level) light++;
  }
  return total === 0 || light / total < 0.005;
}

/**
 * The part of a captured tab frame (`frame`, device pixels) that shows an element at `el` (CSS px of a
 * page of size `page`): the preview's iframe inside the editor. Rounded and kept inside the frame. Pure.
 */
export function elementCrop(el: Rect, page: { w: number; h: number }, frame: { w: number; h: number }): Rect {
  const kx = frame.w / Math.max(1, page.w);
  const ky = frame.h / Math.max(1, page.h);
  const x = Math.max(0, Math.round(el.x * kx));
  const y = Math.max(0, Math.round(el.y * ky));
  return { x, y, w: Math.max(1, Math.min(frame.w - x, Math.round(el.w * kx))), h: Math.max(1, Math.min(frame.h - y, Math.round(el.h * ky))) };
}
