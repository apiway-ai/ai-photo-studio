/**
 * The visual editor's hands inside the site (Apiway App Factory → the preview → "Edit").
 *
 * Loaded ONLY in the preview, for the app's owner (components/site-core/PreviewBridge.tsx) — a published
 * site never ships it. It draws nothing of Apiway: it finds the element under the pointer (a `data-slot`,
 * lib/site-core/slots.ts, or an invisible wrapper around slots — `w.…`), tells Apiway where it is, and
 * carries out what Apiway says — change a text in place, show a new picture, put cards in a new order,
 * line elements up. Apiway draws the frame, the handles and the toolbar over the frame and writes every
 * change into site.config.ts as a version.
 *
 * The canvas works like Apiway's email canvas (owner, 2026-10-01: «возьми всё, что есть в канвасе писем»):
 *  - a click picks the TOPMOST MEANINGFUL element under the pointer (a text or a button first, then what lies on
 *    top: an inset picture over a background) — found with elementsFromPoint, so layers the design made
 *    click-through (`pointer-events:none`) do not hide their texts;
 *  - a click PAST the selection — a background, an invisible wrapper, a section's empty space — and Esc clear it
 *    (owner, 2026-10-05; the level above is picked in Apiway: the «↑» button, the layers panel); with nothing picked
 *    the same click picks that container. Alt/Option-click picks what lies under the picked element, Shift-click adds
 *    to the selection, a drag from an empty place draws a selection frame;
 *  - a list row drawn as a marker and one text (a dash, a dot, a number, a small icon beside the words) is ONE element:
 *    its frame hugs the marker, and moving, hiding or deleting the text takes the row (`markerRow`);
 *  - the selected element moves by its body and sizes by its edges (tweaks, lib/site-core/tweaks.ts); a side of a
 *    block standing in a row moves the seam of the row (`split`), a side growing into a neighbour narrows it;
 *  - while editing, form fields are not fields (no caret, no autofill), a picture is not a viewer, a link is not a link;
 *  - a drag from ANY empty place (a section's background, an invisible wrapper, the header, the footer) draws a
 *    selection frame that picks what it touches; several picked elements have one common frame, sized by its handles;
 *  - the frames follow their elements live: every animation frame the rects are measured and sent when they changed;
 *  - what Apiway's own parts need is only SAID here (2026-10-02, waves 2–3): a text being typed ("editing" — the format
 *    bubble), the right button ("menu"), Cmd/Ctrl+C / V / D ("key" — the canvas clipboard), a picture file dropped on a
 *    picture ("dropped" — Apiway asks what to do with it), the top edges of the sections ("rects.gaps" — the space
 *    between sections is pulled there), how the picked element looks ("select.look" — the inspector's numbers).
 *
 * Talks only to Apiway's own origin, both ways; anything else on the channel is ignored.
 */
import {
  EDITOR_CAPS,
  EDITOR_CHANNEL,
  EMPTY_IMAGE,
  rebaseSlot,
  readApiwayMessage,
  remapSlot,
  scaleRects,
  slotSelector,
  themeVar,
  THEME_COLORS,
  wrapAnchorOf,
  type AlignHow,
  type ApiwayToSite,
  type Rect,
  type SiteToApiway,
  type SlotGap,
  type SlotKind,
  type SlotLook,
  type SlotPick,
  type SlotRef,
  type TreeNode,
  type TweakData,
  type TweakDeviceName,
  type TweakItem,
} from "./slots";
import { deckFrame } from "./editor-deck";
import { deviceOfWidth, tweaksCss } from "./tweaks";

const DRAG_THRESHOLD = 5;
/** What a wrapper id is counted from: a home section, the header, the footer's own part. */
const ANCHOR = '[data-slot-kind="section"], [data-slot="frame.header"], [data-slot="frame.footer"]';
const FIELDS = "input, textarea, select";
/** What Cmd/Ctrl+C leaves in the system clipboard for an element that is not a text. */
const CLIP_MARK = "apiway-site-element";

export function startSiteEditor(origin: string): () => void {
  let active = false;
  let hoverEl: HTMLElement | null = null;
  let dashedEl: HTMLElement | null = null;
  /** The selection: the last picked first. One element almost always; several after Shift-click or a frame. */
  let picks: HTMLElement[] = [];
  let editing: { el: HTMLElement; before: string; beforeText: string } | null = null;
  let frame = 0;
  const cleanups: (() => void)[] = [];

  const post = (m: SiteToApiway) => window.parent.postMessage({ source: EDITOR_CHANNEL, ...m }, origin);
  const toRect = (r: DOMRect): Rect => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  /** A presentation: one slide in its final frame instead of the column (capability `slides`, editor-deck.ts). */
  const deck = deckFrame(post, () => sendTree());
  const imgIn = (el: HTMLElement): HTMLImageElement | null => (el instanceof HTMLImageElement ? el : el.querySelector("img"));
  /** What the person sees of an element: a picture's own rectangle, not its wrapper's (owner: «рамка выше фото»). */
  const frameOf = (el: HTMLElement): DOMRect => {
    const img = el.getAttribute("data-slot-kind") === "image" ? imgIn(el) : null;
    const r = img?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? r : (markerRow(el) ?? el).getBoundingClientRect();
  };
  const rectOf = (el: HTMLElement): Rect => toRect(frameOf(el));
  const sameBox = (a: Element, b: Element) => {
    const p = a.getBoundingClientRect();
    const q = b.getBoundingClientRect();
    return Math.abs(p.left - q.left) < 2 && Math.abs(p.top - q.top) < 2 && Math.abs(p.width - q.width) < 2 && Math.abs(p.height - q.height) < 2;
  };

  // What is an element of the canvas -------------------------------------------------------------------

  /** A wrapper's address: its place under its anchor (slots.ts `slotSelector` reads it back). */
  function wrapIdOf(el: Element): string | null {
    const anchor = el.parentElement?.closest(ANCHOR);
    const token = anchor ? wrapAnchorOf(anchor.getAttribute("data-slot") ?? "") : null;
    if (!anchor || !token) return null;
    const path: number[] = [];
    for (let at: Element = el; at !== anchor; at = at.parentElement as Element) {
      const i = Array.prototype.indexOf.call((at.parentElement as Element).children, at) as number;
      if (i < 0 || i > 999 || path.length >= 24) return null;
      path.unshift(i);
    }
    return `w.${token}.${path.join(".")}`;
  }
  /** An invisible box the design draws around content: no slot of its own, holds slots, has a size, is addressable. */
  function isWrapper(el: Element): el is HTMLElement {
    if (!(el instanceof HTMLElement) || el.hasAttribute("data-slot") || el.closest("[data-site-legal], [data-apiway-chrome]")) return false;
    if (!el.querySelector("[data-slot]") || !el.parentElement?.closest(ANCHOR)) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 4 && r.height >= 4;
  }
  const slotOf = (el: Element) => el.getAttribute("data-slot") ?? wrapIdOf(el) ?? "";
  const kindOf = (el: Element) => (el.getAttribute("data-slot-kind") ?? (el.hasAttribute("data-slot") ? "text" : "box")) as SlotKind;
  const texty = (el: Element) => kindOf(el) === "text" || kindOf(el) === "button";
  /** The element of the canvas a node belongs to: itself or the nearest slot / wrapper around it. */
  function meaningfulOf(node: Element | null): HTMLElement | null {
    for (let at = node; at && at !== document.body; at = at.parentElement) {
      if (at.hasAttribute("data-slot") && at instanceof HTMLElement) return at;
      if (isWrapper(at)) {
        // A row of a marker and one text is that text: a press on its dash picks the item, not an empty wrapper.
        const only = at.querySelectorAll<HTMLElement>("[data-slot]");
        return only.length === 1 && markerRow(only[0]) === at ? only[0] : at;
      }
    }
    return null;
  }
  /** Everything of the canvas under a point, the way a click means it: texts and buttons first, then top to bottom. */
  function candidatesAt(x: number, y: number): HTMLElement[] {
    const out: HTMLElement[] = [];
    for (const hit of document.elementsFromPoint(x, y)) {
      const m = meaningfulOf(hit);
      if (m && !out.includes(m)) out.push(m);
    }
    return [...out.filter(texty), ...out.filter((e) => !texty(e))];
  }
  /**
   * A group the design marks (`data-slot-group`: the row of network icons) is picked whole by the first click; a click
   * inside the picked group goes deeper, to the one icon (owner, 2026-10-02: «весь ряд как блок, глубже — иконка»).
   */
  function pickAt(x: number, y: number): HTMLElement | null {
    const el = candidatesAt(x, y)[0] ?? null;
    const group = el?.parentElement?.closest<HTMLElement>("[data-slot-group]") ?? null;
    const cur = picks[0] ?? null;
    const hit = group && cur !== group && !(cur && group.contains(cur)) ? group : el;
    // A slide in the frame: its empty ground is the slide itself (it is picked there, or in Apiway's list of slides).
    return deck.ground(hit) ?? hit;
  }
  /** Nothing to take here — a place a selection frame starts from: a background, an invisible wrapper, a container of elements. */
  const hollow = (el: HTMLElement | null): boolean =>
    !el || el.matches(ANCHOR) || kindOf(el) === "section" || kindOf(el) === "block" || isBackdrop(el) || deck.isSlide(el) || (kindOf(el) === "box" && !!el.querySelector("[data-slot]"));
  /**
   * What a drag by its body carries: an element, and a group picked whole — an invisible wrapper (owner, 2026-10-06:
   * «выбрал блок — а как мне схватить всё это и подвинуть вправо»; before, only its side handles took it, and in a row
   * those move the seam, so the picture beside it moved instead). A whole header / footer and a backdrop picture stay:
   * a drag from them draws a selection frame.
   */
  const carried = (el: HTMLElement): boolean => !isBackdrop(el) && !el.matches(ANCHOR) && (el.hasAttribute("data-slot") || isWrapper(el));
  /** One level up: the slot or the visible wrapper around it (a wrapper of the very same box is no level). */
  function parentOf(el: HTMLElement): HTMLElement | null {
    if (el.matches(ANCHOR)) return null;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.hasAttribute("data-slot")) return p;
      if (isWrapper(p) && !sameBox(p, el)) return p;
    }
    return null;
  }
  function levelsOf(el: HTMLElement): HTMLElement[] {
    const out: HTMLElement[] = [];
    for (let p = parentOf(el); p && out.length < 30; p = parentOf(p)) out.unshift(p);
    return out;
  }
  /**
   * What the hand sizes and moves: the element, or the frame it fills (a picture stretched over its wrapper: sizing
   * the picture alone would be clipped by the frame — owner: «тяну вправо — не тянется»).
   */
  function handTarget(el: HTMLElement): HTMLElement {
    if (kindOf(el) === "item" || kindOf(el) === "section") return el;
    const row = markerRow(el);
    if (row) return row;
    // In a slide's frame an element is sized and moved ITSELF: a picture that fills the slide has the slide's body for
    // its box, and an invisible wrapper is addressed by its place — which changes when slides change places.
    if (deck.slideOf(el)) return el;
    let at = el;
    for (let p = at.parentElement; p && !p.matches(ANCHOR) && !p.hasAttribute("data-slot") && sameBox(p, at) && wrapIdOf(p); p = p.parentElement) {
      // A frame of one picture (a badge over it goes along); a box of two pictures is a level of its own.
      const inner = at;
      if ([...p.querySelectorAll('[data-slot-kind="image"], [data-slot-kind="item"]')].some((s) => !inner.contains(s))) break;
      at = p;
    }
    return at;
  }
  /**
   * A list row drawn as a marker and ONE text — «— text», a dot, «01», a small icon beside the words: the row is the
   * element's box. Its frame hugs the marker too, and what the hand does to the text (move, size, hide, delete) is done
   * to the row, so the marker never stays behind (owner, 2026-10-05: a frame over a list picked the texts, not the dashes).
   * A marker is small (a few characters, or a piece up to 64 px); a heading with a link beside it is not a row.
   * ponytail: a native list marker (`list-style`, drawn outside the row's box) is not measured — draw the marker inside
   * the row; widen this when a design needs the native one.
   */
  function markerRow(el: HTMLElement): HTMLElement | null {
    const kind = el.getAttribute("data-slot-kind") ?? "text";
    if (kind !== "text" && kind !== "button") return null;
    const row = el.parentElement;
    if (!row || row === document.body || row.hasAttribute("data-slot") || row.matches(ANCHOR) || row.querySelectorAll("[data-slot]").length !== 1 || !wrapIdOf(row)) return null;
    let marks = 0;
    for (const n of row.childNodes) {
      if (n === el) continue;
      if (n.nodeType === Node.TEXT_NODE) {
        const text = n.textContent?.trim() ?? "";
        if (text.length > 4) return null;
        if (text) marks++;
      } else if (n instanceof HTMLElement || n instanceof SVGElement) {
        const r = n.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.width > 64 || r.height > 64) return null;
        marks++;
      }
    }
    const pseudo = (which: string) => !/^(|none|normal|""|'')$/.test(getComputedStyle(row, which).content ?? "");
    return marks || pseudo("::before") || pseudo("::after") ? row : null;
  }
  /** A picture that is the section's backdrop (half of it or more): a drag from it draws a selection frame. */
  function isBackdrop(el: HTMLElement): boolean {
    if (kindOf(el) !== "image") return false;
    // In a slide's frame a picture is a picture even when it fills the slide: a click picks IT, the hand moves and sizes it.
    if (deck.slideOf(el)) return false;
    const anchor = el.closest(ANCHOR);
    if (!anchor) return false;
    const a = anchor.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return r.width * r.height >= 0.5 * a.width * a.height;
  }
  const find = (slot: string, kinds?: readonly SlotKind[]): HTMLElement | null => {
    if (slot.startsWith("w.")) {
      const sel = slotSelector(slot);
      const el = sel ? document.querySelector<HTMLElement>(sel) : null;
      return el && (!kinds || kinds.includes("box")) ? el : null;
    }
    for (const el of document.querySelectorAll<HTMLElement>(`[data-slot="${CSS.escape(slot)}"]`)) if (!kinds || kinds.includes(kindOf(el))) return el;
    return null;
  };
  /** The card a drag puts in a new place: the element itself when it is one, else the nearest card around it. */
  const cardOf = (el: HTMLElement | null): HTMLElement | null => {
    for (let at = el; at; at = at.parentElement?.closest("[data-slot]") as HTMLElement | null) {
      const k = kindOf(at);
      if (k === "item") return at;
      if (k === "section") return null;
    }
    return null;
  };
  /** The card or section around an element — what Apiway names the element's box. */
  const boxOf = (el: HTMLElement): HTMLElement | null => {
    for (let at: HTMLElement | null = el; at; at = at.parentElement?.closest("[data-slot]") as HTMLElement | null) {
      const k = kindOf(at);
      if (k === "item" || k === "section") return at;
    }
    return null;
  };

  // Selection --------------------------------------------------------------------------------------------

  const primary = () => picks[0] ?? null;
  const pickOf = (el: HTMLElement): SlotPick => {
    const t = handTarget(el);
    return { slot: slotOf(el), kind: kindOf(el), rect: rectOf(el), ...(t !== el ? { tweakSlot: slotOf(t) } : {}) };
  };
  const refOf = (el: HTMLElement): SlotRef => ({ slot: slotOf(el), kind: kindOf(el) });

  function describe(el: HTMLElement): SiteToApiway {
    const kind = kindOf(el);
    const img = kind === "image" ? imgIn(el) : null;
    const box = boxOf(el);
    const target = handTarget(el);
    return {
      type: "select",
      slot: slotOf(el),
      kind,
      rect: rectOf(el),
      ...(box ? { box: slotOf(box), boxKind: kindOf(box) as "item" | "section" } : {}),
      ...(kind === "text" || kind === "button" ? { text: el.innerText } : {}),
      ...(img ? { src: img.currentSrc || img.src } : {}),
      kids: el.children.length,
      path: levelsOf(el).map(refOf),
      ...(target !== el ? { tweakSlot: slotOf(target) } : {}),
      ...(rowOf(target) ? { row: true } : {}),
      ...(picks.length > 1 ? { more: picks.slice(1).map(pickOf) } : {}),
      look: lookOf(el, target),
      ...(el.hasAttribute("data-slot-empty") ? { empty: true } : {}),
    };
  }
  /** `rgb(1, 2, 3)` → `#010203`; anything else (transparent, a gradient) → "". */
  const hexOf = (c: string): string => {
    const m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(c);
    return m && m[4] !== "0" ? "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("") : "";
  };
  /** How the element looks now, in px and hex — what the inspector shows where no tweak says otherwise. */
  function lookOf(el: HTMLElement, target: HTMLElement): SlotLook {
    const cs = getComputedStyle(el);
    // The margins are of what the hand moves (the frame a picture fills); the rest is the element's own.
    const box = getComputedStyle(target);
    const n = (v: string) => Math.round((parseFloat(v) || 0) * 10) / 10;
    const round = kindOf(el) === "image" ? getComputedStyle(imgIn(el) ?? el).borderTopLeftRadius : cs.borderTopLeftRadius;
    return { fs: n(cs.fontSize), mt: n(box.marginTop), ml: n(box.marginLeft), mb: n(box.marginBottom), mr: n(box.marginRight), round: Math.min(200, n(round)), ink: hexOf(cs.color), fill: hexOf(cs.backgroundColor) };
  }

  function announce() {
    const el = primary();
    post(el ? describe(el) : { type: "select", slot: null });
  }
  function select(el: HTMLElement | null) {
    picks = el ? [el] : [];
    announce();
  }
  /** Shift-click: in or out of the selection (the element picked last leads it). */
  function toggle(el: HTMLElement) {
    picks = picks.includes(el) ? picks.filter((p) => p !== el) : [el, ...picks];
    announce();
  }

  /**
   * The frames follow their elements LIVE (owner, 2026-10-02: a letter typed into a heading — «рамка не растянулась
   * вслед за текстом»): while the editor is on, every animation frame measures the hovered and the selected elements
   * and sends their rects when they changed — typing, a wrap, a window resize, fonts and pictures loading, a scroll,
   * an animation of the design are all the same case.
   */
  let sent = "";
  const measure = () => {
    if (picks.some((p) => !p.isConnected)) {
      picks = picks.filter((p) => p.isConnected);
      announce();
    }
    const el = primary();
    const m: SiteToApiway = {
      type: "rects",
      hover: hoverEl?.isConnected ? rectOf(hoverEl) : null,
      select: el ? rectOf(el) : null,
      dashed: dashedEl?.isConnected ? toRect(dashedEl.getBoundingClientRect()) : null,
      ...(picks.length > 1 ? { more: picks.slice(1).map(rectOf) } : {}),
      gaps: gapsNow(),
    };
    const key = JSON.stringify(m);
    if (key === sent) return;
    sent = key;
    post(m);
  };
  /**
   * The top edge of every home section in the window, but the first: Apiway draws the email canvas's gap handle there
   * and the space above the section is pulled by it (a tweak of the section's top margin). Not under a header that
   * stays on screen — its buttons are not to be covered.
   */
  function gapsNow(): SlotGap[] {
    if (!active) return [];
    const head = document.querySelector('[data-slot="frame.header"]');
    const stuck = head && ["fixed", "sticky"].includes(getComputedStyle(head).position) ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
    const out: SlotGap[] = [];
    [...document.querySelectorAll<HTMLElement>('[data-slot-kind="section"]')].forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (i > 0 && r.height > 0 && r.top >= stuck && r.top < window.innerHeight - 12) out.push({ slot: slotOf(el), rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: 12 } });
    });
    return out;
  }
  const tick = () => {
    frame = active ? requestAnimationFrame(tick) : 0;
    measure();
  };
  /** Say the rects again on the next frame even if they are the same (Apiway's own copy may be stale). */
  const schedule = () => {
    sent = "";
  };

  /** A drag runs / ended — said once each way (Apiway moves its floating things out of the hand's way). */
  let busy = false;
  const gesture = (on: boolean) => {
    if (busy === on) return;
    busy = on;
    post({ type: "gesture", on });
  };

  // The page's elements as a tree (the layers panel) — sent when the editor starts and after cards move.

  let treeTimer = 0;
  function sendTree() {
    clearTimeout(treeTimer);
    treeTimer = window.setTimeout(() => {
      const nodes: TreeNode[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("[data-slot]")) {
        if (nodes.length >= 3000) break;
        // What the page does not draw at this width is not a layer (owner, 2026-10-06: the header's logo and menu
        // stood a second time under the first screen — the phone menu's hidden copy). What the person hid or deleted
        // stays in the list: that is where it is brought back.
        if (!el.getClientRects().length && !tweaks[device()][slotOf(el)]?.hidden) continue;
        let depth = 0;
        for (let p = el.parentElement?.closest("[data-slot]"); p && depth < 40; p = p.parentElement?.closest("[data-slot]")) depth++;
        const kind = kindOf(el);
        const label = kind === "text" || kind === "button" ? el.innerText : kind === "image" ? imgIn(el)?.alt : undefined;
        nodes.push({ slot: slotOf(el), kind, depth, ...(label?.trim() ? { label: label.trim().replace(/\s+/g, " ").slice(0, 80) } : {}) });
      }
      post({ type: "tree", nodes });
    }, 150);
  }

  // Text in place ------------------------------------------------------------------------------------

  function editText(el: HTMLElement) {
    if (editing?.el === el) return;
    finishText(true);
    editing = { el, before: el.innerHTML, beforeText: el.innerText };
    post({ type: "editing", slot: slotOf(el) });
    try {
      el.contentEditable = "plaintext-only";
    } catch {
      el.contentEditable = "true"; // no plaintext-only: paste is flattened below
    }
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  function finishText(save: boolean) {
    const e = editing;
    if (!e) return;
    editing = null;
    post({ type: "editing", slot: null });
    e.el.removeAttribute("contenteditable");
    const value = e.el.innerText.replace(/ /g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (!save || !value) {
      e.el.innerHTML = e.before;
      return;
    }
    const before = e.beforeText.replace(/ /g, " ").trim();
    if (value !== before) post({ type: "text", slot: slotOf(e.el), value, before });
    schedule();
  }

  // Pictures -----------------------------------------------------------------------------------------

  const objectUrls: string[] = [];
  /** A new picture in the SAME frame: its box keeps the old size and proportions, the picture is cropped to it (owner, 2026-10-01). */
  function showImage(el: HTMLElement, src: string) {
    const img = imgIn(el);
    if (!img) return;
    img.removeAttribute("srcset");
    img.style.objectFit = "cover";
    img.src = src;
    // A picture's place (slots.tsx `SlotImage placeholder`) stops being one — and is one again when Undo empties it.
    if (el.hasAttribute("data-slot-ph")) el.toggleAttribute("data-slot-empty", src === EMPTY_IMAGE);
    announce();
  }

  // Form fields are elements while editing, never fields (owner: «курсор и автозаполнение выпадает») ---------

  const frozen: { el: HTMLElement; attrs: [string, string | null][] }[] = [];
  function freezeFields(on: boolean) {
    if (!on) {
      for (const f of frozen.splice(0)) for (const [k, v] of f.attrs) {
          if (v === null) f.el.removeAttribute(k);
          else f.el.setAttribute(k, v);
        }
      return;
    }
    for (const el of document.querySelectorAll<HTMLElement>(FIELDS)) {
      if (el instanceof HTMLInputElement && el.type === "hidden") continue;
      frozen.push({ el, attrs: ["readonly", "autocomplete", "tabindex"].map((k) => [k, el.getAttribute(k)]) });
      el.setAttribute("readonly", "");
      el.setAttribute("autocomplete", "off");
      el.setAttribute("tabindex", "-1");
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement.matches(FIELDS)) document.activeElement.blur();
  }

  // Hand-made changes (tweaks): one sheet, redrawn live --------------------------------------------------

  const sheet = (() => {
    let el = document.getElementById("site-tweaks") as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = "site-tweaks";
      document.body.appendChild(el);
    }
    return el;
  })();
  const tweaks: Record<TweakDeviceName, Record<string, TweakData>> = (() => {
    try {
      const t = JSON.parse(sheet.dataset.tweaks || "{}") as Partial<Record<TweakDeviceName, Record<string, TweakData>>>;
      return { desktop: { ...(t.desktop ?? {}) }, phone: { ...(t.phone ?? {}) } };
    } catch {
      return { desktop: {}, phone: {} };
    }
  })();
  const device = (): TweakDeviceName => deviceOfWidth(window.innerWidth);
  const redraw = () => {
    sheet.textContent = tweaksCss(tweaks);
    schedule();
  };
  function setTweak(slot: string, dev: TweakDeviceName, t: TweakData | null) {
    if (t && Object.keys(t).length) tweaks[dev][slot] = t;
    else delete tweaks[dev][slot];
    redraw();
  }
  const tweakOf = (slot: string): TweakData => ({ ...(tweaks[device()][slot] ?? {}) });
  const itemOf = (slot: string, dev: TweakDeviceName): TweakItem => ({ slot, device: dev, tweak: tweaks[dev][slot] ?? null });

  // Rows: blocks side by side in a grid or a flex row — a side pulled moves the seam (owner: «резиновые») --------

  type Row = { parent: HTMLElement; slot: string; grid: boolean; sizes: number[]; index: (el: HTMLElement) => number };
  function rowOf(el: HTMLElement): Row | null {
    const parent = el.parentElement;
    if (!parent || el.matches(ANCHOR) || kindOf(el) === "section") return null;
    const slot = parent.hasAttribute("data-slot") ? (parent.getAttribute("data-slot") as string) : wrapIdOf(parent);
    if (!slot) return null;
    const cs = getComputedStyle(parent);
    if (getComputedStyle(el).position === "absolute" || getComputedStyle(el).position === "fixed") return null;
    if (cs.display.includes("grid")) {
      const sizes = cs.gridTemplateColumns.split(" ").map(parseFloat).filter((n) => n > 0);
      if (sizes.length < 2) return null;
      const left = parent.getBoundingClientRect().left + (parseFloat(cs.paddingLeft) || 0);
      const gap = parseFloat(cs.columnGap) || 0;
      const index = (child: HTMLElement) => {
        const mid = child.getBoundingClientRect().left + child.getBoundingClientRect().width / 2 - left;
        let at = 0;
        for (let i = 0; i < sizes.length; i++) {
          if (mid < at + sizes[i] + gap / 2) return i;
          at += sizes[i] + gap;
        }
        return sizes.length - 1;
      };
      return { parent, slot, grid: true, sizes, index };
    }
    if (cs.display.includes("flex") && (cs.flexDirection === "row" || cs.flexDirection === "")) {
      const kids = [...parent.children] as HTMLElement[];
      const shown = kids.filter((k) => k.getBoundingClientRect().width > 0 && !["absolute", "fixed"].includes(getComputedStyle(k).position));
      if (shown.length < 2 || shown.some((k) => Math.abs(k.getBoundingClientRect().top - shown[0].getBoundingClientRect().top) > 4)) return null;
      return { parent, slot, grid: false, sizes: kids.map((k) => Math.max(1, k.getBoundingClientRect().width)), index: (child) => kids.indexOf(child) };
    }
    return null;
  }

  // Moving and sizing ANY element by hand (owner, 2026-10-01: «каждый элемент двигать по канвасу, тянуть за ручки,
  // и всё подстраивалось»). Only what is selected: the first press selects, a press on the selection acts.
  // Moving changes the margins (the neighbours make room — never an overlay); an edge or a corner changes the size.

  type Zone = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
  const EDGE = 8;
  /** Where on the selected element the pointer is: an edge / corner, its body, or null (outside it). */
  // A slide in the frame is not sized or moved by hand: its frame is the presentation's.
  const zoneAt = (el: HTMLElement, x: number, y: number): Zone | null => (deck.isSlide(el) ? null : zoneOf(frameOf(el), x, y));
  function zoneOf(r: { left: number; top: number; right: number; bottom: number; width: number; height: number }, x: number, y: number): Zone | null {
    if (x < r.left - EDGE || x > r.right + EDGE || y < r.top - EDGE || y > r.bottom + EDGE) return null;
    // A small element (a menu item) keeps a body to take it by: its edges are at most a quarter of it inside.
    const ex = Math.min(EDGE, r.width / 4), ey = Math.min(EDGE, r.height / 4);
    const n = y - r.top <= ey && r.top - y <= EDGE, s = r.bottom - y <= ey && y - r.bottom <= EDGE;
    const w = x - r.left <= ex && r.left - x <= EDGE, e = r.right - x <= ex && x - r.right <= EDGE;
    const v = n ? "n" : s ? "s" : "";
    const h = w ? "w" : e ? "e" : "";
    if (v || h) return (v + h) as Zone;
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? "move" : null;
  }
  /** What a zone may do to this kind: sections stay where the design put them; cards travel in their list but may be sized. */
  function allowed(kind: SlotKind, zone: Zone): boolean {
    if (kind === "section") return false;
    if (zone === "move") return kind !== "item";
    if (kind === "text" || kind === "button") return zone !== "n" && zone !== "s";
    return true;
  }
  const CURSOR: Record<Zone, string> = { move: "move", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize" };
  const setCursor = (c: string | null) => (c ? document.documentElement.setAttribute("data-apiway-cursor", c) : document.documentElement.removeAttribute("data-apiway-cursor"));

  type Hand = {
    el: HTMLElement; slot: string; kind: SlotKind; zone: Zone; dev: TweakDeviceName; x: number; y: number;
    base: TweakData; mt: number; ml: number; mb: number; mr: number; w: number; h: number; fs: number; inline: boolean;
    /** A piece of the frame that is one line of text (a menu item, the phone, the copyright): a corner scales its text too. */
    leaf: boolean;
    r0: DOMRect; cal: { x: "ml" | "mr"; kx: number; y: "mt" | "mb"; ky: number } | null;
    /** What stands under the element in the page's flow, where its top was, and the free room down to it. */
    below: HTMLElement | null; belowTop: number; gap: number;
  };
  /** The seam a side moves (the element stands in a row), or the neighbours a growing side narrows. */
  type Seam = { row: Row; i: number; j: number; base: TweakData };
  type Push = { el: HTMLElement; slot: string; base: TweakData; w0: number; left0: number; right0: number; gap: number; ml: number; mr: number };
  let hand: { main: Hand; group: Hand[]; armed: boolean; seam: Seam | null; push: Push[]; touched: Map<string, string> } | null = null;

  /** The first thing of the flow that stands under an element: its next sibling, or the next one of a box around it. */
  function belowOf(el: HTMLElement, r: DOMRect): HTMLElement | null {
    for (let at: HTMLElement | null = el; at && !at.matches(ANCHOR) && at !== document.body; at = at.parentElement) {
      for (let n = at.nextElementSibling; n; n = n.nextElementSibling) {
        if (!(n instanceof HTMLElement)) continue;
        const cs = getComputedStyle(n);
        if (cs.display === "none" || cs.position === "absolute" || cs.position === "fixed") continue;
        const b = n.getBoundingClientRect();
        if (b.height > 0 && b.top >= r.bottom - 1) return n;
      }
    }
    return null;
  }

  function makeHand(el: HTMLElement, zone: Zone, x: number, y: number): Hand {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const below = zone === "move" ? belowOf(el, r) : null;
    const belowTop = below ? below.getBoundingClientRect().top : 0;
    return {
      below, belowTop, gap: below ? Math.max(0, belowTop - r.bottom) : 0,
      el, slot: slotOf(el), kind: kindOf(el), zone, dev: device(), x, y, base: tweakOf(slotOf(el)),
      mt: parseFloat(cs.marginTop) || 0, ml: parseFloat(cs.marginLeft) || 0, mb: parseFloat(cs.marginBottom) || 0, mr: parseFloat(cs.marginRight) || 0,
      w: r.width, h: r.height, fs: parseFloat(cs.fontSize) || 16, inline: cs.display === "inline", r0: r, cal: null,
      leaf: kindOf(el) === "box" && !el.querySelector("[data-slot], img, svg, video"),
    };
  }

  /** Try a 10 px margin on each side and see what really moved: the near margin, else the far one; how much per px. */
  function calibrate(g: Hand): NonNullable<Hand["cal"]> {
    // Against where it stands NOW with its own tweak as it was (in a group, the elements before it may have pushed it).
    setTweak(g.slot, g.dev, { ...g.base, ...(g.inline ? { ib: true } : {}) });
    const b = g.el.getBoundingClientRect();
    const probe = (k: "mt" | "ml" | "mb" | "mr", v: number) => {
      setTweak(g.slot, g.dev, { ...g.base, ...(g.inline ? { ib: true } : {}), [k]: v });
      const r = g.el.getBoundingClientRect();
      return k === "mt" || k === "mb" ? r.top - b.top : r.left - b.left;
    };
    const fit = (near: "mt" | "ml", far: "mb" | "mr", start: number, end: number) => {
      const a = probe(near, start + 10) / 10;
      if (Math.abs(a) >= 0.25) return { side: near, k: a };
      const b = -probe(far, end + 10) / 10;
      return Math.abs(b) >= 0.25 ? { side: far, k: b } : { side: near, k: 1 };
    };
    const y = fit("mt", "mb", g.mt, g.mb);
    const x = fit("ml", "mr", g.ml, g.mr);
    setTweak(g.slot, g.dev, g.base);
    return { y: y.side as "mt" | "mb", ky: y.k, x: x.side as "ml" | "mr", kx: x.k };
  }

  /**
   * The element first takes the free room around it, and only then moves what stands under it (owner, 2026-10-06:
   * «хочу дойти до предела, до заголовка, и только потом чтоб двигалось всё остальное»): what is below is measured, and
   * the far margin gives back what the near one pushed. Where the far margin moves nothing (a grid cell), it is left alone.
   */
  function settleBelow(g: Hand, t: TweakData, dy: number) {
    const b = g.below;
    if (!b?.isConnected) return;
    const want = Math.max(0, dy - g.gap);
    const off = () => b.getBoundingClientRect().top - g.belowTop - want;
    const first = off();
    if (Math.abs(first) < 1) return;
    const mb = Math.round((t.mb ?? g.mb) - first);
    setTweak(g.slot, g.dev, { ...t, mb });
    const left = off();
    if (Math.abs(left) > Math.abs(first) - 0.5) return setTweak(g.slot, g.dev, t);
    if (Math.abs(left) >= 1) setTweak(g.slot, g.dev, { ...t, mb: Math.round(mb - left) });
  }

  /** The element moved by (dx, dy) from where the hand took it: margins that move THIS element (down — measured once). */
  function moveHand(g: Hand, dx: number, dy: number, from: TweakData = g.base, alone = false) {
    const t: TweakData = { ...from };
    if (g.inline) t.ib = true;
    if (!g.cal) g.cal = calibrate(g);
    const { cal } = g;
    t[cal.y] = Math.round((cal.y === "mt" ? g.mt : g.mb) + (cal.y === "mt" ? dy : -dy) / cal.ky);
    /* Sideways the element is carried by BOTH margins — what the near one gains the far one gives back — so the room
       it takes in its row stays the same and nobody beside it moves (owner, 2026-10-05: one menu item dragged to the
       right, and the others slid left — a centred row shares one margin between everybody in it). */
    t.ml = Math.round(g.ml + dx);
    t.mr = Math.round(g.mr - dx);
    setTweak(g.slot, g.dev, t);
    // One element moved by its near margin; several move together, so what is "below" one of them is another of them.
    if (alone && cal.y === "mt") settleBelow(g, t, dy);
  }

  function sizeHand(g: Hand, dx: number, dy: number) {
    const t: TweakData = { ...g.base };
    if (g.inline) t.ib = true;
    const z = g.zone;
    const sx = z.includes("e") ? 1 : z.includes("w") ? -1 : 0;
    const sy = z.includes("s") ? 1 : z.includes("n") ? -1 : 0;
    let w = g.w + sx * dx;
    let h = g.h + sy * dy;
    const corner = sx !== 0 && sy !== 0;
    if (g.kind === "text" || g.kind === "button") {
      // A corner scales the text with its box; a side only changes how wide it runs.
      if (corner) {
        const k = Math.max(0.2, w / g.w);
        t.fs = Math.max(6, Math.round(g.fs * k * 10) / 10);
        w = g.w * k;
      }
      t.w = Math.max(8, Math.round(w));
    } else {
      // A picture, or the frame of one picture (it fills the frame): cropped to the new box, never stretched.
      const picture = g.kind === "image" || (g.el.querySelectorAll("img").length === 1 && !g.el.querySelector('[data-slot-kind="text"], [data-slot-kind="button"]'));
      if (picture && corner) {
        // A picture's corner keeps its proportions; its sides change them (the picture is cropped, never stretched).
        const k = Math.max(0.05, Math.max(w / g.w, h / g.h));
        w = g.w * k;
        h = g.h * k;
      }
      if (sx) t.w = Math.max(8, Math.round(w));
      if (sy) t.h = Math.max(8, Math.round(h));
      if (picture) t.fit = true;
      if (g.leaf && corner) t.fs = Math.max(6, Math.round(((g.fs * w) / Math.max(1, g.w)) * 10) / 10);
    }
    // The left / top edge moves the element's own start, so its far edge stays where it was.
    if (sx < 0) t.ml = Math.round(g.ml + (g.w - (t.w ?? g.w)));
    if (sy < 0) t.mt = Math.round(g.mt + (g.h - (t.h ?? g.h)));
    setTweak(g.slot, g.dev, t);
  }

  function startHand(el: HTMLElement, zone: Zone, x: number, y: number) {
    const main = makeHand(handTarget(el), zone, x, y);
    const group = zone === "move" ? picks.filter((p) => p !== el && kindOf(p) !== "section" && kindOf(p) !== "item").map((p) => makeHand(handTarget(p), "move", x, y)) : [];
    let seam: Seam | null = null;
    const push: Push[] = [];
    const side = zone === "e" || zone === "w" ? zone : null;
    if (side && main.dev === "desktop") {
      const row = rowOf(main.el);
      if (row) {
        const i = row.index(main.el);
        const j = side === "e" ? i + 1 : i - 1;
        if (i >= 0 && j >= 0 && j < row.sizes.length) seam = { row, i, j, base: tweakOf(row.slot) };
      }
    }
    if (side && !seam && main.el.parentElement) {
      // Blocks placed freely (absolutely) beside it: the one a growing side runs into gets narrower, never overlapped.
      const r = main.r0;
      for (const sib of main.el.parentElement.children) {
        if (!(sib instanceof HTMLElement) || sib === main.el || !(sib.hasAttribute("data-slot") || isWrapper(sib))) continue;
        const s = sib.getBoundingClientRect();
        if (s.width < 8 || s.bottom <= r.top || s.top >= r.bottom) continue;
        if (side === "e" ? s.left < r.right - 1 : s.right > r.left + 1) continue;
        const cs = getComputedStyle(sib);
        const slot = slotOf(sib);
        if (slot) push.push({ el: sib, slot, base: tweakOf(slot), w0: s.width, left0: s.left, right0: s.right, gap: side === "e" ? s.left - r.right : r.left - s.right, ml: parseFloat(cs.marginLeft) || 0, mr: parseFloat(cs.marginRight) || 0 });
      }
    }
    hand = { main, group, armed: false, seam, push, touched: new Map() };
    for (const slot of [main.slot, ...group.map((g) => g.slot), ...(seam ? [seam.row.slot] : []), ...push.map((p) => p.slot)]) hand.touched.set(slot, JSON.stringify(tweaks[main.dev][slot] ?? null));
  }

  function handAt(x: number, y: number) {
    const h = hand;
    if (!h) return;
    const g = h.main;
    const dx = x - g.x;
    const dy = y - g.y;
    if (!h.armed && Math.hypot(dx, dy) < 4) return;
    h.armed = true;
    gesture(true);
    if (g.zone === "move") {
      for (const one of [g, ...h.group]) moveHand(one, dx, dy, one.base, !h.group.length);
      return;
    }
    if (h.seam) {
      const { row, i, j, base } = h.seam;
      const d = Math.max(-(row.sizes[i] - 40), Math.min(row.sizes[j] - 40, g.zone === "e" ? dx : -dx));
      const sizes = row.sizes.map((s, k) => Math.max(1, Math.round(k === i ? s + d : k === j ? s - d : s)));
      setTweak(row.slot, g.dev, { ...base, split: sizes });
      return;
    }
    sizeHand(g, dx, dy);
    const r = g.el.getBoundingClientRect();
    for (const p of h.push) {
      const over = g.zone.includes("e") ? r.right + Math.max(0, p.gap) - p.left0 : p.right0 - (r.left - Math.max(0, p.gap));
      if (over <= 0) {
        setTweak(p.slot, g.dev, p.base);
        continue;
      }
      const t: TweakData = { ...p.base, w: Math.max(120, Math.round(p.w0 - over)) };
      setTweak(p.slot, g.dev, t);
      // Held by its far edge it shrinks toward it; held by its near edge its margin carries it along.
      const now = p.el.getBoundingClientRect();
      if (g.zone.includes("e") && now.left < p.left0 + over - 1) setTweak(p.slot, g.dev, { ...t, ml: Math.round(p.ml + (p.left0 + over - now.left)) });
      if (g.zone.includes("w") && now.right > p.right0 - over + 1) setTweak(p.slot, g.dev, { ...t, mr: Math.round(p.mr + (now.right - (p.right0 - over))) });
    }
  }

  function endHand(): boolean {
    const h = hand;
    hand = null;
    setCursor(null);
    if (!h?.armed) return false;
    const dev = h.main.dev;
    // Only what the gesture really changed: one undo step of exactly these.
    const list = [...h.touched].filter(([slot, before]) => JSON.stringify(tweaks[dev][slot] ?? null) !== before).map(([slot]) => itemOf(slot, dev));
    if (list.length) post({ type: "tweaks", list });
    announce();
    return true;
  }

  // Several elements sized as ONE object by the handles of their common frame (owner, 2026-10-02: «группу можно
  // потянуть за ручки — все элементы масштабируются/раздвигаются вместе»). The geometry is slots.ts `scaleRects`.

  const groupBox = (): DOMRect | null => {
    if (picks.length < 2) return null;
    const rs = picks.map(frameOf);
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
    return new DOMRect(l, t, Math.max(...rs.map((r) => r.right)) - l, Math.max(...rs.map((r) => r.bottom)) - t);
  };
  let ghand: { zone: Zone; x: number; y: number; hands: Hand[]; rects: Rect[]; armed: boolean; touched: Map<string, string> } | null = null;
  function startGroup(zone: Zone, x: number, y: number) {
    // In page order: an element that grows pushes the ones after it, so each is put in place after those before it.
    const els = picks.filter((p) => kindOf(p) !== "section").sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const hands = els.map((p) => makeHand(handTarget(p), "move", x, y));
    ghand = { zone, x, y, hands, rects: hands.map((h) => toRect(h.r0)), armed: false, touched: new Map(hands.map((h) => [h.slot, JSON.stringify(tweaks[h.dev][h.slot] ?? null)])) };
  }
  function groupAt(x: number, y: number) {
    const g = ghand;
    if (!g) return;
    const dx = x - g.x, dy = y - g.y;
    if (!g.armed && Math.hypot(dx, dy) < 4) return;
    g.armed = true;
    gesture(true);
    const to = scaleRects(g.rects, g.zone, dx, dy);
    const corner = g.zone.length === 2;
    const wide = /[ew]/.test(g.zone), tall = /[ns]/.test(g.zone);
    g.hands.forEach((h, i) => {
      const r = to[i];
      const t: TweakData = { ...h.base, ...(h.inline ? { ib: true } : {}) };
      if (wide) t.w = Math.max(8, Math.round(r.w));
      const texty = h.kind === "text" || h.kind === "button" || h.leaf;
      // A corner scales a text with its box; a side only changes how wide it runs. Anything else takes the new box.
      if (texty && corner) t.fs = Math.max(6, Math.round(((h.fs * r.w) / Math.max(1, h.w)) * 10) / 10);
      if (!texty && tall) {
        t.h = Math.max(8, Math.round(r.h));
        if (h.kind === "image" || (h.el.querySelectorAll("img").length === 1 && !h.el.querySelector('[data-slot-kind="text"], [data-slot-kind="button"]'))) t.fit = true;
      }
      // Sized, then moved to its place in the frame; what the elements before it pushed is measured and taken back once.
      // ponytail: one correction pass — a deeply nested flow may still land a pixel or two off; iterate if it shows.
      setTweak(h.slot, h.dev, t);
      const at = h.el.getBoundingClientRect();
      if (Math.abs(at.left - r.x) <= 1 && Math.abs(at.top - r.y) <= 1) return;
      moveHand(h, r.x - h.r0.left, r.y - h.r0.top, t);
      const now = h.el.getBoundingClientRect();
      if (Math.abs(now.left - r.x) > 1 || Math.abs(now.top - r.y) > 1) moveHand(h, r.x - h.r0.left + (r.x - now.left), r.y - h.r0.top + (r.y - now.top), t);
    });
  }
  function endGroup(): boolean {
    const g = ghand;
    ghand = null;
    setCursor(null);
    if (!g?.armed) return false;
    const list = g.hands.filter((h) => JSON.stringify(tweaks[h.dev][h.slot] ?? null) !== g.touched.get(h.slot)).map((h) => itemOf(h.slot, h.dev));
    if (list.length) post({ type: "tweaks", list });
    announce();
    return true;
  }

  /** Several elements moved by a gesture of Apiway's (arrows, align): measured and moved one by one, sent as one step. */
  function moveAll(moves: [HTMLElement, number, number][]): TweakItem[] {
    const out: TweakItem[] = [];
    for (const [el, dx, dy] of moves) {
      if (kindOf(el) === "section" || kindOf(el) === "item" || (!dx && !dy)) continue;
      const g = makeHand(handTarget(el), "move", 0, 0);
      moveHand(g, dx, dy, g.base, moves.length === 1);
      out.push(itemOf(g.slot, g.dev));
    }
    return out;
  }

  /** Arrow keys move the selection by 1 px (Shift — 10); one change is sent when the keys rest. */
  let nudgeTimer = 0;
  const nudged = new Map<string, TweakDeviceName>();
  function nudge(dx: number, dy: number) {
    for (const t of moveAll(picks.map((p) => [p, dx, dy]))) nudged.set(t.slot, t.device);
    clearTimeout(nudgeTimer);
    nudgeTimer = window.setTimeout(() => {
      const list = [...nudged].map(([s, d]) => itemOf(s, d));
      nudged.clear();
      if (list.length) post({ type: "tweaks", list });
    }, 400);
  }

  /** Line the selection up by its edges or centres, or spread it with equal gaps (the email canvas's group bar). */
  function align(how: AlignHow) {
    if (picks.length < 2) return;
    const all = picks.map((el) => ({ el, r: frameOf(el) }));
    const minL = Math.min(...all.map((a) => a.r.left)), maxR = Math.max(...all.map((a) => a.r.right));
    const minT = Math.min(...all.map((a) => a.r.top)), maxB = Math.max(...all.map((a) => a.r.bottom));
    const moves: [HTMLElement, number, number][] = [];
    if (how === "spread-x" || how === "spread-y") {
      const x = how === "spread-x";
      const sorted = [...all].sort((a, b) => (x ? a.r.left - b.r.left : a.r.top - b.r.top));
      const size = (r: DOMRect) => (x ? r.width : r.height);
      const gap = ((x ? maxR - minL : maxB - minT) - sorted.reduce((n, a) => n + size(a.r), 0)) / (sorted.length - 1);
      let at = x ? minL : minT;
      for (const a of sorted) {
        const d = at - (x ? a.r.left : a.r.top);
        moves.push([a.el, x ? d : 0, x ? 0 : d]);
        at += size(a.r) + gap;
      }
    } else {
      for (const { el, r } of all) {
        const dx = how === "left" ? minL - r.left : how === "right" ? maxR - r.right : how === "center" ? (minL + maxR) / 2 - (r.left + r.width / 2) : 0;
        const dy = how === "top" ? minT - r.top : how === "bottom" ? maxB - r.bottom : how === "middle" ? (minT + maxB) / 2 - (r.top + r.height / 2) : 0;
        moves.push([el, Math.round(dx), Math.round(dy)]);
      }
    }
    const list = moveAll(moves);
    if (list.length) post({ type: "tweaks", list });
    announce();
  }

  // Cards: a new place in their list (never free x/y) ----------------------------------------------------

  const listOfCard = (el: HTMLElement) => slotOf(el).replace(/\.\d+$/, "");
  const cardsOf = (list: string): HTMLElement[] => {
    const re = new RegExp(`^${list.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.\\d+$`);
    return [...document.querySelectorAll<HTMLElement>('[data-slot-kind="item"]')].filter((s) => re.test(slotOf(s)));
  };
  function renumber(list: string, map: Record<number, number>) {
    for (const el of document.querySelectorAll<HTMLElement>("[data-slot]")) {
      const next = remapSlot(slotOf(el), list, map);
      if (next && next !== slotOf(el)) el.setAttribute("data-slot", next);
    }
    sendTree();
  }
  /** Cards put in the order `map` gives (old index → new index), in the places they took. */
  function reorder(list: string, map: Record<number, number>) {
    const cards = cardsOf(list);
    const parent = cards[0]?.parentElement;
    if (!parent || cards.some((c) => c.parentElement !== parent)) return;
    const index = (c: HTMLElement) => Number(slotOf(c).slice(list.length + 1));
    const mark = document.createComment("");
    parent.insertBefore(mark, cards[0]);
    for (const c of [...cards].sort((a, b) => (map[index(a)] ?? index(a)) - (map[index(b)] ?? index(b)))) parent.insertBefore(c, mark);
    mark.remove();
    renumber(list, map);
  }

  type Aim = { target: HTMLElement; after: boolean; across: boolean };
  let drag: { el: HTMLElement; x: number; y: number; armed: boolean; line: HTMLElement | null; aim: Aim | null } | null = null;
  /** The click that ends a drag must not select what the card was dropped on. */
  let swallowClick = false;

  function aimAt(x: number, y: number): Aim | null {
    if (!drag) return null;
    const all = cardsOf(listOfCard(drag.el));
    if (all.length < 2) return null;
    const rects = all.map((el) => ({ el, r: el.getBoundingClientRect() }));
    // A row of cards (same top) is aimed along x; a column along y.
    const across = rects.length > 1 && Math.abs(rects[0].r.top - rects[1].r.top) < 4;
    let best: { el: HTMLElement; r: DOMRect; d: number } | null = null;
    for (const { el, r } of rects) {
      const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      const d = Math.hypot(dx, dy);
      if (!best || d < best.d) best = { el, r, d };
    }
    if (!best || best.el === drag.el) return null;
    const after = across ? x > best.r.left + best.r.width / 2 : y > best.r.top + best.r.height / 2;
    // Onto its own seam is no move at all.
    const at = all.indexOf(drag.el);
    const to = all.indexOf(best.el);
    if ((after && to === at - 1) || (!after && to === at + 1)) return null;
    return { target: best.el, after, across };
  }

  const chrome = (tag: string) => {
    const el = document.body.appendChild(document.createElement(tag));
    el.setAttribute("data-apiway-chrome", "");
    return el;
  };
  function drawLine(aim: Aim | null) {
    if (!drag) return;
    if (!aim) {
      if (drag.line) drag.line.style.display = "none";
      return;
    }
    const line = (drag.line ??= chrome("div"));
    const r = aim.target.getBoundingClientRect();
    line.style.cssText =
      "position:fixed;z-index:2147483647;pointer-events:none;background:#0d99ff;border-radius:2px;display:block;" +
      (aim.across
        ? `left:${(aim.after ? r.right : r.left) - 2}px;top:${r.top}px;width:4px;height:${r.height}px`
        : `left:${r.left}px;top:${(aim.after ? r.bottom : r.top) - 2}px;width:${r.width}px;height:4px`);
  }

  // A selection frame drawn from an empty place (a section's background) — like files on a desktop ----------

  // The frame is held by the PAGE where it started (x, y — page coordinates): the wheel turned while the button is down
  // keeps selecting (.claude/rules/selection-and-multi-select.md, rule 2). `cx, cy` — where the pointer was last.
  let marquee: { x: number; y: number; cx: number; cy: number; add: boolean; armed: boolean; box: HTMLElement | null } | null = null;
  function marqueeAt(x: number, y: number) {
    const m = marquee;
    if (!m) return;
    m.cx = x;
    m.cy = y;
    const sx = m.x - window.scrollX, sy = m.y - window.scrollY;
    if (!m.armed && Math.hypot(x - sx, y - sy) < DRAG_THRESHOLD) return;
    m.armed = true;
    gesture(true);
    const box = (m.box ??= chrome("div"));
    box.style.cssText =
      "position:fixed;z-index:2147483647;pointer-events:none;border:1px solid #0d99ff;background:rgba(13,153,255,.08);" +
      `left:${Math.min(x, sx)}px;top:${Math.min(y, sy)}px;width:${Math.abs(x - sx)}px;height:${Math.abs(y - sy)}px`;
  }
  function endMarquee(x: number, y: number): boolean {
    const m = marquee;
    marquee = null;
    m?.box?.remove();
    if (!m?.armed) return false;
    const sx = m.x - window.scrollX, sy = m.y - window.scrollY;
    const l = Math.min(x, sx), r = Math.max(x, sx), t = Math.min(y, sy), b = Math.max(y, sy);
    const inside = [...document.querySelectorAll<HTMLElement>('[data-slot-kind="text"], [data-slot-kind="button"], [data-slot-kind="image"], [data-slot-kind="box"]')].filter((el) => {
      if (el.matches(ANCHOR) || isBackdrop(el)) return false;
      const f = frameOf(el);
      if (f.width <= 0 || f.height <= 0) return false;
      // An element is picked when the frame TOUCHES it (a hand never draws a box around a whole wide line); a container
      // of elements — a row of icons, the legal bar — only when the frame holds all of it.
      return el.querySelector("[data-slot]") ? f.left >= l && f.right <= r && f.top >= t && f.bottom <= b : f.left < r && f.right > l && f.top < b && f.bottom > t;
    });
    // The outermost of what was framed: a text inside a framed button goes with the button.
    const top = inside.filter((el) => !inside.some((o) => o !== el && o.contains(el)));
    picks = m.add ? [...top.filter((el) => !picks.includes(el)), ...picks] : top;
    announce();
    return true;
  }

  // The whole site's look, live: palette colours as the theme's CSS variables, fonts by the faces the page has loaded
  // (layout.tsx `data-fonts`). One sheet after the theme's own, so it wins; the saved style.json says the same later.
  const theme: Record<string, string> = {};
  let themeSheet: HTMLStyleElement | null = null;
  function showTheme(m: Extract<ApiwayToSite, { type: "theme" }>) {
    for (const c of THEME_COLORS) if (m.colors?.[c]) theme[themeVar(c)] = m.colors[c] as string;
    let stacks: Record<string, string> = {};
    try {
      stacks = JSON.parse(sheet.dataset.fonts || "{}") as Record<string, string>;
    } catch {
      stacks = {};
    }
    // A stack is the page's own text (next/font's family names): only what a font-family may hold.
    const stack = (family?: string) => (family && /^[\w ,.'"-]{1,300}$/.test(stacks[family] ?? "") ? stacks[family] : null);
    const heading = stack(m.heading), body = stack(m.body);
    if (heading) theme["--s-font-heading"] = heading;
    if (body) theme["--s-font-body"] = body;
    for (const l of ["h1", "h2", "h3"] as const) {
      const f = stack(m[l]);
      if (f) theme[`--s-font-${l}`] = f;
    }
    themeSheet ??= document.body.appendChild(document.createElement("style"));
    themeSheet.textContent = `.site{${Object.entries(theme).map(([k, v]) => `${k}:${v}`).join(";")}}`;
  }

  // Apiway's commands ------------------------------------------------------------------------------------

  function apply(m: ApiwayToSite) {
    switch (m.type) {
      case "start":
        active = true;
        document.documentElement.setAttribute("data-apiway-editing", "");
        freezeFields(true);
        post({ type: "ready", path: location.pathname, slots: document.querySelectorAll("[data-slot]").length, active: true, caps: [...EDITOR_CAPS] });
        sendTree();
        if (!frame) frame = requestAnimationFrame(tick);
        return;
      case "stop": {
        finishText(true);
        active = false;
        hoverEl = dashedEl = null;
        picks = [];
        freezeFields(false);
        // The story is back — on the slide that stood in the frame.
        const slide = deck.at();
        deck.show(null);
        document.documentElement.removeAttribute("data-apiway-editing");
        if (slide !== null) deck.watch(slide);
        // The last word on the frames: none (the loop stops with `active`).
        measure();
        return;
      }
      case "slide":
        if (!active) {
          if (m.index !== null) deck.watch(m.index);
          return;
        }
        finishText(true);
        if (picks.length) select(null);
        hoverEl = dashedEl = null;
        deck.show(m.index);
        break;
      case "select": {
        const el = m.slot ? find(m.slot) : null;
        if (el) deck.reveal(el);
        if (el && m.reveal) {
          const r = el.getBoundingClientRect();
          // Only when it is off screen: a selection never scrolls the page under the hand (owner: «трясётся»).
          if (r.bottom < 0 || r.top > window.innerHeight) el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        select(el);
        return;
      }
      case "peek":
        hoverEl = m.slot ? find(m.slot) : null;
        post(hoverEl ? { type: "hover", slot: slotOf(hoverEl), kind: kindOf(hoverEl), rect: rectOf(hoverEl) } : { type: "hover", slot: null });
        return;
      case "edit-text": {
        const el = find(m.slot, ["text", "button"]);
        if (el) editText(el);
        return;
      }
      case "set-text": {
        const el = find(m.slot, ["text", "button"]);
        if (el && editing?.el !== el) el.innerText = m.value;
        break;
      }
      case "set-image": {
        const el = find(m.slot, ["image"]);
        if (!el) return;
        const src = m.file ? URL.createObjectURL(m.file) : (m.src as string);
        if (m.file) objectUrls.push(src);
        showImage(el, src);
        return;
      }
      case "focus": {
        const el = find(m.slot, ["image"]);
        const img = el ? imgIn(el) : null;
        if (img) img.style.objectPosition = `${m.x}% ${m.y}%`;
        return;
      }
      case "move": {
        const el = find(m.slot, ["item", "section"]);
        const target = find(m.target, ["item", "section"]);
        if (el && target && el !== target) target.insertAdjacentElement(m.after ? "afterend" : "beforebegin", el);
        break;
      }
      case "remap":
        renumber(m.list, m.map);
        break;
      case "reorder":
        reorder(m.list, m.map);
        break;
      case "clone": {
        const el = find(m.slot, ["item", "section"]);
        if (!el) return;
        const copy = el.cloneNode(true) as HTMLElement;
        for (const node of [copy, ...copy.querySelectorAll<HTMLElement>("[data-slot]")]) {
          const s = m.rebase.reduce((acc, [from, to]) => rebaseSlot(acc, from, to), slotOf(node));
          node.setAttribute("data-slot", s);
        }
        copy.setAttribute("data-slot", m.as);
        el.insertAdjacentElement("afterend", copy);
        sendTree();
        break;
      }
      case "remove":
        find(m.slot, ["item", "section"])?.remove();
        sendTree();
        break;
      case "hide": {
        const el = find(m.slot, ["section"]);
        if (el) el.hidden = m.hidden;
        break;
      }
      case "tweak":
        setTweak(m.slot, m.device, m.tweak);
        // The inspector reads the element's look from the selection: say it again as it is now.
        if (picks.some((p) => slotOf(p) === m.slot || slotOf(handTarget(p)) === m.slot)) announce();
        break;
      case "theme":
        showTheme(m);
        break;
      case "align":
        align(m.how);
        break;
      case "nudge":
        nudge(m.dx, m.dy);
        break;
    }
    schedule();
  }

  // Events -------------------------------------------------------------------------------------------

  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts: AddEventListenerOptions = { capture: true }) => {
    window.addEventListener(type, fn, opts);
    cleanups.push(() => window.removeEventListener(type, fn, opts));
  };
  const inEditing = (t: EventTarget | null) => !!editing && t instanceof Node && editing.el.contains(t);

  on("message", (e) => {
    if (e.origin !== origin || e.source !== window.parent) return;
    const m = readApiwayMessage(e.data);
    if (m) apply(m);
  }, {});

  /** The innermost invisible wrapper under the pointer (outlined dashed), when it is not the element itself. */
  function dashedAt(x: number, y: number, el: HTMLElement | null): HTMLElement | null {
    const top = document.elementsFromPoint(x, y)[0] ?? null;
    for (let at: Element | null = top; at && at !== document.body; at = at.parentElement) {
      if (isWrapper(at)) return at === el || (el && sameBox(at, el)) ? null : at;
      if (at.matches(ANCHOR)) return null;
    }
    return null;
  }

  on("pointermove", (e) => {
    if (!active) return;
    if (hand) {
      e.preventDefault();
      handAt(e.clientX, e.clientY);
      return;
    }
    if (ghand) {
      e.preventDefault();
      groupAt(e.clientX, e.clientY);
      return;
    }
    if (marquee) {
      marqueeAt(e.clientX, e.clientY);
      return;
    }
    const sel = primary();
    if (sel && !editing && !drag) {
      // Several elements: the handles are their common frame's; one: its own.
      const box = groupBox();
      const gz = box ? zoneOf(box, e.clientX, e.clientY) : null;
      const z = box ? (gz && gz !== "move" ? gz : picks.some((p) => zoneAt(p, e.clientX, e.clientY) === "move" && carried(p)) ? "move" : null) : zoneAt(sel, e.clientX, e.clientY);
      setCursor(z && (box || (allowed(kindOf(sel), z) && !(z === "move" && !carried(sel)))) ? CURSOR[z] : null);
    }
    if (drag) {
      if (!drag.armed && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD) return;
      drag.armed = true;
      gesture(true);
      drag.el.style.opacity = "0.45";
      drag.aim = aimAt(e.clientX, e.clientY);
      drawLine(drag.aim);
      return;
    }
    const el = pickAt(e.clientX, e.clientY);
    const dashed = dashedAt(e.clientX, e.clientY, el);
    if (el === hoverEl && dashed === dashedEl) return;
    hoverEl = el;
    dashedEl = dashed;
    post(el ? { type: "hover", slot: slotOf(el), kind: kindOf(el), rect: rectOf(el), dashed: dashed ? toRect(dashed.getBoundingClientRect()) : null } : { type: "hover", slot: null });
  });

  on("pointerdown", (e) => {
    if (!active || e.button !== 0 || inEditing(e.target)) return;
    // Only what is already selected travels — a first press selects, it never drags by surprise.
    const sel = primary();
    if (sel && !e.shiftKey && !e.altKey) {
      const box = groupBox();
      const gz = box ? zoneOf(box, e.clientX, e.clientY) : null;
      if (gz && gz !== "move") {
        e.preventDefault();
        startGroup(gz, e.clientX, e.clientY);
        return;
      }
      const body = picks.find((p) => zoneAt(p, e.clientX, e.clientY) === "move");
      const z = box ? null : zoneAt(sel, e.clientX, e.clientY);
      if (z && z !== "move" && allowed(kindOf(sel), z)) {
        e.preventDefault();
        startHand(sel, z, e.clientX, e.clientY);
        return;
      }
      // A backdrop picture, the header or the footer is never dragged around by its body: a drag from it draws a
      // selection frame (owner, 2026-10-02: «рамка должна начинаться с любого пустого места»). A picked group is carried.
      if (body && allowed(kindOf(body), "move") && carried(body)) {
        e.preventDefault();
        startHand(body, "move", e.clientX, e.clientY);
        return;
      }
    }
    const card = cardOf(sel);
    // (a slide in the frame has no neighbours to be dragged among — its order is Apiway's list of slides)
    if (card && !deck.isSlide(card) && picks.length === 1 && e.target instanceof Node && card.contains(e.target)) {
      drag = { el: card, x: e.clientX, y: e.clientY, armed: false, line: null, aim: null };
      return;
    }
    // An empty place — a background, an invisible wrapper, a container of elements: the start of a selection frame.
    if (hollow(pickAt(e.clientX, e.clientY))) marquee = { x: e.clientX + window.scrollX, y: e.clientY + window.scrollY, cx: e.clientX, cy: e.clientY, add: e.shiftKey, armed: false, box: null };
  });

  // In the editor a press never focuses a field, starts a text selection or drags a picture's ghost.
  on("mousedown", (e) => {
    if (!active || inEditing(e.target)) return;
    e.preventDefault();
    // The keys (Esc, arrows, Cmd/Ctrl+Z) still come to the page, though nothing in it took the focus.
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    window.focus();
  });
  on("focusin", (e) => {
    if (active && e.target instanceof HTMLElement && e.target.matches(FIELDS)) e.target.blur();
  });
  on("submit", (e) => {
    if (active) e.preventDefault();
  });

  on("pointerup", (e) => {
    gesture(false);
    if (hand) {
      swallowClick = endHand();
      return;
    }
    if (ghand) {
      swallowClick = endGroup();
      return;
    }
    if (marquee) {
      swallowClick = endMarquee(e.clientX, e.clientY);
      return;
    }
    const d = drag;
    drag = null;
    if (!d) return;
    d.el.style.opacity = "";
    d.line?.remove();
    swallowClick = d.armed;
    if (d.armed && d.aim) post({ type: "drop", slot: slotOf(d.el), target: slotOf(d.aim.target), after: d.aim.after });
  });

  on("click", (e) => {
    if (!active) return;
    if (inEditing(e.target)) return;
    // In the editor a link, a button, a checkbox or a form does not act — a click picks the element.
    e.preventDefault();
    e.stopPropagation();
    if (swallowClick) {
      swallowClick = false;
      return;
    }
    finishText(true);
    if (e.altKey) {
      // Alt/Option-click: what lies under the picked element at this point (a background under a text).
      const all = candidatesAt(e.clientX, e.clientY);
      const at = all.indexOf(primary() as HTMLElement);
      select(all[at < 0 ? 1 : (at + 1) % all.length] ?? all[0] ?? null);
      return;
    }
    const el = pickAt(e.clientX, e.clientY);
    if (e.shiftKey && el && kindOf(el) !== "section") toggle(el);
    // A click past the selection — nothing there, a background, an invisible wrapper, a section's empty space — clears
    // it (.claude/rules/selection-and-multi-select.md, rule 1); with nothing selected the same click picks that container.
    else select(picks.length && hollow(el) ? null : el);
  });

  on("dblclick", (e) => {
    if (!active || inEditing(e.target)) return;
    const el = pickAt(e.clientX, e.clientY);
    if (el && texty(el)) {
      e.preventDefault();
      select(el);
      editText(el);
    }
  });

  on("keydown", (e) => {
    if (!active) return;
    if (editing) {
      // While a text is typed, its own undo and keys are the browser's.
      if (e.key === "Escape") {
        e.preventDefault();
        finishText(false);
      } else if (e.key === "Enter" && !e.shiftKey && (kindOf(editing.el) === "button" || /^(H\d|SPAN|A|DT|DD|FIGCAPTION)$/.test(editing.el.tagName))) {
        e.preventDefault();
        finishText(true);
      }
      return;
    }
    // By the physical key when the layout's letter is not Latin: Ctrl+Z on a Russian layout says «я».
    const k = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (k === "z" || (k === "y" && e.ctrlKey && !e.metaKey))) {
      e.preventDefault();
      post({ type: k === "y" || e.shiftKey ? "redo" : "undo" });
      return;
    }
    // The canvas clipboard is Apiway's (it lives across the site's pages): the page only says the key.
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.code === "KeyC" || e.code === "KeyD") && picks.length) {
      // By the physical key: a Russian layout types «с» and «в» there.
      const copy = e.code === "KeyC";
      e.preventDefault();
      if (copy) {
        // The system clipboard is taken too — an old screenshot in it must not win the next paste (the email canvas's rule).
        const el = primary() as HTMLElement;
        void navigator.clipboard?.writeText?.(texty(el) ? el.innerText : CLIP_MARK).catch(() => {});
      }
      post({ type: "key", key: copy ? "copy" : "duplicate" });
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && picks.length) {
      // Apiway deletes (it knows what the law keeps on the site) — one undo step; Backspace never leaves the page.
      e.preventDefault();
      post({ type: "delete" });
      return;
    }
    if (e.key === "Escape") {
      // Escape clears the selection, like a click past it (the level above is Apiway's «↑» button).
      select(null);
      return;
    }
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (arrow && picks.length) {
      e.preventDefault();
      const n = e.shiftKey ? 10 : 1;
      nudge(arrow[0] * n, arrow[1] * n);
    }
  });

  on("focusout", (e) => {
    if (editing && e.target === editing.el) finishText(true);
  });

  on("paste", (e) => {
    // A picture pasted while a picture is selected replaces it (same frame) — not an edit for «Правки».
    const sel = primary();
    if (active && !editing && sel && kindOf(sel) === "image") {
      const file = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === "file" && i.type.startsWith("image/"))?.getAsFile();
      if (file) {
        e.preventDefault();
        e.stopPropagation();
        const url = URL.createObjectURL(file);
        objectUrls.push(url);
        showImage(sel, url);
        post({ type: "file", slot: slotOf(sel), file });
        return;
      }
    }
    // No picture in the system clipboard: what was copied on the canvas goes where the selection is.
    if (active && !editing && sel && ![...(e.clipboardData?.items ?? [])].some((i) => i.kind === "file")) {
      e.preventDefault();
      e.stopPropagation();
      post({ type: "key", key: "paste" });
      return;
    }
    if (!editing || editing.el.contentEditable !== "true") return;
    e.preventDefault();
    document.execCommand("insertText", false, e.clipboardData?.getData("text/plain") ?? "");
  });

  // A picture file dropped onto a picture: Apiway asks what to do with it (replace / a new one beside / the background).
  const imageUnder = (e: DragEvent): HTMLElement | null => {
    const el = pickAt(e.clientX, e.clientY);
    return el && kindOf(el) === "image" && [...(e.dataTransfer?.items ?? [])].some((i) => i.kind === "file") ? el : null;
  };
  on("dragover", (e) => {
    if (!active) return;
    const el = imageUnder(e);
    if (!el) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    if (el !== hoverEl) {
      hoverEl = el;
      post({ type: "hover", slot: slotOf(el), kind: "image", rect: rectOf(el) });
    }
  });
  on("drop", (e) => {
    if (!active) return;
    const el = imageUnder(e);
    const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (!el || !file) return;
    e.preventDefault();
    select(el);
    // Nothing is shown yet: the old picture stays until the person says what the new one is for.
    const under = candidatesAt(e.clientX, e.clientY).find((c) => c !== el && kindOf(c) === "image" && isBackdrop(c));
    post({ type: "dropped", file, x: e.clientX, y: e.clientY, slot: slotOf(el), ...(isBackdrop(el) ? { back: true } : {}), ...(under ? { backdrop: slotOf(under) } : {}) });
  });

  // The right button: the element under it is picked (unless it is in the selection already) and Apiway opens the menu.
  on("contextmenu", (e) => {
    if (!active || inEditing(e.target)) return;
    e.preventDefault();
    const el = pickAt(e.clientX, e.clientY);
    if (el && !picks.includes(el)) select(el);
    if (picks.length) post({ type: "menu", x: e.clientX, y: e.clientY });
  });

  // The wheel turned while a selection frame is pulled: the frame grows with the page.
  on("scroll", () => marquee && marqueeAt(marquee.cx, marquee.cy), { capture: true, passive: true });

  const style = document.head.appendChild(document.createElement("style"));
  style.textContent =
    // Texts inside layers the design made click-through are still elements (owner: «навожу на текст — выбирается фон»).
    "html[data-apiway-editing] [data-slot]{cursor:default;pointer-events:auto!important}" +
    // A picture is never a viewer here: no zoom-in cursor (Lightbox sets it inline).
    "html[data-apiway-editing] img{cursor:inherit!important}" +
    // The page never jumps sideways when a scrollbar comes or goes.
    "html[data-apiway-editing]{scrollbar-gutter:stable}" +
    "html[data-apiway-editing] input,html[data-apiway-editing] textarea,html[data-apiway-editing] select{caret-color:transparent;overflow:hidden}" +
    "html[data-apiway-editing] [contenteditable]{outline:none;cursor:text;caret-color:currentColor}" +
    Object.values(CURSOR).map((c) => `html[data-apiway-cursor="${c}"] *{cursor:${c}!important}`).join("");

  // Apiway may be listening already (the frame reloaded after a save): say hello.
  post({ type: "ready", path: location.pathname, slots: document.querySelectorAll("[data-slot]").length, active: false, caps: [...EDITOR_CAPS] });

  return () => {
    for (const c of cleanups) c();
    deck.stop();
    style.remove();
    freezeFields(false);
    for (const u of objectUrls) URL.revokeObjectURL(u);
    if (frame) cancelAnimationFrame(frame);
    clearTimeout(treeTimer);
    clearTimeout(nudgeTimer);
    themeSheet?.remove();
  };
}
