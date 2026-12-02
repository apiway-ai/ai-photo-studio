/**
 * A presentation as DATA — the section a presentation's page is. Its slides are a list in
 * `site.config.ts → slots.deck.slides`, so Apiway's visual editor works on them like on any card list: a text is
 * edited in place, a picture is replaced by a drop, a slide is moved, copied or deleted. While the editor is on, the
 * deck shows ONE slide in its final frame — the PDF's frame, nothing moving (lib/site-core/editor-deck.ts, the editor's
 * capability `slides`; Apiway lists the slides beside it); an Apiway that does not send that command gets the plain
 * column of all slides. The story is back when the editor is closed, on the slide that stood in the frame.
 *
 *   // app/custom/sections.tsx — already registered by the kit:  export const customSections = { deck: DeckSection };
 *   // site.config.ts:  home: ["custom:deck"],
 *   //   slots: { deck: { motion: "mix", slides: [
 *   //     { kind: "title",   kicker: "…", title: "…", image: { src: "/content/a.jpg", alt: "…" } },
 *   //     { kind: "text",    kicker: "…", title: "…", text: "…", image: {…}, layout: "right" },   // "left" · "right" · "none" · "card" (the photo fills the slide, the words on a card over it)
 *   //     { kind: "stats",   items: [{ value: "50+", label: "…" }] },
 *   //     { kind: "cards",   title: "…", items: [{ title: "…", text: "…" }] },
 *   //     { kind: "table",   kicker: "…", rows: [["", "Standard", "Premium"], ["Exterior", "From 100$", "From 200$"]] },
 *   //     { kind: "chart",   title: "…", bars: [{ label: "2024", value: 120, text: "120 k" }] },
 *   //     { kind: "picture", image: {…}, caption: "…" },
 *   //     { kind: "film",    hold: 5, look: "cover", audio: "/content/music.mp3", scenes: [{ image: {…}, title: "…", text: "…" }] },
 *   //     { kind: "contact", kicker: "…", email: "…", phone: "…", address: "…" },
 *   //     { kind: "section", kicker: "01", title: "…", text: "…", image: {…} },                     // a part's opening slide
 *   //     { kind: "cards",   numbered: true, items: [{ title: "…", text: "…" }] },                  // the plan: 01, 02, 03…
 *   //     { kind: "cards",   items: [{ image: {…}, kicker: "January", title: "…", text: "…" }] },   // cards with a photo
 *   //     { kind: "groups",  title: "…", items: [{ title: "Instagram", rows: [["Followers", "48.2K"]] }] },
 *   //     { kind: "gallery", title: "…", items: [{ image: {…} }] },                                 // five pictures, the first large
 *   //     { kind: "gallery", layout: "strip", items: [...] }      // the same pictures as one row of tall frames
 *   //     { kind: "gallery", layout: "tall", items: [...] }       // upright tiles side by side — for pictures whose SUBJECT is upright (the kit also does it itself when the files are upright)
 *   //     { kind: "team",    title: "…", items: [{ image: {…}, title: "Name", label: "Role", text: "…" }] },
 *   //     { kind: "text",    title: "Foreword", text: "The lead — two or three lines.", aside: "The longer, smaller text beside it." },
 *   //     { kind: "steps",   title: "…", items: [{ title: "Step", text: "…" }] },                       // a process: points on one line
 *   //     { kind: "logos",   title: "…", items: [{ image: {…} }] },                                 // clients' marks in a row
 *   //     { kind: "quote",   title: "The words, large.", by: "Who said it" },
 *   //     { kind: "chart",   title: "…", labels: ["Jan", "Feb"], lines: [{ name: "Site", values: [36, 41] }] },   // lines
 *   //     { kind: "cards",   cols: 2, items: [{ icon: "check", title: "…", text: "…" }] },         // text in cells, a mark on a card
 *
 * A gallery's picture may carry a `title` — its caption, written over it. A gallery arranges itself by the number of its pictures: 2 — side by side, 3 and 5 — one large and the rest beside
 * it, 4 and 6 — an even grid, 7 and more — rows of four. A card's `icon` is one of the kit's own marks (Deck.tsx →
 * DECK_ICONS: check, star, heart, clock, chat, camera, pen, bolt, users, globe, chart, mail, pin, sun).
 *   //   ] } }
 *
 *   //     { kind: "product", title: "…", text: "…", image: {…}, label: "Choose a finish", swatches: [{ color: "#2a211c", name: "Black iron", chosen: true }], choice: "Black iron", meta: "No. 04 · $155 wholesale · $295 retail" },
 *   //     { kind: "spots",   title: "…", image: {…}, spots: [{ x: 62, y: 40, title: "Imola armchair", text: "from $2,900" }] },   // marks on a picture, x and y in %
 *
 * More kinds (all drawn by DeckSlides.tsx, each in the template's own manner):
 *   //     { kind: "shares",   title: "…", items: [{ value: "45%", title: "The work" }] },                  // shares of a whole: a ring and its legend (`value` is read as a number)
 *   //     { kind: "compare",  title: "…", items: [{ title: "Usual way", list: ["…"] }, { title: "With us", chosen: true, list: ["…"] }] },
 *   //     { kind: "pricing",  title: "…", items: [{ title: "Start", value: "$1,200", label: "one-off", list: ["…"], chosen: true }] },   // 2–3 plans
 *   //     { kind: "timeline", title: "…", items: [{ kicker: "Q1 2027", title: "Launch", text: "…", chosen: true }] },   // dates on one line
 *   //     { kind: "funnel",   title: "…", items: [{ value: "12,400", title: "visits" }] },                // each next step narrower
 *   //     { kind: "before",   title: "…", items: [{ image: {…}, title: "Before" }, { image: {…}, title: "After" }] },
 *   //     { kind: "case",     kicker: "A case", title: "…", items: [{ label: "The task", text: "…" }, { label: "What we did", text: "…" }, { label: "The result", value: "+212%", text: "…" }] },
 *   //     { kind: "faq",      title: "…", items: [{ title: "The question?", text: "The answer." }] },
 *   //     { kind: "market",   title: "…", items: [{ value: "$48B", title: "The whole market", text: "…" }, {…}, {…}] },   // three circles, the last is ours
 *   //     { kind: "matrix",   title: "…", axes: ["left", "right", "bottom", "top"], spots: [{ x: 80, y: 34, title: "We", chosen: true }] },   // a 2×2 field, x and y in % from the left and the top
 *   //     { kind: "org",      title: "…", lead: { title: "Project lead", label: "…" }, items: [{ title: "Design", label: "2 people" }] },
 *   //     { kind: "video",    title: "…", video: "/content/film.mp4", image: {…} },                        // a video file with its poster
 *   //     { kind: "page",     aspect: 1.778, ground: "#f4efe8", boxes: [                                   // a page copied from a reference: every block where the reference put it
 *   //       { t: "fill",  box: [0, 0, 0.5, 1], color: "#1d1d1b" },                                         // box = [x, y, w, h], fractions of the page
 *   //       { t: "image", box: [0.55, 0.1, 0.4, 0.8], image: {…}, vibe: "what the picture must show" },
 *   //       { t: "text",  box: [0.06, 0.12, 0.38, 0.2], role: "display", size: 64, family: "heading", color: "#fff", text: "…" } ] }
 *   //   a text's `size` is its height per 1000 of the page height; `role` — bigword · display · lede · quote · body · label · kicker · folio;
 *   //   `family` — heading · body · accent; also `weight`, `italic`, `upper`, `align` ("right" · "center"), `one` (stays one line).
 *   //   Keep each text near the reference's word count — the runtime makes a text that outgrows its block smaller, down to 0.55.
 * A slide of any kind may carry `suggested: true` — a blank the person was offered and has not filled in yet: Apiway's
 * preview marks it (“Suggested — fill in or delete”), and it is left out of the published presentation, the PDF and the
 * saved files. Deleting the field (when the slide has the person's own facts) publishes it.
 * A slide of any kind may carry `list: ["…"]` — on a `text` slide with four and more lines it is the deck's contents.
 *
 * Any slide may also carry `corners: ["top left", "top right", "bottom left", "bottom right"]` (small labels in its
 * corners), `brand: "MAISON"` (the name as one huge line), `list: ["…"]` (a menu of parts, links or two actions — the
 * template decides how it looks) and `object: { src, alt }` (a thing shot on white that stands over the slide's seam).
 * A card may carry `swatches` and `meta` too.
 * Small devices a template styles its own way: `mark: "a phrase"` on a slide — that phrase of its title or text is
 * stressed; `total: true` on a table — its last row is the total; a gallery's `layout: "fit"` — drawings and plans shown
 * whole, not cropped; any picture with `whole: true` (`image: { src, alt, whole: true, ground: "#eee" }`) — a product on a plain
 * ground, a drawing, a sample — stands whole in a light tile of its own ground, never cropped and never cut or tinted by a look (`ground: "none"` — whole and bare,
 * no tile: a sample, a photograph with its own edges);
 * `{ kind: "sign", items: [{ title: "Signed by", text: "Name\nCompany" }] }` — the agreement: who signs, a line
 * to sign on.
 * `motion` is "focus" · "film" · "dive" · "cards" · "mix" (the default), or "none" — no animation: the slides replace
 * each other by a plain cut and each stands at once in its final frame, as the PDF shows it (a specification, a
 * report, an instruction — a document that informs).
 * Beside `motion` the deck may carry `logo: { src, alt }` and `footer: "© 2026 …"` — a template that frames its slides
 * (look "frame") draws them on every slide. A `cards` slide may have an `image` of its own (the contents beside a picture).
 * Every slide may end with `note: "…"` — one small line under it. `look` (one of the kit's arrangements, Deck.tsx → DECK_LOOKS) beside `motion` is the
 * design template's own arrangement (see Deck.tsx); left out, the slides are plain.
 *
 * A slide's `layout` is its arrangement — the one thing "move it" means on a slide: the story template places the
 * headline and brings the rest in by itself, so elements are not dragged about; the picture stands on the right, on
 * the left, is left out, or fills the slide with the words on a card over it ("card").
 */
import { slotId, slotItemAttrs, slotItems, SlotImage, SlotText, slotValue } from "@/components/site-core/slots";

import { TRADE_LOOKS } from "./deck-looks-trade";
import type { Media } from "@/lib/site-core/schema";
import { slotAttrs } from "@/lib/site-core/slots";

import type { Ctx } from "./bits";
import { Deck, type DeckLook, type DeckMotion } from "./Deck";
import { deckImageLook, deckSlides, type DeckSource } from "./DeckSlides";

const MOTIONS: DeckMotion[] = ["focus", "film", "dive", "cards", "mix", "none"];
// A "use client" module's constants are not readable on the server — the section keeps its own lists.
const LOOKS: DeckLook[] = ["panel", "glow", "frame", "salon", "island", "glass", "deco", "book", "villa", "ember", "swiss", "nordic", "gloss", ...TRADE_LOOKS];
const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * A deck's picture is the `<img>` itself (no wrapper), so a template's arrangement places it directly — half of a
 * slide, an arch, a strip. With no picture yet it is the kit's «place for a photo».
 */
function DeckImage({ ctx, k, eager, placeholder, className }: { ctx: Ctx; k: string; eager?: boolean; placeholder?: boolean; className?: string }) {
  const v = slotValue(ctx, k) as Media | undefined;
  if (!v || typeof v !== "object" || typeof v.src !== "string") return placeholder ? <SlotImage ctx={ctx} k={k} className={className} placeholder /> : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...slotAttrs(slotId(ctx, k), "image")}
      src={v.src}
      alt={ctx.ty(v.alt)}
      width={v.width}
      height={v.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      {...deckImageLook(v, className)}
    />
  );
}

export function DeckSection({ ctx }: { ctx: Ctx }) {
  const slides = slotItems(ctx, "slides") as Record<string, unknown>[];
  // The slides are drawn by DeckSlides.tsx (the one place a slide's markup lives); here every word and picture is the
  // editor's slot.
  const src: DeckSource = {
    text: (k, o = {}) => {
      const v = slotValue(ctx, k);
      return (typeof v === "string" && v) || (typeof v === "number" && isFinite(v)) ? <SlotText ctx={ctx} k={k} as={o.as} className={o.className} mark={o.mark} /> : null;
    },
    image: (k, o = {}) => DeckImage({ ctx, k, ...o }),
    item: (k, index) => slotItemAttrs(ctx, k, index),
    t: ctx.t,
  };
  const motion = MOTIONS.find((m) => m === slotValue(ctx, "motion")) ?? "mix";
  return (
    <Deck
      motion={motion}
      look={LOOKS.find((l) => l === slotValue(ctx, "look"))}
      logo={str((slotValue(ctx, "logo") as Media | undefined)?.src) || undefined}
      footer={str(slotValue(ctx, "footer")) || undefined}
      save={slotValue(ctx, "save") !== false}
      labels={{
        save: ctx.t("Save"),
        pdf: "PDF",
        pptx: ctx.t("PowerPoint (.pptx)"),
        gslides: ctx.t("Google Slides (.pptx)"),
        gslidesHint: ctx.t("Saved. In Google Slides choose File → Open → Upload and pick this file."),
        html: ctx.t("Interactive presentation (HTML)"),
        soundOff: ctx.t("Tap for sound"),
        soundOn: ctx.t("Sound on"),
      }}
    >
      {deckSlides(slides, src)}
    </Deck>
  );
}
