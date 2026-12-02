"use client";

/**
 * A scroll deck — the interactive presentation's engine (no libraries). Every `<DeckSlide>` has the screen to
 * itself: the deck is as tall as its slides, one sticky stage holds them all, and the scroll position is written
 * onto each slide as `--t` (0 → 1, coming in) and `--o` (0 → 1, going out). The CSS of the slide's motion turns
 * those two numbers into the move, so the motion is scrubbed by the scroll — it never plays on its own.
 *
 *   <Deck motion="focus">                      // focus · film · dive · cards · mix (each slide its own move:
 *                                              // text slides arrive from below and from the side in turn,
 *                                              // pictures — as a dealt card and through an opening iris)
 *                                              // none — no animation: slides replace each other by a plain cut and
 *                                              // each stands at once in its final frame (what the PDF shows);
 *                                              // scroll, keys and dots work as ever — for documents that inform
 *     <DeckSlide><SlotText ctx={ctx} k="s1" as="h1" className="s-deck-h" /></DeckSlide>
 *     <DeckSlide media><SlotImage … /><p className="s-deck-cap">…</p></DeckSlide>   // a picture or a video, edge to edge
 *     <DeckSlide media hold={4}><DeckReel scenes={[{ image, title, text }]} audio="/music.mp3" /></DeckSlide>
 *     <DeckSlide><DeckCopy value="hello@site.com" href="mailto:hello@site.com" /></DeckSlide>
 *   </Deck>
 *
 * - `<DeckReel>` is a motion film made of the page's own pictures and lines (nothing is rendered or generated). In a
 *   slide with `hold` (that many screens of scroll) the reader SCROLLS through the film, scene by scene, back too;
 *   without `hold` it plays by itself while its slide is on the stage.
 * - `<DeckCopy>` is a contact taken with one click; `<DeckChart bars>` is a table's numbers as bars.
 * - A `<video>` in a slide plays only while its slide is on the stage; media with `data-sound` gets a sound button
 *   (a browser never starts sound by itself).
 * - "Save" (top right, `save={false}` takes it away): a PDF — one slide a page, through the browser's print — and
 *   ONE HTML file with the pictures inside and the animation working, to open with no internet.
 * - ← → ↑ ↓ PageUp PageDown Space and the dots on the right move slide by slide; with the pointer over the dots
 *   every slide's title stands beside its dot (the contents — deck-extras.ts).
 *
 * A slide a little taller than the screen is set smaller until it fits (down to 0.75 of its size, 0.9 on a phone;
 * its `data-fit` says the scale). With reduced motion, or when a slide does not fit even so (the deck's
 * `data-fit="no"`), the slides are an ordinary column — nothing is ever hidden or cut. So: make every slide fit one
 * screen, on a phone and on a low laptop window (1280×650) too.
 *
 * THE "STORY" TEMPLATE (`elements="story"`, the default) — how the things INSIDE a slide move. Its rules are the
 * owner's, from sixty rounds on the home page (2026-10-08); a new template may differ, these may not be broken:
 *   1. Everything is tied to the scroll — pictures, cards AND texts. Nothing plays by a timer or by a trigger:
 *      stop the wheel and the frame stands; scroll back and it runs back.
 *   2. One thought has the screen. The headline comes FIRST — large, alone, in the middle — then, as the reader
 *      scrolls, it goes to its place and gets smaller, and only then the rest comes («этот приём мне больше всего
 *      нравится, вот его за основу взять»).
 *   3. Slow, graceful, thoughtful — «это же как история», never «бум-бум и всё». The wheel is heavy on a desktop
 *      (a part of every wheel move, eased), so a flick cannot throw the reader past a slide. Not slower than that:
 *      «среднее между тем что было и тем что сейчас» is what these numbers are.
 *   4. Things arrive like cards from the side while the slide stands still, each a little after the one before; a
 *      move starts where the slide is already pinned and eases in and out — it never jumps.
 *   5. Not everything the same way: text rises, cards fly in from the right, a picture is pushed in, the last
 *      button pops.
 *   6. No empty screen between two slides and no colour edge travelling up the screen — one ground for all.
 *   7. Text is small and calm, like a presentation, not a poster; a card says one thing.
 *
 * The components below only draw the markup. Everything that moves is `mountDeck` — one plain function with no
 * imports, because the saved HTML file carries its source (`mountDeck.toString()`) as its whole script.
 */
import { Children, useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { mountDeck } from "../../lib/site-core/deck-runtime";
import { DECK_EXTRA_CSS } from "./deck-extras";
import { TRADE_LOOKS, TRADE_LOOKS_CSS } from "./deck-looks-trade";

export { mountDeck };

export const DECK_MOTIONS = ["focus", "film", "dive", "cards", "mix", "none"] as const;
export type DeckMotion = (typeof DECK_MOTIONS)[number];
export const DECK_LOOKS = ["panel", "glow", "frame", "salon", "island", "glass", "deco", "book", "villa", "ember", "swiss", "nordic", "gloss", ...TRADE_LOOKS] as const;
export type DeckLook = (typeof DECK_LOOKS)[number];
export type DeckLabels = { save: string; pdf: string; pptx: string; /** The same .pptx under Google's name, and the one line shown after it is saved. */ gslides: string; gslidesHint: string; html: string; soundOff: string; soundOn: string };
const LABELS: DeckLabels = { save: "Save", pdf: "PDF", pptx: "PowerPoint (.pptx)", gslides: "Google Slides (.pptx)", gslidesHint: "Saved. In Google Slides choose File → Open → Upload and pick this file.", html: "Interactive presentation (HTML)", soundOff: "Tap for sound", soundOn: "Sound on" };

/** The deck's stylesheet, once — for a page that draws many decks with `bare` (the templates' catalogue). */
export function DeckStyles() {
  return <style dangerouslySetInnerHTML={{ __html: DECK_CSS + TRADE_LOOKS_CSS + "\n" + DECK_EXTRA_CSS }} />;
}

export function Deck({ motion = "mix", elements = "story", look, logo, footer, children, label = "Presentation", save = true, labels, still, bare }: { motion?: DeckMotion; /** A design template's own arrangement: "panel" — a soft light ground with white cards, a picture tall in a rounded frame; "glow" — a soft colour glow behind, the heading at the top and the rest at the foot; "glass" · "deco" · "book" · "villa" · "ember" · "swiss" · "nordic" · "gloss" — see each one's note in DECK_CSS; "island" — photographs fill the slide, a handwritten heading over them, arches and tilted snapshots; "salon" — a dark ground, all centred, a thin display serif, a filmstrip of square pictures and captions under pictures; "frame" — text on the left and the picture filling the right half, a strip of pictures across the foot, bold capitals, a page number and a label on every slide, tables edge to edge. */ look?: DeckLook; /** The brand's mark and one small line (© …) — a template that frames its slides draws them on every slide. */ logo?: string; footer?: string; /** How the things inside a slide move: the "story" template, or "none" — they stand still. */ elements?: "story" | "none"; children: ReactNode; label?: string; /** The "Save" button (PDF · PowerPoint · HTML) for everyone who opens the link. */ save?: boolean; labels?: Partial<DeckLabels>; /** The final frame of every slide in a fixed 1440×810 box, with no runtime, no dots and no "Save" — a template's cover in the catalogue. */ still?: boolean; /** Draw no stylesheet of its own: the page has one <DeckStyles /> for all its decks. */ bare?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const count = Children.toArray(children).length;
  const l = { ...LABELS, ...labels };
  useEffect(() => (root.current && !still ? mountDeck(root.current) : undefined), [count, motion, elements, still]);
  return (
    <div ref={root} className={still ? "s-deck s-deck-still" : "s-deck"} data-motion={motion} data-elements={motion === "none" ? "none" : elements} data-look={look} style={logo || footer ? ({ ...(logo ? { "--s-deck-logo": `url(${JSON.stringify(logo)})` } : {}), ...(footer ? { "--s-deck-foot": JSON.stringify(footer) } : {}) } as CSSProperties) : undefined} role="region" aria-roledescription="carousel" aria-label={label}>
      {bare ? null : <DeckStyles />}
      <div className="s-deck-stage">
        {children}
        {count > 1 ? (
          <nav className="s-deck-dots" aria-label={label}>
            {Array.from({ length: count }, (_, i) => (
              <button key={i} type="button" aria-label={`${i + 1} / ${count}`} />
            ))}
          </nav>
        ) : null}
        <button type="button" className="s-deck-sound" hidden data-off={l.soundOff} data-on={l.soundOn} aria-pressed="false">
          {l.soundOff}
        </button>
        {save && !still ? (
          <div className="s-deck-save">
            <button type="button" aria-label={l.save} title={l.save}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
              </svg>
            </button>
            <div className="s-deck-save-menu" hidden>
              <button type="button" data-save="pdf">
                {l.pdf}
              </button>
              <button type="button" data-save="pptx">
                {l.pptx}
              </button>
              <button type="button" data-save="gslides" data-hint={l.gslidesHint}>
                {l.gslides}
              </button>
              <button type="button" data-save="html">
                {l.html}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * One screen of the deck. `media` — its picture, video or film fills the screen and the text stands over it.
 * `hold` — how many screens of scroll it keeps the stage (a film scrolled through). `motion` — its own move.
 */
export function DeckSlide({ children, media, motion, hold, className, item }: { children: ReactNode; media?: boolean; motion?: Exclude<DeckMotion, "mix" | "none">; hold?: number; className?: string; /** `slotItemAttrs(…)` — makes the slide a card of its list for Apiway's editor (move, copy, delete). */ item?: Record<string, string> }) {
  return (
    <section className={"s-deck-slide" + (media ? " s-deck-media" : "") + (className ? " " + className : "")} data-motion={motion} data-hold={hold} {...item}>
      {/* a suggested slide (a blank to fill in): its mark, in the preview only — `data-suggested` carries the words */}
      {item?.["data-suggested"] ? <span className="s-deck-suggested">{item["data-suggested"]}</span> : null}
      <div className="s-deck-body">{children}</div>
    </section>
  );
}

/** A contact the reader takes with one click — the whole line is the button; `href` (mailto:, tel:) adds a small link beside it. */
export function DeckCopy({ value, href, className, copied = "Copied", open = "Open" }: { value: string; href?: string; className?: string; copied?: string; open?: string }) {
  return (
    <span className={"s-deck-copy" + (className ? " " + className : "")}>
      <button type="button" data-value={value} data-copied={copied}>
        {value}
        <span className="s-deck-copy-mark">
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2.5" />
            <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" />
          </svg>
        </span>
      </button>
      {href ? (
        <a href={href} className="s-deck-copy-open">
          {open}
        </a>
      ) : null}
    </span>
  );
}

/**
 * Numbers as bars — a table the person gave, shown, not retyped: each value stands on its bar AS WRITTEN (`text`),
 * the bar's height is the number (`value`). In the story template the bars grow with the scroll, one after another.
 */
export function DeckChart({ bars, label }: { bars: { label: string; value: number; text?: string }[]; label?: string }) {
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.value)));
  return (
    <div className="s-deck-chart" role="img" aria-label={label ?? bars.map((b) => `${b.label}: ${b.text ?? b.value}`).join(", ")}>
      {bars.map((b, i) => (
        <div key={i} className="s-deck-bar" style={{ ["--v" as string]: Math.abs(b.value) / max }}>
          <b>{b.text ?? b.value}</b>
          <i />
          <span>{b.label}</span>
        </div>
      ))}
    </div>
  );
}

export type ReelScene = { image: string; title: string; text?: string };

/**
 * A film made of pictures and lines: each scene opens with a wipe, drifts slowly and gives way to the next. `look`
 * is its template: "cover" — the picture fills the screen, the line stands on it; "split" — the line on the deck's
 * own ground beside a framed picture. In a slide with `hold` the reader scrolls through it; else it plays by itself.
 */
export function DeckReel({ scenes, audio, seconds = 3.4, look = "cover" }: { scenes: ReelScene[]; audio?: string; seconds?: number; look?: "cover" | "split" }) {
  return (
    <div className={"s-reel s-reel-" + look} data-seconds={seconds} style={{ ["--s-reel-t" as string]: `${seconds}s` }}>
      {scenes.map((sc, i) => (
        <figure key={i} className="s-reel-scene">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sc.image} alt="" />
          <figcaption>
            <strong>
              {sc.title.split(" ").map((w, j) => (
                <span key={j} style={{ ["--j" as string]: j }}>
                  <i>{w}</i>
                </span>
              ))}
            </strong>
            {sc.text ? <em>{sc.text}</em> : null}
          </figcaption>
        </figure>
      ))}
      <div className="s-reel-bars">
        {scenes.map((_, i) => (
          <button key={i} type="button" aria-label={`${i + 1} / ${scenes.length}`} />
        ))}
      </div>
      {audio ? <audio src={audio} loop muted preload="none" data-sound /> : null}
    </div>
  );
}

/**
 * Numbers as lines — one or several series over the same labels (months, years). Every value is the person's own;
 * the line only shows its course.
 */
export function DeckLine({ labels, lines, label }: { labels: string[]; lines: { name: string; values: number[] }[]; label?: string }) {
  const all = lines.flatMap((l) => l.values);
  const max = Math.max(1, ...all);
  const min = Math.min(0, ...all);
  const n = Math.max(2, ...lines.map((l) => l.values.length));
  const at = (v: number, i: number) => `${((i / (n - 1)) * 100).toFixed(2)},${(50 - ((v - min) / (max - min || 1)) * 46 - 2).toFixed(2)}`;
  return (
    <div className="s-deck-line" role="img" aria-label={label ?? lines.map((l) => `${l.name}: ${l.values.join(", ")}`).join("; ")}>
      {lines.length > 1 ? (
        <p className="s-deck-legend">
          {lines.map((l, i) => (
            <span key={i}>{l.name}</span>
          ))}
        </p>
      ) : null}
      <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
        {lines.map((l, i) => (
          <polyline key={i} points={l.values.map(at).join(" ")} />
        ))}
      </svg>
      <p className="s-deck-axis">
        {labels.map((x, i) => (
          <span key={i}>{x}</span>
        ))}
      </p>
    </div>
  );
}

/** The kit's own small marks for a card — a closed set, so a deck never carries a foreign icon font. */
export const DECK_ICONS: Record<string, string> = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  star: "M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z",
  heart: "M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.1c0 5.1-7 9.4-7 9.4z",
  clock: "M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  chat: "M5 6h14v10H10l-5 4z",
  camera: "M4 8h3l1.5-2h7L17 8h3v11H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  pen: "M5 19l1-4L16 5l3 3L9 18z",
  bolt: "M13 3L5 13h6l-1 8 8-10h-6z",
  users: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 8c0-3 2.7-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5.5M17.5 14.5c2 .6 3.5 2.2 3.5 4.5",
  globe: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16",
  chart: "M5 19V10M12 19V5M19 19v-7",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  pin: "M12 21s-6-5.6-6-10a6 6 0 1 1 12 0c0 4.4-6 10-6 10zM12 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
};
export function DeckIcon({ name }: { name: string }) {
  const d = DECK_ICONS[name];
  if (!d) return null;
  return (
    <span className="s-deck-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    </span>
  );
}

/**
 * Kept beside the component so the deck is whole in one file (and in the saved HTML). Colours and fonts come from
 * the style passport (`--s-*`), each with a plain fallback. Without `.s-deck-on` (no JavaScript, reduced motion, a
 * slide that does not fit) every motion rule is off and the slides are a column.
 */
export const DECK_CSS = `
/* an app's passport names the text colour --s-text; zero specificity, so an app's own --s-ink still wins */
:where(.site){--s-ink:var(--s-text)}
.s-deck{position:relative;background:var(--s-bg,#fff);color:var(--s-ink,#111)}
.s-deck-slide{position:relative;display:grid;place-items:center;min-height:100svh;padding:clamp(24px,6vw,96px);box-sizing:border-box;background:var(--s-bg,#fff);overflow:hidden}
.s-deck-body{width:100%;max-width:1240px;text-wrap:balance}
.s-deck-body,.s-deck-col{display:flex;flex-direction:column;gap:clamp(14px,2.2vw,28px)}
.s-deck-h{font-family:var(--s-font-heading,inherit);font-size:clamp(30px,4.4vw,64px);line-height:1.04;letter-spacing:-.025em;font-weight:700;margin:0}
.s-deck-kicker{font-size:clamp(12px,1vw,14px);letter-spacing:.16em;text-transform:uppercase;opacity:.6;margin:0}
.s-deck-p{font-size:clamp(17px,1.7vw,24px);line-height:1.5;max-width:46ch;margin:0;text-wrap:pretty}
/* never one word alone on the last line (owner, 2026-10-09: «НИКОГДА не ставить одно слово с новой строки, всегда минимум два»): a heading and every short text is BALANCED — its lines come out near-equal, so the last one cannot be a single word; long text is set pretty, which keeps at least two words there. Said on the elements themselves, because a host page's own heading style would otherwise win over the slide's. */
.s-deck .s-deck-h,.s-deck .s-deck-kicker,.s-deck .s-deck-grid h3,.s-deck .s-deck-cap,.s-deck .s-deck-note,.s-deck .s-deck-stat,.s-deck .s-deck-table th,.s-deck .s-deck-list li,.s-deck .s-deck-brand,.s-deck .s-deck-meta{text-wrap:balance!important}
.s-deck .s-deck-p,.s-deck .s-deck-aside,.s-deck .s-deck-grid p,.s-deck .s-deck-table td{text-wrap:pretty!important}
.s-deck-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:clamp(20px,4vw,64px);align-items:center}
.s-deck-cols img,.s-deck-cols video{width:100%;height:auto;max-height:68svh;object-fit:cover;border-radius:var(--s-radius,18px)}
/* a page copied from a reference (kind "page", DeckSlides.tsx): blocks by fractions of the page, type in thousandths of its height */
.s-deck-page{padding:clamp(10px,2.4vw,36px)}
.s-deck-page .s-deck-body{max-width:none;align-items:center}
.s-deck-canvas{position:relative;width:min(100%,calc((100svh - 2*clamp(10px,2.4vw,36px))*var(--a)));aspect-ratio:var(--a);container-type:size;overflow:hidden;text-wrap:initial}
.s-deck-pbox{position:absolute;box-sizing:border-box}
.s-deck-pline{border-top:1.5px solid currentColor;opacity:.5}
.s-deck-pimg>img,.s-deck-pimg>.s-media,.s-deck-pimg>.s-media>img{display:block;width:100%;height:100%;object-fit:cover;border-radius:0;max-height:none}
.s-deck-ptext{font-size:calc(var(--s) * var(--k,1) * .1cqh);line-height:1.22}
.s-deck-ptext>p{margin:0;font:inherit;line-height:inherit;letter-spacing:inherit;white-space:pre-line}
.s-deck .s-deck-ptext>p{text-wrap:pretty!important}
.s-deck .s-deck-p-display>p,.s-deck .s-deck-p-bigword>p,.s-deck .s-deck-p-lede>p{text-wrap:balance!important}
.s-deck-p-display,.s-deck-p-bigword{line-height:1.05}
.s-deck-pupper{text-transform:uppercase}
.s-deck-pone>p{white-space:nowrap}
/* the block is the reference's ink, measured tight: another face needs a little more room before it wraps */
.s-deck-ptext:not([style*=text-align])>p{width:106%}
.s-deck-p-kicker,.s-deck-p-label{letter-spacing:.06em}
@media screen and (max-width:760px){.s-deck-canvas{width:100%;aspect-ratio:auto;container-type:normal;display:flex;flex-direction:column;gap:16px;overflow:visible}.s-deck-pbox{position:static!important;width:auto!important;height:auto!important}.s-deck-pfill,.s-deck-pline{display:none}.s-deck-ptext{font-size:var(--m,16px)!important}.s-deck-pone>p{white-space:normal}.s-deck-pimg>img,.s-deck-pimg>.s-media>img{height:auto;aspect-ratio:var(--r)}}
.s-deck-clip{position:relative;min-width:0}
.s-deck-clip video{display:block}
.s-deck-play{position:absolute;inset:0;margin:auto;width:clamp(56px,6vw,96px);height:clamp(56px,6vw,96px);border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;background:rgba(255,255,255,.9);color:#0b0b0b;box-shadow:0 8px 30px rgba(0,0,0,.35);transition:scale .2s ease-out,opacity .2s}
.s-deck-play:hover{scale:1.06}
.s-deck-play svg{width:42%;height:42%;fill:currentColor;margin-left:6%}
.s-deck-clip[data-playing] .s-deck-play{opacity:0;pointer-events:none}
.s-deck-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:clamp(16px,2.4vw,36px)}
.s-deck-grid h3{font-size:clamp(17px,1.5vw,22px);margin:0 0 8px}
.s-deck-grid p,.s-deck-list{font-size:clamp(14px,1.15vw,17px);line-height:1.5;margin:0;opacity:.78}
.s-deck-stat{white-space:nowrap;font-family:var(--s-font-heading,inherit);font-size:clamp(40px,5.4vw,88px);line-height:1;letter-spacing:-.03em;font-weight:700;display:block;margin:0 0 .16em}
.s-deck-list{padding:0;list-style:none;display:grid;gap:.5em;font-size:clamp(17px,1.7vw,24px);opacity:1}
.s-deck-table{width:100%;border-collapse:collapse;font-size:clamp(15px,1.5vw,22px)}
.s-deck-table th,.s-deck-table td{text-align:left;padding:.62em .4em;border-bottom:1px solid color-mix(in srgb,currentColor 16%,transparent);font-weight:400}
.s-deck-table thead th{font-size:.7em;letter-spacing:.14em;text-transform:uppercase;opacity:.6}
.s-deck-chart{display:flex;align-items:flex-end;gap:clamp(10px,2vw,32px);height:min(46svh,420px)}
.s-deck-bar{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch;gap:8px;text-align:center}
.s-deck-bar b{font-size:clamp(15px,1.6vw,24px);font-weight:700}
.s-deck-bar i{display:block;height:calc(var(--v) * 78%);min-height:3px;border-radius:8px 8px 2px 2px;background:currentColor;transform-origin:50% 100%}
.s-deck-bar span{font-size:clamp(12px,1vw,15px);opacity:.7;overflow-wrap:anywhere}
.s-deck-media{padding:0}
.s-deck-media>.s-deck-body{max-width:none;height:100%;min-height:100svh;justify-content:flex-end;padding:clamp(24px,5vw,72px);box-sizing:border-box;color:#fff}
.s-deck-media>.s-deck-body>img,.s-deck-media>.s-deck-body>video,.s-deck-media>.s-deck-body>picture>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.s-deck-media>.s-deck-body>*{position:relative;z-index:1}
.s-deck-media>.s-deck-body::after{content:"";position:absolute;inset:50% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.55));z-index:0;pointer-events:none}
/* a full-screen picture is a ground, not content to select: a double click used to paint it blue with no way back */
.s-deck-media>.s-deck-body>img,.s-deck-media>.s-deck-body>video,.s-deck-media>.s-deck-body>picture>img,.s-reel img{user-select:none;-webkit-user-select:none;-webkit-user-drag:none}
.s-deck-copy{display:inline-flex;align-items:baseline;gap:.5em;flex-wrap:wrap}
.s-deck-copy button{font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;padding:0;margin:0;cursor:copy;text-align:left;display:inline-flex;align-items:center;gap:.35em;user-select:text;-webkit-user-select:text}
.s-deck-copy-mark{display:inline-flex;font-size:max(14px,.26em);font-weight:500;letter-spacing:0;opacity:.45;transition:opacity .2s;white-space:nowrap}
.s-deck-copy button:hover .s-deck-copy-mark,.s-deck-copy button:focus-visible .s-deck-copy-mark{opacity:1}
.s-deck-copy-open{font-size:max(13px,.22em);font-weight:500;letter-spacing:0;opacity:.6;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.s-deck-cap{font-size:clamp(15px,1.3vw,19px);margin:0;max-width:60ch;text-shadow:0 1px 18px rgba(0,0,0,.5)}
.s-deck-media>.s-deck-body>.s-reel{position:absolute;inset:0;z-index:0}
.s-reel{background:#0b0b0b;color:#fff;overflow:hidden}
.s-reel-scene{position:absolute;inset:0;margin:0;opacity:0;clip-path:inset(0 100% 0 0);transition:clip-path 1.1s cubic-bezier(.7,0,.2,1),opacity .01s 1.1s}
.s-reel-scene:nth-child(3n+2){clip-path:inset(100% 0 0 0)}
.s-reel-scene:nth-child(3n){clip-path:circle(0% at 50% 50%)}
.s-reel-scene.is-on{opacity:1;z-index:2;clip-path:inset(0);transition:clip-path 1.1s cubic-bezier(.7,0,.2,1)}
.s-reel-scene:nth-child(3n).is-on{clip-path:circle(75% at 50% 50%)}
.s-reel-scene img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.22) translate(2%,1%);transition:transform 0s 1.2s}
.s-reel-scene:nth-child(even) img{transform:scale(1.22) translate(-2%,-1%)}
.s-reel-scene.is-on img{transform:none;transition:transform calc(var(--s-reel-t) + 1.4s) cubic-bezier(.2,.6,.2,1)}
.s-reel-scene::after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.s-reel-scene figcaption{position:absolute;z-index:1;left:clamp(24px,6vw,96px);right:clamp(24px,6vw,96px);bottom:clamp(64px,12vh,130px);display:flex;flex-direction:column;gap:14px}
.s-reel-scene strong{font-family:var(--s-font-heading,inherit);font-size:clamp(36px,7vw,112px);line-height:1;letter-spacing:-.03em;font-weight:700}
.s-reel-scene strong span{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em;margin-right:.24em}
.s-reel-scene strong i{display:inline-block;font-style:normal;transform:translateY(110%);transition:transform 0s 1.2s}
.s-reel-scene.is-on strong i{transform:none;transition:transform .9s cubic-bezier(.2,.8,.2,1) calc(.35s + var(--j) * .09s)}
.s-reel-scene em{font-style:normal;font-size:clamp(16px,1.8vw,26px);opacity:0;transform:translateY(14px);transition:opacity 0s 1.2s,transform 0s 1.2s}
.s-reel-scene.is-on em{opacity:.92;transform:none;transition:opacity .7s .9s,transform .7s .9s}
.s-reel-bars{position:absolute;z-index:3;top:clamp(56px,8vh,76px);left:clamp(24px,6vw,96px);right:clamp(24px,6vw,96px);display:flex;gap:6px}
.s-reel-bars button{flex:1;height:14px;padding:0;border:0;background:none;cursor:pointer;position:relative;color:inherit}
.s-reel-bars button::before,.s-reel-bars button::after{content:"";position:absolute;left:0;top:6px;height:2px;border-radius:2px;background:currentColor}
.s-reel-bars button::before{width:100%;opacity:.3}
.s-reel-bars button::after{width:0}
.s-reel-bars .is-done::after{width:100%}
.s-reel-bars .is-on::after{animation:s-reel-bar var(--s-reel-t) linear forwards}
@keyframes s-reel-bar{to{width:100%}}
/* scrubbed by the scroll (a held slide): no timed transitions — --e opens the scene, --c pushes its picture in,
   --q (the scene's own 0…1) lifts the words one by one and lets them go at the end */
.s-reel-scrub .s-reel-scene,.s-reel-scrub .s-reel-scene *,.s-reel-scrub .s-reel-scene.is-on,.s-reel-scrub .s-reel-scene.is-on *{transition:none!important}
.s-reel-scrub .s-reel-scene{opacity:1;z-index:1;clip-path:inset(0 calc((1 - var(--e,0)) * 100%) 0 0)}
.s-reel-scrub .s-reel-scene:nth-child(3n+2){clip-path:inset(calc((1 - var(--e,0)) * 100%) 0 0 0)}
.s-reel-scrub .s-reel-scene:nth-child(3n){clip-path:circle(calc(var(--e,0) * 75%) at 50% 50%)}
.s-reel-scrub .s-reel-scene img,.s-reel-scrub .s-reel-scene.is-on img{transform:scale(calc(1.28 - var(--c,0) * .28)) translate(calc((1 - var(--c,0)) * 3%),calc((1 - var(--c,0)) * 2%))}
.s-reel-scrub .s-reel-scene:nth-child(even) img,.s-reel-scrub .s-reel-scene:nth-child(even).is-on img{transform:scale(calc(1 + var(--c,0) * .24)) translate(calc(var(--c,0) * -2%),0)}
.s-reel-scrub .s-reel-scene strong i,.s-reel-scrub .s-reel-scene.is-on strong i{transform:translateY(calc((1 - clamp(0,(var(--q,0) - .04 - var(--j) * .05) / .22,1)) * 110% - clamp(0,(var(--q,0) - .86) / .14,1) * 110%))}
.s-reel-scrub .s-reel-scene em,.s-reel-scrub .s-reel-scene.is-on em{opacity:calc(clamp(0,(var(--q,0) - .22) / .2,1) - clamp(0,(var(--q,0) - .86) / .14,1));transform:translateY(calc((1 - clamp(0,(var(--q,0) - .22) / .2,1)) * 18px))}
.s-reel-scrub .s-reel-scene:last-of-type strong i,.s-reel-scrub .s-reel-scene:last-of-type.is-on strong i{transform:translateY(calc((1 - clamp(0,(var(--q,0) - .04 - var(--j) * .05) / .22,1)) * 110%))}
.s-reel-scrub .s-reel-scene:last-of-type em,.s-reel-scrub .s-reel-scene:last-of-type.is-on em{opacity:clamp(0,(var(--q,0) - .22) / .2,1)}
.s-reel-scrub .s-reel-bars button::after,.s-reel-scrub .s-reel-bars .is-done::after{width:calc(var(--f,0) * 100%);animation:none}
/* the "split" template: the line on the deck's own ground, the picture framed beside it */
.s-reel-split{background:var(--s-bg,#fff);color:var(--s-ink,#111)}
.s-reel-split .s-reel-scene{background:var(--s-bg,#fff)}
.s-reel-split .s-reel-scene::after{content:none}
.s-reel-split .s-reel-scene img{inset:14% 6% 14% 52%;width:42%;height:72%;border-radius:var(--s-radius,18px)}
.s-reel-split .s-reel-scene figcaption{left:6%;right:54%;top:0;bottom:0;justify-content:center}
.s-reel-split .s-reel-scene strong{font-size:clamp(32px,5.2vw,84px)}
@media screen and (max-width:760px){.s-reel-split .s-reel-scene img{inset:12% 6% 46% 6%;width:88%;height:42%}.s-reel-split .s-reel-scene figcaption{left:6%;right:6%;top:58%;justify-content:flex-start}}
@media (prefers-reduced-motion:reduce){.s-reel-scene,.s-reel-scene img,.s-reel-scene strong i,.s-reel-scene em{transition:none!important}}
.s-deck-dots,.s-deck-sound,.s-deck-save{display:none}
.s-deck-on{height:calc(var(--s-deck-n) * 100svh)}
.s-deck-on>.s-deck-stage{position:sticky;top:0;height:100svh;display:grid;overflow:hidden}
.s-deck-on .s-deck-slide{grid-area:1/1;min-height:0;height:100svh;will-change:transform,opacity;--k:calc(1 - var(--t,0))}
.s-deck-on .s-deck-media>.s-deck-body{min-height:0}
.s-deck-on .s-deck-dots{display:flex;flex-direction:column;gap:10px;position:absolute;right:clamp(10px,1.6vw,24px);top:50%;transform:translateY(-50%);z-index:5;mix-blend-mode:difference}
.s-deck-dots button{position:relative;width:8px;height:8px;padding:0;border:0;border-radius:99px;background:#fff;opacity:.35;cursor:pointer;transition:height .3s,opacity .3s}
.s-deck-dots button::before{content:"";position:absolute;inset:-5px -8px}
.s-deck-dots button[aria-current]{height:26px;opacity:1}
.s-deck-on .s-deck-sound:not([hidden]){display:block;position:absolute;left:50%;bottom:clamp(16px,3vw,36px);transform:translateX(-50%);z-index:5;padding:12px 22px;border:0;border-radius:99px;background:#fff;color:#111;font:600 15px/1 inherit;cursor:pointer;box-shadow:0 8px 30px rgba(0,0,0,.3)}
.s-deck-on .s-deck-save{display:block;position:absolute;top:clamp(10px,1.6vw,20px);right:clamp(10px,1.6vw,20px);z-index:6}
/* a deck that stays a column (reduced motion, a slide that does not fit) keeps its Save; data-fit says the script runs */
html:not([data-apiway-editing]) .s-deck[data-fit]:not(.s-deck-on):not(.s-deck-still) .s-deck-save{display:block;position:fixed;top:clamp(10px,1.6vw,20px);right:clamp(10px,1.6vw,20px);z-index:6}
.s-deck-save>button{display:grid;place-items:center;width:40px;height:40px;border:0;border-radius:99px;background:rgba(20,20,20,.72);color:#fff;cursor:pointer;backdrop-filter:blur(10px)}
.s-deck-save>button[aria-busy]{opacity:.5;pointer-events:none}
.s-deck-save-menu{position:absolute;top:48px;right:0;display:flex;flex-direction:column;min-width:200px;white-space:nowrap;padding:6px;border-radius:14px;background:#fff;color:#111;box-shadow:0 12px 40px rgba(0,0,0,.28)}
.s-deck-save-menu[hidden]{display:none}
.s-deck-save-menu button{padding:10px 12px;border:0;border-radius:9px;background:none;font:500 14px/1.2 inherit;color:inherit;text-align:left;white-space:nowrap;cursor:pointer}
.s-deck-save-menu button:hover{background:#f0f0f0}
/* focus — the phrase comes up out of a blur and leaves upward; the ground never moves */
.s-deck-on .s-deck-slide[data-m=focus]{background:none;opacity:calc(var(--t,0) * (1 - var(--o,0)))}
.s-deck-on .s-deck-slide[data-m=focus]>.s-deck-body{transform:translateY(calc(var(--k) * 56px - var(--o,0) * 56px));filter:blur(calc(var(--k) * 10px))}
/* film — a strip of frames pulled sideways */
.s-deck-on .s-deck-slide[data-m=film]{transform:translateX(calc((var(--k) - var(--o,0)) * 100%))}
.s-deck-on .s-deck-slide[data-m=film]>.s-deck-body{transform:translateX(calc((var(--k) - var(--o,0)) * 18%))}
/* dive — the reader flies through each slide into the next */
.s-deck-on .s-deck-slide[data-m=dive]{background:none;opacity:calc(var(--t,0) * (1 - var(--o,0)));transform:scale(calc(.72 + .28 * var(--t,0) + var(--o,0) * .9))}
/* cards — each slide is dealt over the last one, which sinks back */
.s-deck-on .s-deck-slide[data-m=cards]{transform:translateY(calc(var(--k) * 104%)) rotate(calc(var(--k) * 5deg)) scale(calc(1 - var(--o,0) * .08));filter:brightness(calc(1 - var(--o,0) * .45));border-radius:calc((var(--k) + var(--o,0)) * 28px);box-shadow:0 -30px 80px -30px rgba(0,0,0,.4);transform-origin:50% 100%}
/* mix — every slide is opaque and ARRIVES over the one before it, each kind its own way (a sheet from below, a
   sheet from the side, a dealt card, an opening iris); nothing fades through anything. The slide underneath only
   steps back a little. */
.s-deck-on[data-motion=mix] .s-deck-slide[data-m]{background:var(--s-bg,#fff);opacity:1;filter:none;border-radius:0;box-shadow:none;clip-path:none;transform:scale(calc(1 - var(--o,0) * .05));transform-origin:50% 50%}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m]>.s-deck-body{transform:none;filter:none}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=focus]{transform:translateY(calc(var(--k) * 100%)) scale(calc(1 - var(--o,0) * .05));box-shadow:0 -24px 70px -20px rgba(0,0,0,.35)}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=focus]>.s-deck-body{transform:translateY(calc(var(--k) * 90px))}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=film]{transform:translateX(calc(var(--k) * 100%)) scale(calc(1 - var(--o,0) * .05));box-shadow:-24px 0 70px -20px rgba(0,0,0,.35)}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=film]>.s-deck-body{transform:translateX(calc(var(--k) * 22%))}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=cards]{transform:translateY(calc(var(--k) * 104%)) rotate(calc(var(--k) * 5deg)) scale(calc(1 - var(--o,0) * .05));border-radius:calc(var(--k) * 28px);box-shadow:0 -30px 80px -30px rgba(0,0,0,.4);transform-origin:50% 100%}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=dive]{clip-path:circle(calc(var(--t,0) * 75%) at 50% 50%)}
.s-deck-on[data-motion=mix] .s-deck-slide[data-m=dive]>.s-deck-body>img,.s-deck-on[data-motion=mix] .s-deck-slide[data-m=dive]>.s-deck-body>video{transform:scale(calc(1 + var(--k) * .2))}
/* none — no animation: a slide is simply there or not (the runtime cuts from one to the next), each in its final frame, as the PDF shows it */
.s-deck-on[data-motion=none] .s-deck-slide{--q:1;--k:0;opacity:1;transform:none;filter:none;clip-path:none;border-radius:0;box-shadow:none;transition:none;will-change:auto}
.s-deck-on[data-motion=none] .s-deck-slide>.s-deck-body{transform:none;filter:none}
/* the "story" template — the things inside a slide, each placed by --q (the slide's own 0…1); see the rules above */
.s-deck-on[data-elements=story] .s-deck-slide{--q:0}
.s-deck-on[data-elements=story] .s-deck-told .s-deck-h{transform-origin:0 50%;transform:translateY(calc((1 - clamp(0,(var(--q) - .26) / .3,1)) * var(--dy,0px))) scale(calc(1 + (1 - clamp(0,(var(--q) - .26) / .3,1)) * .2))}
.s-deck-on[data-elements=story] .s-deck-told>.s-deck-body>:not(.s-deck-h):not(.s-deck-cols):not(.s-deck-grid),.s-deck-on[data-elements=story] .s-deck-told .s-deck-col>:not(.s-deck-h){--e:clamp(0,(var(--q) - .46 - var(--n,0) * .055) / .26,1);opacity:var(--e);transform:translateY(calc((1 - var(--e)) * 44px))}
.s-deck-on[data-elements=story] .s-deck-told .s-deck-object{--e:clamp(0,(var(--q) - .1) / .62,1)!important}
.s-deck-on[data-elements=story] .s-deck-told .s-deck-cols>img,.s-deck-on[data-elements=story] .s-deck-told .s-deck-cols>video{--e:clamp(0,(var(--q) - .5) / .34,1);opacity:var(--e);transform:translateX(calc((1 - var(--e)) * 22%)) rotate(calc((1 - var(--e)) * 3deg))}
.s-deck-on[data-elements=story] .s-deck-told .s-deck-grid>*,.s-deck-on[data-elements=story] .s-deck-slide:not(.s-deck-told):not(.s-deck-media) .s-deck-grid>*{--e:clamp(0,(var(--q) - .4 - var(--n,0) * .07) / .24,1);opacity:var(--e);transform:translateX(calc((1 - var(--e)) * 60vw)) rotate(calc((1 - var(--e)) * 5deg))}
.s-deck-on[data-elements=story] .s-deck-slide:not(.s-deck-told):not(.s-deck-media) .s-deck-grid>*{--e:clamp(0,(var(--q) - .08 - var(--n,0) * .1) / .4,1)}
.s-deck-on[data-elements=story] .s-deck-table tbody tr{--e:clamp(0,(var(--q) - .46 - var(--n,0) * .05) / .2,1);opacity:var(--e);transform:translateY(calc((1 - var(--e)) * 18px))}
.s-deck-on[data-elements=story] .s-deck-bar{--e:clamp(0,(var(--q) - .3 - var(--n,0) * .07) / .34,1)}
.s-deck-on[data-elements=story] .s-deck-bar i{transform:scaleY(var(--e))}
.s-deck-on[data-elements=story] .s-deck-bar b{opacity:var(--e)}
.s-deck-on[data-elements=story] .s-deck-slide :nth-child(2){--n:1}
.s-deck-on[data-elements=story] .s-deck-slide :nth-child(3){--n:2}
.s-deck-on[data-elements=story] .s-deck-slide :nth-child(4){--n:3}
.s-deck-on[data-elements=story] .s-deck-slide :nth-child(5){--n:4}
.s-deck-on[data-elements=story] .s-deck-slide :nth-child(n+6){--n:5}
.s-deck-on[data-elements=story] .s-deck-media>.s-deck-body>img,.s-deck-on[data-elements=story] .s-deck-media>.s-deck-body>picture>img{transform:scale(calc(1.12 - var(--q) * .12))}
.s-deck-on[data-elements=story][data-motion=mix] .s-deck-slide[data-m=dive]>.s-deck-body>img{transform:scale(calc(1.12 - var(--q) * .12 + var(--k) * .2))}
.s-deck-on[data-elements=story] .s-deck-copy{--e:clamp(0,(var(--q) - .55 - var(--n,0) * .045) / .22,1);opacity:var(--e);transform:scale(calc(.6 + .4 * var(--e)));transform-origin:0 50%}
.s-deck-on[data-elements=story] .s-deck-told .s-deck-h .s-deck-copy{opacity:1;transform:none}
/* blocks: a plate over a picture, a footnote, cards with a photo, a numbered plan, groups of figures, a gallery, a team */
.s-deck-plate{display:contents}
.s-deck-media .s-deck-plate>*{position:relative;z-index:1}
.s-deck-sub{font-size:clamp(15px,1.35vw,20px);line-height:1.45;opacity:.76;max-width:64ch;margin:0;text-wrap:pretty}
.s-deck-note{display:flex;align-items:center;gap:.8em;font-size:clamp(11px,.9vw,13px);line-height:1.4;opacity:.62;margin:0}
.s-deck-note::before{content:"";flex:none;width:1.8em;height:1px;background:currentColor}
.s-deck-grid img{display:block;width:100%;aspect-ratio:4/3;max-height:40svh;object-fit:cover;border-radius:calc(var(--s-radius,18px) * .7);margin:0 0 14px}
.s-deck-item-kicker{font-size:clamp(11px,.85vw,13px)!important;letter-spacing:.14em;text-transform:uppercase;opacity:.6!important;margin:0 0 6px!important}
.s-deck-numbered{counter-reset:s-deck-n}
.s-deck-numbered>*{counter-increment:s-deck-n}
.s-deck-numbered h3::before{content:counter(s-deck-n,decimal-leading-zero);font-family:var(--s-font-accent,Georgia,serif);font-style:italic;font-weight:400;opacity:.6;margin-right:.6em}
.s-deck-groups{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}
.s-deck-rows{display:grid;gap:6px;margin:12px 0 0}
.s-deck-rows>div{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:.55em .85em;border-radius:8px;background:color-mix(in srgb,currentColor 7%,transparent)}
.s-deck-rows span{font-size:clamp(11px,.85vw,13px);letter-spacing:.1em;text-transform:uppercase;opacity:.7}
.s-deck-rows b{font-size:clamp(15px,1.3vw,19px);font-weight:600;white-space:nowrap}
.s-deck-gallery{grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));height:min(54svh,500px);gap:clamp(8px,1vw,14px)}
.s-deck-gallery>*{min-height:0}
.s-deck-gallery>:first-child{grid-column:span 2;grid-row:span 2}
.s-deck-gallery img,.s-deck-gallery .s-media{height:100%;max-height:none;aspect-ratio:auto;margin:0}
.s-deck-team{text-align:center}
.s-deck-team img{width:min(62%,170px);aspect-ratio:1;border-radius:50%;margin:0 auto 16px}
@media screen and (max-width:760px){.s-deck-gallery{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:22svh;height:auto}.s-deck-gallery>:first-child{grid-row:auto}.s-deck-team{grid-template-columns:repeat(2,minmax(0,1fr))}}
.s-deck-gallery:has(>:nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:minmax(0,1fr)}
.s-deck-gallery:has(>:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
.s-deck-gallery:has(>:nth-child(4):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck-gallery:has(>:nth-child(6):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
.s-deck-gallery:has(>:nth-child(7)){grid-template-rows:none;grid-auto-rows:minmax(0,1fr)}
.s-deck-gallery:has(>:nth-child(2):last-child)>:first-child,.s-deck-gallery:has(>:nth-child(4):last-child)>:first-child,.s-deck-gallery:has(>:nth-child(6):last-child)>:first-child,.s-deck-gallery:has(>:nth-child(7))>:first-child{grid-column:auto;grid-row:auto}
.s-deck-gallery.s-deck-strip{grid-template-columns:none;grid-template-rows:minmax(0,1fr);grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.s-deck-gallery.s-deck-strip>:first-child{grid-column:auto;grid-row:auto}
.s-deck-quote .s-deck-h{font-size:clamp(30px,5vw,76px);max-width:22ch}
.s-deck-quote .s-deck-cap{text-shadow:none;opacity:.7}
.s-deck-icon{display:grid;place-items:center;width:clamp(34px,3vw,44px);aspect-ratio:1;border-radius:50%;background:var(--s-ink,#111);color:var(--s-bg,#fff);margin:0 0 14px}
.s-deck-icon svg{width:52%;height:52%}
.s-deck-line{display:flex;flex-direction:column;gap:10px}
.s-deck-line svg{width:100%;height:min(40svh,360px);overflow:visible;border-bottom:1px solid color-mix(in srgb,currentColor 22%,transparent)}
.s-deck-line polyline{fill:none;stroke:currentColor;stroke-width:2.5;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round}
.s-deck-line polyline:nth-child(2){opacity:.45}
.s-deck-line polyline:nth-child(n+3){opacity:.25}
.s-deck-legend,.s-deck-axis{display:flex;gap:1.4em;margin:0;font-size:clamp(12px,1vw,15px)}
.s-deck-axis{justify-content:space-between;gap:4px;opacity:.7}
.s-deck-legend span::before{content:"";display:inline-block;width:1.4em;height:2.5px;margin-right:.5em;vertical-align:middle;background:currentColor}
.s-deck-legend span:nth-child(2)::before{opacity:.45}
.s-deck-legend span:nth-child(n+3)::before{opacity:.25}
@media screen and (max-width:760px){.s-deck-gallery:has(>*){grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-flow:row}.s-deck-gallery>:first-child{grid-column:auto}.s-deck-axis span:nth-child(even){display:none}}
.s-deck-steps{grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:0}
.s-deck-steps>*{position:relative;padding:clamp(18px,2vw,28px) clamp(12px,1.6vw,24px) 0 0;border-top:1px solid currentColor}
.s-deck-steps>*::before{content:"";position:absolute;left:0;top:-5px;width:9px;height:9px;border-radius:50%;background:currentColor}
.s-deck-logos{display:flex;flex-wrap:wrap;align-items:center;gap:clamp(20px,3.4vw,56px) clamp(28px,4.4vw,72px)}
.s-deck-logos img{width:auto;height:clamp(26px,3.2vw,46px);max-width:180px;aspect-ratio:auto;object-fit:contain;border-radius:0;margin:0}
.s-deck-gallery>*{position:relative}
.s-deck-gallery h3{position:absolute;left:14px;top:12px;right:14px;margin:0;font-size:clamp(12px,.95vw,14px);font-weight:600;color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.6)}
.s-deck-lead{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(18px,5vw,84px);align-items:end}
.s-deck-aside{font-size:clamp(13px,1.05vw,16px);line-height:1.55;max-width:54ch;margin:0;text-wrap:pretty}
@media screen and (max-width:760px){.s-deck-groups{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.s-deck-groups .s-deck-rows>div{flex-direction:column;gap:0;padding:.4em .6em}.s-deck-grid:has(>*>img):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-before){grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:74%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.s-deck-grid:has(>*>img):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-before)>*{scroll-snap-align:start}.s-deck-team img{width:70%}}
.s-deck-side{width:100%;max-height:30svh;object-fit:cover;border-radius:var(--s-radius,18px)}
.s-deck .s-mark{background:none;color:inherit}
.s-deck-total tbody tr:last-child>*{font-weight:700}
.s-deck-sign{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.s-deck-sign p{white-space:pre-line;font-size:clamp(12px,1vw,15px)}
.s-deck-sign>*::after{content:"";display:block;max-width:220px;height:clamp(36px,5svh,56px);border-bottom:1px solid currentColor}
.s-deck-gallery.s-deck-fit img{object-fit:contain}
.s-deck .s-deck-gallery.s-deck-tall:not(.s-deck-strip){grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:minmax(0,1fr);height:min(62svh,620px)}
.s-deck .s-deck-gallery.s-deck-tall:has(>:nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck .s-deck-gallery.s-deck-tall:has(>:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
.s-deck .s-deck-gallery.s-deck-tall:has(>:nth-child(5):last-child){grid-template-columns:repeat(5,minmax(0,1fr))}
.s-deck .s-deck-gallery.s-deck-tall:not(.s-deck-strip)>:first-child{grid-column:auto;grid-row:auto}
.s-deck .s-deck-gallery.s-deck-tall img{object-position:50% 12%}
@media screen and (max-width:760px){.s-deck .s-deck-gallery.s-deck-tall:not(.s-deck-strip){grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:30svh;height:auto}}
/* a picture cut by its frame keeps its upper part — where faces are; a picture's own focus (the editor's) overrides it */
.s-deck img{object-position:50% 22%}
/* a picture shown whole (a product on a plain ground, a drawing) stands in a tile of its own ground with room around it — never a bare light rectangle on a dark slide, and no look cuts, turns or tints it */
.s-deck img.s-deck-whole{object-fit:contain!important;box-sizing:border-box;padding:clamp(8px,1.4vw,20px)!important;background:var(--s-tile,#fff)!important;border-radius:max(10px,min(var(--s-radius,12px),16px))!important;clip-path:none!important;filter:none!important;rotate:none!important;outline:0!important;border:0!important;box-shadow:none!important}
.s-deck img.s-deck-whole.s-deck-bare{padding:0!important;background:none!important;border-radius:min(var(--s-radius,6px),6px)!important}
/* its tile takes the picture's own shape, not the look's (an oval, a circle, a tall frame would leave the thing small in an empty tile) */
/* (only the SHAPE is taken from the look — where a look gives the picture a half of the slide, it keeps that half) */
.s-deck .s-deck-cols img.s-deck-whole{aspect-ratio:auto!important}
/* beside the text it takes its whole column — a look's narrow frame (an arch, an oval, a capsule) is for photographs; the three looks that give the picture a fixed half keep it */
.s-deck:not([data-look=panel]):not([data-look=frame]):not([data-look=villa]) .s-deck-cols img.s-deck-whole{justify-self:stretch;width:100%!important;height:auto!important;max-height:62svh!important}
.s-deck .s-deck-grid img.s-deck-whole{width:100%!important;height:auto!important;aspect-ratio:4/3!important;max-height:40svh;margin-inline:0!important}
/* alone on its slide it is a large tile INSIDE the slide — the template's ground, mark and margins stay, and no shade is laid over it */
.s-deck .s-deck-media:has(>.s-deck-body>img.s-deck-whole)>.s-deck-body::after{content:none!important}
/* (every size is forced: a look that moves the full-screen picture under its band, and the motion that zooms it, must not touch a picture that has to be read whole) */
.s-deck .s-deck-media>.s-deck-body>img.s-deck-whole{inset:50% auto auto 50%!important;translate:-50% -50%;transform:none!important;width:auto!important;height:auto!important;max-width:calc(100% - 2 * clamp(20px,5vw,80px))!important;max-height:calc(100% - 2 * clamp(64px,10svh,104px))!important;padding:clamp(12px,2vw,28px)!important}
/* a whole picture with a caption: the words are the slide's own ink under the picture, never white type lying on it */
.s-deck .s-deck-media:has(>.s-deck-body>img.s-deck-whole)>.s-deck-body{color:var(--s-ink,#111);justify-content:flex-end;align-items:center}
.s-deck .s-deck-media:has(>.s-deck-body>img.s-deck-whole)>.s-deck-body::after{content:none}
.s-deck .s-deck-media:has(>.s-deck-body>img.s-deck-whole) .s-deck-plate{align-items:center;text-align:center;padding-bottom:clamp(8px,2svh,22px)}
.s-deck .s-deck-media:has(>.s-deck-body>img.s-deck-whole) .s-deck-cap{text-shadow:none;max-width:70ch}
.s-deck .s-deck-media:has(.s-deck-plate>*)>.s-deck-body>img.s-deck-whole{inset:46% auto auto 50%!important;max-height:calc(100% - 2 * clamp(64px,10svh,104px) - clamp(40px,9svh,84px))!important}
/* small things any slide may carry: labels in its corners, the brand as one huge line, a list, an object over the seam, swatches, marks on a picture */
.s-deck-corners{position:absolute;inset:clamp(18px,2.4vw,32px) var(--s-deck-x,clamp(24px,6vw,96px));z-index:2;pointer-events:none;font-size:clamp(11px,.9vw,13px);letter-spacing:.06em}
.s-deck-corners>*{position:absolute;margin:0}
.s-deck-corners>:nth-child(1){left:0;top:0}
.s-deck-corners>:nth-child(2){right:0;top:0}
.s-deck-corners>:nth-child(3){left:0;bottom:0}
.s-deck-corners>:nth-child(4){right:0;bottom:0}
.s-deck-brand{font-family:var(--s-font-heading,inherit);font-size:clamp(40px,9vw,150px);line-height:.9;margin:0;white-space:nowrap}
.s-deck-list{margin:0}
.s-deck-object{position:absolute;z-index:2;right:var(--s-deck-x,clamp(24px,6vw,96px));bottom:12%;width:min(32%,420px);height:auto;object-fit:contain}
.s-deck-media>.s-deck-body>.s-deck-corners,.s-deck-media>.s-deck-body>.s-deck-object{position:absolute}
.s-deck-swatches{display:flex;gap:10px;margin:0;padding:0;list-style:none}
.s-deck-swatches li{width:22px;height:22px;border-radius:50%;background:var(--c,#888);box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.s-deck-swatches li[aria-current]{outline:1.5px solid currentColor;outline-offset:3px}
.s-deck-choice{font-size:clamp(17px,1.6vw,24px);margin:0}
.s-deck-meta{font-size:clamp(12px,1vw,15px);margin:0;opacity:.8}
.s-deck-spots{position:relative;align-self:center;max-width:100%}
.s-deck-spots img{display:block;max-width:100%;max-height:60svh;object-fit:contain}
.s-deck-spot{position:absolute;left:var(--x);top:var(--y);width:14px;height:14px;margin:-7px;border-radius:50%;background:#fff;box-shadow:0 0 0 7px rgba(255,255,255,.4),0 0 0 8px rgba(0,0,0,.22)}
.s-deck-spot b{position:absolute;left:24px;top:-10px;display:block;white-space:nowrap;padding:9px 13px;background:#fff;color:#111;font-size:13px;font-weight:600;line-height:1.3;box-shadow:0 8px 24px rgba(0,0,0,.18)}
.s-deck-spot small{display:block;font-weight:400;opacity:.65}
/* the looks below share one frame: the body IS the slide's box, so what a look places against it holds while the deck moves */
/* a table from a spreadsheet (owner, 2026-10-09: nothing lost, and made handsome): a column of figures stands to the right with even digits, a long table is set smaller instead of being cut, the row heads are a touch heavier */
.s-deck-table .s-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.s-deck-table .s-num+:not(.s-num){padding-left:1.6em}
.s-deck-table tbody th{font-weight:600}
.s-deck-table[data-dense="1"]{font-size:clamp(13px,1.2vw,18px)}
.s-deck-table[data-dense="1"] th,.s-deck-table[data-dense="1"] td{padding:.45em .4em}
.s-deck-table[data-dense="2"]{font-size:clamp(11px,.98vw,15px)}
.s-deck-table[data-dense="2"] th,.s-deck-table[data-dense="2"] td{padding:.3em .4em}
.s-deck-table[data-dense="2"] tbody tr:nth-child(even){background:color-mix(in srgb,currentColor 4%,transparent)}
@media screen and (max-width:760px){
.s-deck-table{font-size:13px}
.s-deck-table th,.s-deck-table td{padding:.5em .3em;overflow-wrap:break-word}
.s-deck-table .s-num{overflow-wrap:normal}
.s-deck-table[data-dense]{font-size:11px}
.s-deck-table thead th{font-size:11px;letter-spacing:.06em}
.s-deck-axes span{font-size:11px;letter-spacing:.06em;max-width:44%;white-space:normal}
.s-deck-spot b{font-size:12px;padding:6px 9px;white-space:normal;width:max-content;max-width:38vw}
.s-deck-spot small{font-size:11px}
}
/* a mark in the right half of its picture opens its label to the left, so two labels do not meet and none leaves the slide */
.s-deck-spot[data-side=left] b{left:auto;right:24px}
.s-deck-matrix .s-deck-spot[data-side=left] b{left:auto;right:20px;text-align:right}
.s-deck-matrix .s-deck-spot[data-side=left][aria-current] b{left:auto;right:26px}
/* the kinds added 2026-10-09 — shares (a ring and its legend), market (three circles), compare, pricing, timeline, funnel, before and after, case, questions, who answers for what, a 2x2 field, a video: their base look; a template's own rules for them follow in its block */
.s-deck-points{list-style:none;margin:.7em 0 0;padding:0;display:grid;gap:.45em;font-size:clamp(13px,1.05vw,16px);line-height:1.4;text-align:left}
.s-deck-points li{position:relative;padding-left:1.3em;opacity:.85}
.s-deck-points li::before{content:"";position:absolute;left:0;top:.5em;width:.45em;height:.45em;border-radius:50%;background:currentColor;opacity:.5}
.s-deck-compare,.s-deck-pricing{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));align-items:stretch}
.s-deck-compare>*,.s-deck-pricing>*{padding:clamp(16px,1.8vw,28px);border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:var(--s-radius,14px)}
.s-deck-compare>[aria-current],.s-deck-pricing>[aria-current]{border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor}
.s-deck-pricing .s-deck-stat{font-size:clamp(30px,3.6vw,56px);margin:.15em 0 .1em}
.s-deck-timeline{grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:0}
.s-deck-timeline>*{position:relative;padding:clamp(18px,2vw,28px) clamp(12px,1.6vw,24px) 0 0;border-top:2px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck-timeline>*::before{content:"";position:absolute;left:0;top:-7px;box-sizing:border-box;width:12px;height:12px;border-radius:50%;background:var(--s-bg,#fff);border:2px solid currentColor}
.s-deck-timeline>[aria-current]::before{background:currentColor}
.s-deck-timeline .s-deck-item-kicker{opacity:1!important;font-weight:600}
.s-deck-funnel{grid-template-columns:minmax(0,1fr);gap:8px;justify-items:center}
.s-deck-funnel>*{box-sizing:border-box;width:calc(100% - var(--n,0) * (56% / max(1,var(--of,4) - 1)));display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:.2em .8em;padding:clamp(9px,1.4svh,18px) clamp(14px,2vw,28px);border-radius:var(--s-radius,12px);background:color-mix(in srgb,currentColor calc(8% + var(--n,0) * 5%),transparent);text-align:center}
.s-deck-funnel .s-deck-stat{font-size:clamp(22px,2.4vw,38px);margin:0}
.s-deck-funnel h3{margin:0}
.s-deck-before{grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck-before>*{position:relative}
.s-deck-grid.s-deck-before img{aspect-ratio:4/3;max-height:58svh;margin:0}
.s-deck-before h3{position:absolute;left:12px;top:12px;margin:0;padding:.4em .9em;border-radius:99px;background:#fff;color:#111;font:600 12px/1.2 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase}
.s-deck-before p{margin-top:10px}
.s-deck-case{grid-template-columns:repeat(3,minmax(0,1fr))}
.s-deck-case>*{padding-top:clamp(12px,1.4vw,20px);border-top:1px solid currentColor}
.s-deck-case .s-deck-stat{font-size:clamp(28px,3.4vw,54px)}
.s-deck-faq{grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(12px,1.8vw,26px) clamp(24px,4vw,64px)}
.s-deck-faq>*{padding-bottom:clamp(10px,1.2vw,18px);border-bottom:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.s-deck-ring,.s-deck-rings{width:min(40svh,340px);height:auto;flex:none;justify-self:center}
.s-deck-ring{transform:rotate(-90deg)}
.s-deck-ring circle{stroke:currentColor;opacity:calc(1 - var(--n,0) * .17)}
.s-deck-ring circle:first-child{stroke:var(--s-accent,currentColor);opacity:1}
.s-deck-rings circle{fill:color-mix(in srgb,currentColor calc(7% + var(--n,0) * 9%),transparent);stroke:currentColor;stroke-width:.5;vector-effect:non-scaling-stroke}
.s-deck-rings circle:last-child{fill:var(--s-accent,currentColor)}
.s-deck-slide>.s-deck-body:has(>.s-deck-ring),.s-deck-slide>.s-deck-body:has(>.s-deck-rings){display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:clamp(24px,5vw,80px);align-items:center;align-content:center}
.s-deck-slide>.s-deck-body:has(>.s-deck-ring)>:not(.s-deck-ring):not(.s-deck-grid),.s-deck-slide>.s-deck-body:has(>.s-deck-rings)>:not(.s-deck-rings):not(.s-deck-grid){grid-column:1/-1}
.s-deck-slide>.s-deck-body:has(>.s-deck-ring)>.s-deck-kicker,.s-deck-slide>.s-deck-body:has(>.s-deck-rings)>.s-deck-kicker{justify-self:start}
.s-deck-grid.s-deck-shares,.s-deck-grid.s-deck-market{grid-template-columns:minmax(0,1fr);gap:0}
.s-deck-shares>*,.s-deck-market>*{display:flex;flex-wrap:wrap;align-items:baseline;gap:.1em .9em;padding:clamp(8px,1.2svh,14px) 0;border-bottom:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.s-deck-shares .s-deck-stat,.s-deck-market .s-deck-stat{font-size:clamp(22px,2.6vw,40px);margin:0;min-width:3.4em}
.s-deck-shares h3,.s-deck-market h3{margin:0}
.s-deck-shares p,.s-deck-market p{flex-basis:100%}
.s-deck-lead-node{position:relative;align-self:center;text-align:center;padding:clamp(10px,1.4vw,18px) clamp(20px,3vw,44px);border:1px solid currentColor;border-radius:var(--s-radius,12px);margin-bottom:clamp(20px,3.4svh,36px)}
.s-deck-lead-node h3{margin:0;font-size:clamp(17px,1.5vw,22px)}
.s-deck-lead-node::after{content:"";position:absolute;left:50%;top:100%;width:1px;height:clamp(20px,3.4svh,36px);background:currentColor}
.s-deck-org{grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:clamp(10px,1.4vw,20px);padding-top:clamp(14px,2svh,24px);border-top:1px solid currentColor}
.s-deck-org>*{text-align:center;padding:clamp(12px,1.4vw,20px);border:1px solid color-mix(in srgb,currentColor 20%,transparent);border-radius:var(--s-radius,12px)}
.s-deck-matrix{position:relative;align-self:center;width:min(100%,96svh);height:min(54svh,480px);border:1px solid color-mix(in srgb,currentColor 24%,transparent);border-radius:var(--s-radius,12px);background:linear-gradient(color-mix(in srgb,currentColor 24%,transparent),color-mix(in srgb,currentColor 24%,transparent)) 50% 0/1px 100% no-repeat,linear-gradient(color-mix(in srgb,currentColor 24%,transparent),color-mix(in srgb,currentColor 24%,transparent)) 0 50%/100% 1px no-repeat}
.s-deck-axes span{position:absolute;font-size:clamp(10px,.85vw,12px);letter-spacing:.12em;text-transform:uppercase;opacity:.65;white-space:nowrap}
.s-deck-axes span:nth-child(1){left:10px;top:50%;margin-top:6px}
.s-deck-axes span:nth-child(2){right:10px;top:50%;margin-top:6px}
.s-deck-axes span:nth-child(3){left:50%;bottom:8px;margin-left:8px}
.s-deck-axes span:nth-child(4){left:50%;top:8px;margin-left:8px}
.s-deck-matrix .s-deck-spot{background:currentColor;box-shadow:0 0 0 6px color-mix(in srgb,currentColor 18%,transparent)}
.s-deck-matrix .s-deck-spot b{left:20px;top:-9px;padding:0;background:none;color:inherit;box-shadow:none;font-size:clamp(12px,1vw,15px)}
.s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent,currentColor);width:20px;height:20px;margin:-10px}
.s-deck-matrix .s-deck-spot[aria-current] b{font-weight:700;left:26px;top:-6px}
.s-deck-video video{display:block;width:100%;max-height:62svh;border-radius:var(--s-radius,14px);background:#000}
@media screen and (max-width:760px){
.s-deck-compare,.s-deck-pricing,.s-deck-case,.s-deck-faq,.s-deck-before{grid-template-columns:minmax(0,1fr)}
.s-deck .s-deck-gallery:has(>:nth-child(3):last-child):not(.s-deck-strip){grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck-steps{row-gap:18px}
.s-deck-pricing>*{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;align-items:baseline}
.s-deck-pricing .s-deck-stat{font-size:24px;margin:0;grid-row:1;grid-column:2;justify-self:end}
.s-deck-pricing h3{margin:0;grid-row:1;grid-column:1}
.s-deck-pricing>*>p{grid-column:1/-1}
.s-deck-pricing .s-deck-points{grid-column:1/-1;font-size:12px;gap:.2em;margin-top:.3em}
.s-deck-product .s-deck-cols>img{width:auto;max-width:100%;max-height:34svh;object-fit:contain;justify-self:center}
.s-deck-team .s-deck-item-kicker{letter-spacing:.04em!important;overflow-wrap:anywhere}
.s-deck-compare>*,.s-deck-pricing>*{padding:12px 14px}
.s-deck-timeline{grid-template-columns:minmax(0,1fr)}
.s-deck-timeline>*{padding:0 0 14px 20px;border-top:0;border-left:2px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck-timeline>*::before{left:-7px;top:2px}
.s-deck-slide>.s-deck-body:has(>.s-deck-ring),.s-deck-slide>.s-deck-body:has(>.s-deck-rings){grid-template-columns:minmax(0,1fr)}
.s-deck-ring,.s-deck-rings{width:min(26svh,200px)}
.s-deck-org{grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck-matrix{height:44svh}
.s-deck-grid.s-deck-before img{max-height:24svh}
}
.s-deck:is([data-look=glass],[data-look=deco],[data-look=book],[data-look=villa],[data-look=ember],[data-look=swiss],[data-look=nordic],[data-look=gloss]){--s-deck-x:clamp(24px,6vw,96px)}
.s-deck:is([data-look=glass],[data-look=deco],[data-look=book],[data-look=villa],[data-look=ember],[data-look=swiss],[data-look=nordic],[data-look=gloss]) .s-deck-slide{padding:0}
.s-deck:is([data-look=glass],[data-look=deco],[data-look=book],[data-look=villa],[data-look=ember],[data-look=swiss],[data-look=nordic],[data-look=gloss]) .s-deck-slide>.s-deck-body{position:relative;max-width:none;align-self:stretch;box-sizing:border-box;justify-content:center;padding:clamp(56px,6vw,88px) var(--s-deck-x)}
.s-deck:is([data-look=glass],[data-look=deco],[data-look=book],[data-look=villa],[data-look=ember],[data-look=swiss],[data-look=nordic],[data-look=gloss]) .s-deck-media>.s-deck-body{padding:var(--s-deck-x)}
.s-deck:is([data-look=glass],[data-look=deco],[data-look=book],[data-look=villa],[data-look=ember],[data-look=swiss],[data-look=nordic],[data-look=gloss]) .s-deck-plate:empty{display:none}
/* look "panel": a soft light ground edge to edge, white cards on it; black is only type */
.s-deck[data-look=panel] .s-deck-slide{padding:0}
.s-deck[data-look=panel] .s-deck-slide>.s-deck-body{position:relative;max-width:none;align-self:stretch;box-sizing:border-box;justify-content:center;padding:clamp(24px,6vw,96px);overflow:hidden}
.s-deck[data-look=panel] .s-deck-h{font-weight:400;letter-spacing:-.022em}
.s-deck[data-look=panel] .s-deck-kicker{font-family:var(--s-font-accent,Georgia,serif);font-style:italic;font-size:clamp(15px,1.4vw,21px);letter-spacing:0;text-transform:none;opacity:.75}
.s-deck[data-look=panel] .s-deck-grid:where(:not(.s-deck-flat))>*{padding:clamp(14px,1.7vw,26px);border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-gallery>*,.s-deck[data-look=panel] .s-deck-team>*,.s-deck[data-look=panel] .s-deck-logos>*{padding:0;background:none}
.s-deck[data-look=panel] .s-deck-steps>*{border-radius:0;background:none;padding:clamp(18px,2vw,28px) clamp(12px,1.6vw,24px) 0 0}
.s-deck[data-look=panel] .s-deck-numbered>*{border-radius:0;background:none;padding:clamp(12px,1.4vw,20px) 0 0;border-top:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.s-deck[data-look=panel] .s-deck-stat{font-weight:400;font-size:clamp(34px,4.4vw,72px)}
.s-deck[data-look=panel] .s-deck-table{border-collapse:separate;border-spacing:0;border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff);overflow:hidden;font-size:clamp(14px,1.25vw,18px)}
.s-deck[data-look=panel] .s-deck-table th,.s-deck[data-look=panel] .s-deck-table td{padding:.8em 1em}
.s-deck[data-look=panel] .s-deck-table tbody tr:last-child>*{border-bottom:0}
.s-deck[data-look=panel] .s-deck-table tbody th{font-weight:600}
.s-deck[data-look=panel] .s-deck-table thead th{background:var(--s-ink,#171614);color:var(--s-card,#fff);opacity:1;font-size:1em;letter-spacing:0;text-transform:none;font-weight:600}
.s-deck[data-look=panel] .s-deck-media>.s-deck-body{min-height:0;height:auto;padding:clamp(16px,3.2vw,52px);color:var(--s-ink,#171614);justify-content:center;align-items:flex-start;background:none}
.s-deck[data-look=panel] .s-deck-media>.s-deck-body::after{content:none}
.s-deck[data-look=panel] .s-deck-plate{display:flex;flex-direction:column;gap:clamp(10px,1.2vw,16px);box-sizing:border-box;max-width:min(100%,440px);padding:clamp(18px,2.6vw,40px);border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-plate:empty{display:none}
.s-deck[data-look=panel] .s-deck-plate .s-deck-h{font-size:clamp(28px,3.6vw,54px)}
.s-deck[data-look=panel] .s-deck-cap{text-shadow:none;font-size:clamp(14px,1.15vw,17px)}
.s-deck[data-look=panel] .s-deck-cols img,.s-deck[data-look=panel] .s-deck-cols video{max-height:62svh}
/* look "panel" — its own composition: a picture stands tall in a rounded frame that takes half of the slide; the plan
   is two columns with a rule between; a chart sits in a white card */
.s-deck[data-look=panel] .s-deck-slide:has(.s-deck-cols)>.s-deck-body{padding:clamp(12px,1.6vw,24px)}
.s-deck[data-look=panel] .s-deck-cols{flex:1;display:flex;position:relative}
.s-deck[data-look=panel] .s-deck-cols>.s-deck-col{justify-content:center;box-sizing:border-box;width:50%;padding:clamp(16px,4.6vw,72px)}
.s-deck[data-look=panel] .s-deck-cols>img,.s-deck[data-look=panel] .s-deck-cols>video,.s-deck[data-look=panel] .s-deck-cols>.s-media{position:absolute;top:0;right:0;width:50%;height:100%;max-height:none;object-fit:cover;border-radius:var(--s-radius,22px)}
.s-deck[data-look=panel] .s-deck-cols>:first-child:not(.s-deck-col){right:auto;left:0}
.s-deck[data-look=panel] .s-deck-cols>:first-child:not(.s-deck-col)~.s-deck-col{margin-left:50%}
.s-deck[data-look=panel] .s-deck-line svg{height:min(32svh,280px)}
.s-deck[data-look=panel] .s-deck-numbered{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:0}
.s-deck[data-look=panel] .s-deck-numbered>:nth-child(odd){padding-right:clamp(16px,3vw,48px);border-right:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.s-deck[data-look=panel] .s-deck-numbered>:nth-child(even){padding-left:clamp(16px,3vw,48px)}
.s-deck[data-look=panel] .s-deck-numbered>*{padding-bottom:clamp(12px,1.6vw,24px)}
.s-deck[data-look=panel] .s-deck-numbered>:nth-child(-n+2){border-top:0}
.s-deck[data-look=panel] .s-deck-line{padding:clamp(14px,2vw,28px);border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-quote>.s-deck-body{align-items:center;text-align:center}
.s-deck[data-look=panel] .s-deck-quote .s-deck-cap{font-family:var(--s-font-accent,Georgia,serif);font-style:italic;font-size:clamp(16px,1.5vw,22px);opacity:.75}
.s-deck[data-look=panel] .s-deck-lead .s-deck-aside{padding:clamp(14px,1.7vw,26px);border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
@media screen and (max-width:760px){.s-deck[data-look=panel] .s-deck-cols{flex-direction:column}.s-deck[data-look=panel] .s-deck-cols>.s-deck-col{width:auto;margin-left:0!important;padding-bottom:calc(40svh + 16px)}.s-deck[data-look=panel] .s-deck-cols>img,.s-deck[data-look=panel] .s-deck-cols>video{top:auto;bottom:0;left:0;width:100%;height:40svh}.s-deck[data-look=panel] .s-deck-numbered{grid-template-columns:1fr}.s-deck[data-look=panel] .s-deck-numbered>*{padding-inline:0!important;border-right:0!important;border-top:1px solid color-mix(in srgb,currentColor 16%,transparent)!important}}
/* look "panel" — the kinds of 2026-10-09 in its manner: no outlines, white cards on the ground; the chosen card and the
   last step of a funnel are the ink card (as the head of its table); a ring's legend and a list of markets lie in one white
   card; a timeline is white cards hung under one rail; questions are white cards */
.s-deck[data-look=panel] .s-deck-compare>*,.s-deck[data-look=panel] .s-deck-pricing>*{border:0}
.s-deck[data-look=panel] .s-deck-compare>[aria-current],.s-deck[data-look=panel] .s-deck-pricing>[aria-current],.s-deck[data-look=panel] .s-deck-funnel>:last-child,.s-deck[data-look=panel] .s-deck-timeline>[aria-current],.s-deck[data-look=panel] .s-deck-lead-node{background:var(--s-ink,#171614);color:var(--s-card,#fff);box-shadow:none}
.s-deck[data-look=panel] .s-deck-pricing .s-deck-stat{font-size:clamp(30px,3.6vw,56px)}
.s-deck[data-look=panel] .s-deck-case>*{border-top:0}
.s-deck[data-look=panel] .s-deck-case .s-deck-stat{font-size:clamp(28px,3.4vw,54px)}
.s-deck[data-look=panel] .s-deck-grid.s-deck-shares,.s-deck[data-look=panel] .s-deck-grid.s-deck-market{padding:clamp(6px,1vw,14px) clamp(16px,2.2vw,34px);border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-shares>:last-child,.s-deck[data-look=panel] .s-deck-market>:last-child{border-bottom:0}
.s-deck[data-look=panel] .s-deck-shares .s-deck-stat,.s-deck[data-look=panel] .s-deck-market .s-deck-stat{font-size:clamp(22px,2.6vw,40px)}
.s-deck[data-look=panel] .s-deck-funnel>*{background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-funnel .s-deck-stat{font-size:clamp(24px,3vw,46px)}
.s-deck[data-look=panel] .s-deck-funnel>*{padding-block:clamp(10px,1.9svh,22px)}
.s-deck[data-look=panel] .s-deck-cols>img.s-deck-whole{object-position:50% 50%}
.s-deck[data-look=panel] .s-deck-lead .s-deck-aside{font-size:clamp(14px,1.15vw,17px)}
.s-deck[data-look=panel] .s-deck-timeline{gap:clamp(8px,1vw,14px);padding-top:26px;background:linear-gradient(color-mix(in srgb,currentColor 26%,transparent),color-mix(in srgb,currentColor 26%,transparent)) 0 6px/100% 2px no-repeat}
.s-deck[data-look=panel] .s-deck-timeline>*{padding:clamp(14px,1.7vw,26px);border-top:0;border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-timeline>*::before{left:clamp(14px,1.7vw,26px);top:-25px;background:var(--s-bg,#f4f1ec);border-color:var(--s-ink,#171614)}
.s-deck[data-look=panel] .s-deck-timeline>[aria-current]::before{background:var(--s-ink,#171614)}
.s-deck[data-look=panel] .s-deck-faq{gap:clamp(8px,1vw,14px)}
.s-deck[data-look=panel] .s-deck-faq>*,.s-deck[data-look=panel] .s-deck-org>*{padding:clamp(14px,1.7vw,26px);border:0;border-radius:calc(var(--s-radius,22px) * .75);background:var(--s-card,#fff)}
.s-deck[data-look=panel] .s-deck-lead-node{border-color:var(--s-ink,#171614)}
.s-deck[data-look=panel] .s-deck-lead-node::after{background:var(--s-ink,#171614)}
.s-deck[data-look=panel] .s-deck-matrix{border:0;background-color:var(--s-card,#fff)}
@media screen and (max-width:760px){.s-deck[data-look=panel] .s-deck-timeline{padding-top:0;background:none}.s-deck[data-look=panel] .s-deck-timeline>*{padding:12px 14px;border-left:0}.s-deck[data-look=panel] .s-deck-timeline>*::before{content:none}.s-deck[data-look=panel] .s-deck-slide:first-of-type .s-deck-cols>.s-deck-col{padding-top:64px}.s-deck[data-look=panel] .s-deck-steps{row-gap:22px}.s-deck[data-look=panel] .s-deck-faq>*,.s-deck[data-look=panel] .s-deck-org>*{padding:12px 14px}}
/* look "glow": a soft glow of two colours behind the slides, large calm headings, a part's opening slide dark */
.s-deck[data-look=glow] .s-deck-slide{background:radial-gradient(58% 72% at 0 100%,var(--s-glow,#f0b274) 0,transparent 66%),radial-gradient(46% 58% at 100% 0,var(--s-glow-2,#a9c4a4) 0,transparent 70%),var(--s-bg,#f1ece2)!important}
.s-deck[data-look=glow] .s-deck-slide:nth-of-type(even){background:radial-gradient(52% 64% at 100% 100%,var(--s-glow-2,#a9c4a4) 0,transparent 68%),var(--s-bg,#f1ece2)!important}
.s-deck[data-look=glow] .s-deck-slide:nth-of-type(3n){background:var(--s-bg,#f1ece2)!important}
.s-deck[data-look=glow] .s-deck-slide.s-deck-section{background:radial-gradient(56% 70% at 100% 0,var(--s-glow,#f0b274) 0,transparent 70%),radial-gradient(40% 50% at 0 100%,color-mix(in srgb,var(--s-glow-2,#a9c4a4) 55%,transparent) 0,transparent 72%),var(--s-ink,#1d2a23)!important;color:var(--s-bg,#f1ece2)}
.s-deck[data-look=glow] .s-deck-h{font-weight:500;letter-spacing:-.035em;line-height:1}
.s-deck[data-look=glow] .s-deck-p{font-size:clamp(16px,1.5vw,22px)}
.s-deck[data-look=glow] .s-deck-kicker{position:absolute!important;z-index:2;top:calc(clamp(24px,6vw,96px) * -.6);right:0;font-size:clamp(11px,.9vw,13px);letter-spacing:.1em;opacity:1}
.s-deck[data-look=glow] .s-deck-grid:where(:not(.s-deck-flat))>*{padding-top:clamp(12px,1.4vw,20px);border-top:1px solid currentColor}
.s-deck[data-look=glow] .s-deck-gallery>*,.s-deck[data-look=glow] .s-deck-team>*,.s-deck[data-look=glow] .s-deck-logos>*{padding-top:0;border-top:0}
.s-deck[data-look=glow] .s-deck-numbered h3::before{font-family:inherit;font-style:normal;font-weight:600;opacity:1;color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-stat{font-weight:500;letter-spacing:-.04em;color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-rows>div{border-radius:0;background:none;padding:.5em 0;border-bottom:1px solid color-mix(in srgb,currentColor 22%,transparent)}
.s-deck[data-look=glow] .s-deck-team img{border-radius:50%}
/* look "glow" — its own composition: the heading stands at the top and everything else at the foot of the slide; a
   lead paragraph is large and coloured beside a small column; the cover and a part's opening slide put the heading on
   the left and a ruled note on the right; the kicker is the running header in the corner */
.s-deck[data-look=glow] .s-deck-slide>.s-deck-body{position:relative;max-width:none;align-self:stretch}
/* what stands at the foot stands a little above it — set on the very edge it read as fallen (owner, 2026-10-09) */
.s-deck[data-look=glow] .s-deck-slide:not(.s-deck-media)>.s-deck-body{box-sizing:border-box;padding-bottom:clamp(32px,12svh,120px)}
.s-deck[data-look=glow] .s-deck-slide:not(.s-deck-media)>.s-deck-body>.s-deck-h{margin-bottom:auto}
.s-deck[data-look=glow] .s-deck-cols{margin-block:auto}
.s-deck[data-look=glow] .s-deck-lead>.s-deck-p{font-size:clamp(20px,2.3vw,36px);line-height:1.22;color:var(--s-accent-ink,#2f5a43);max-width:26ch}
.s-deck[data-look=glow] .s-deck-slide:first-of-type:not(.s-deck-media)>.s-deck-body,.s-deck[data-look=glow] .s-deck-section:not(.s-deck-media)>.s-deck-body{flex-direction:row;align-items:flex-end;gap:clamp(20px,5vw,80px)}
.s-deck[data-look=glow] .s-deck-section:not(.s-deck-media)>.s-deck-body{align-items:center}
.s-deck[data-look=glow] .s-deck-slide:first-of-type:not(.s-deck-media)>.s-deck-body>.s-deck-h,.s-deck[data-look=glow] .s-deck-section:not(.s-deck-media)>.s-deck-body>.s-deck-h{flex:1;margin:0;font-size:clamp(34px,5.4vw,84px)}
.s-deck[data-look=glow] .s-deck-slide:first-of-type:not(.s-deck-media)>.s-deck-body>.s-deck-p,.s-deck[data-look=glow] .s-deck-section:not(.s-deck-media)>.s-deck-body>.s-deck-p{flex:0 0 min(30%,300px);padding-top:14px;border-top:1px solid currentColor;font-size:clamp(13px,1.1vw,16px);line-height:1.45}
.s-deck[data-look=glow] .s-deck-quote .s-deck-h{font-size:clamp(28px,4.2vw,64px)}
@media screen and (max-width:760px){.s-deck[data-look=glow] .s-deck-slide:first-of-type:not(.s-deck-media)>.s-deck-body,.s-deck[data-look=glow] .s-deck-section:not(.s-deck-media)>.s-deck-body{flex-direction:column;align-items:stretch;justify-content:flex-end}.s-deck[data-look=glow] .s-deck-slide>.s-deck-body>.s-deck-p{flex:none!important}}
/* look "glow" — the kinds of 2026-10-09 in its manner: no boxes, a rule above every column; what is chosen is set in the
   accent green under a thicker rule; a funnel is green pills growing darker, the last one full; rings in the two greens;
   the plan stands in three columns; the one above in "who answers" is a green pill */
.s-deck[data-look=glow] .s-deck-numbered{grid-template-columns:repeat(3,minmax(0,1fr))}
.s-deck[data-look=glow] .s-deck-compare>*,.s-deck[data-look=glow] .s-deck-pricing>*{border-width:1px 0 0;border-color:currentColor;border-radius:0;padding:clamp(12px,1.4vw,20px) clamp(12px,2vw,32px) 0 0}
.s-deck[data-look=glow] .s-deck-compare>[aria-current],.s-deck[data-look=glow] .s-deck-pricing>[aria-current]{box-shadow:none;border-top:3px solid var(--s-accent-ink,#2f5a43);padding-top:calc(clamp(12px,1.4vw,20px) - 2px);color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-funnel>*{border-radius:99px;background:color-mix(in srgb,var(--s-accent-ink,#2f5a43) calc(10% + var(--n,0) * 9%),transparent)}
.s-deck[data-look=glow] .s-deck-funnel>:last-child{background:var(--s-accent-ink,#2f5a43);color:var(--s-bg,#f1ece2)}
.s-deck[data-look=glow] .s-deck-funnel>:last-child .s-deck-stat{color:inherit}
.s-deck[data-look=glow] .s-deck-ring circle,.s-deck[data-look=glow] .s-deck-ring circle:first-child{stroke:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-rings circle{stroke:none;fill:color-mix(in srgb,var(--s-glow-2,#a9c4a4) calc(34% + var(--n,0) * 28%),transparent)}
.s-deck[data-look=glow] .s-deck-rings circle:last-child{fill:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-timeline>*{border-top:1px solid currentColor}
.s-deck[data-look=glow] .s-deck-timeline>*::before{top:-5px;width:9px;height:9px;border:0;background:currentColor}
.s-deck[data-look=glow] .s-deck-timeline>[aria-current]::before{background:var(--s-accent-ink,#2f5a43);box-shadow:0 0 0 5px color-mix(in srgb,var(--s-accent-ink,#2f5a43) 24%,transparent)}
.s-deck[data-look=glow] .s-deck-timeline .s-deck-item-kicker,.s-deck[data-look=glow] .s-deck-timeline>[aria-current] h3{color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-matrix{border-radius:0}
.s-deck[data-look=glow] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-ink,#2f5a43);box-shadow:0 0 0 7px color-mix(in srgb,var(--s-accent-ink,#2f5a43) 22%,transparent)}
.s-deck[data-look=glow] .s-deck-matrix .s-deck-spot[aria-current] b{color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-lead-node{border:0;border-radius:99px;background:var(--s-accent-ink,#2f5a43);color:var(--s-bg,#f1ece2)}
.s-deck[data-look=glow] .s-deck-lead-node::after{background:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-org>*{border:0;border-radius:0;padding-bottom:0}
.s-deck[data-look=glow] .s-deck-faq>*{padding:clamp(12px,1.4vw,20px) 0 0;border-bottom:0;border-top:1px solid currentColor}
.s-deck[data-look=glow] .s-deck-slide:last-of-type:not(:first-of-type):not(.s-deck-media)>.s-deck-body>.s-deck-h{min-width:0;font-size:clamp(30px,4.4vw,68px)}
@media screen and (max-width:760px){.s-deck[data-look=glow] .s-deck-slide:not(.s-deck-media)>.s-deck-body{padding-top:34px}.s-deck[data-look=glow] .s-deck-slide:last-of-type:not(:first-of-type):not(.s-deck-media)>.s-deck-body>.s-deck-h{font-size:clamp(16px,6vw,26px)}.s-deck[data-look=glow] .s-deck-timeline>*{border-top:0}.s-deck[data-look=glow] .s-deck-timeline>*::before{left:-6px;top:3px}.s-deck[data-look=glow] .s-deck-numbered{grid-template-columns:minmax(0,1fr)}.s-deck[data-look=glow] .s-deck-steps{row-gap:22px}.s-deck[data-look=glow] .s-deck-compare>*,.s-deck[data-look=glow] .s-deck-pricing>*{padding-right:0}}
/* look "frame": bold capitals on a plain ground, every slide numbered in its corner and labelled at its foot, hairline tables */
.s-deck[data-look=frame]{counter-reset:s-deck-page}
.s-deck[data-look=frame] .s-deck-slide{counter-increment:s-deck-page}
.s-deck[data-look=frame] .s-deck-slide{padding:0}
.s-deck[data-look=frame] .s-deck-slide>.s-deck-body{position:relative;align-self:stretch;box-sizing:border-box;justify-content:center;padding:clamp(48px,5vw,72px) clamp(24px,6vw,96px) clamp(56px,6vw,88px)}
.s-deck[data-look=frame] .s-deck-slide::before{content:counter(s-deck-page,decimal-leading-zero);position:absolute;z-index:2;top:clamp(20px,2.6vw,34px);right:clamp(64px,6vw,96px);font-size:clamp(12px,1vw,14px);color:#fff;mix-blend-mode:difference}
.s-deck[data-look=frame] .s-deck-kicker{position:absolute!important;z-index:2;left:clamp(24px,6vw,96px);bottom:clamp(22px,3vw,40px);font-size:clamp(12px,1.05vw,15px);font-weight:700;letter-spacing:.02em;opacity:1}
.s-deck[data-look=frame] .s-deck-h{font-weight:700;text-transform:uppercase;letter-spacing:-.02em;line-height:1;font-size:clamp(28px,3.8vw,58px)}
.s-deck[data-look=frame] .s-deck-p{font-size:clamp(15px,1.3vw,19px);max-width:52ch}
.s-deck[data-look=frame] .s-deck-grid h3{font-size:clamp(14px,1.15vw,17px);font-weight:700;text-transform:uppercase;letter-spacing:.01em}
.s-deck[data-look=frame] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>*{padding-top:clamp(12px,1.4vw,20px);border-top:1px solid currentColor}
.s-deck[data-look=frame] .s-deck-numbered h3::before{font-family:inherit;font-style:normal;font-weight:700;opacity:1;color:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-stat{color:inherit}
.s-deck[data-look=frame] .s-deck-table{font-size:clamp(13px,1.15vw,17px);text-transform:uppercase}
.s-deck[data-look=frame] .s-deck-table th,.s-deck[data-look=frame] .s-deck-table td{padding:.7em .9em;border:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-table thead th{font-size:1em;font-weight:700;letter-spacing:0;opacity:1}
.s-deck[data-look=frame] .s-deck-rows>div{border-radius:0;background:none;padding:.5em 0;border-bottom:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-gallery{gap:2px}
.s-deck[data-look=frame] .s-deck-grid img,.s-deck[data-look=frame] .s-deck-cols img{border-radius:0}
.s-deck[data-look=frame] .s-deck-team img{border-radius:0;width:100%;aspect-ratio:5/4;margin:0 0 14px}
.s-deck[data-look=frame] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos) img{aspect-ratio:16/10}
.s-deck[data-look=frame] .s-deck-team{text-align:left}
.s-deck[data-look=frame] .s-deck-icon{border-radius:0}
.s-deck[data-look=frame] .s-deck-steps>*::before{background:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-note::before{background:var(--s-accent-ink,#f04e23);opacity:1}
/* look "frame" — its own composition: text in the left half and the picture filling the right half to the edge; a
   gallery is a strip of pictures across the foot of the slide, edge to edge; a table runs edge to edge */
.s-deck[data-look=frame]{--s-deck-x:clamp(24px,6vw,96px)}
.s-deck[data-look=frame] .s-deck-slide>.s-deck-body{max-width:none}
.s-deck[data-look=frame] .s-deck-cols{display:block}
.s-deck[data-look=frame] .s-deck-cols>.s-deck-col{max-width:calc(50% - var(--s-deck-x))}
.s-deck[data-look=frame] .s-deck-cols>img,.s-deck[data-look=frame] .s-deck-cols>video,.s-deck[data-look=frame] .s-deck-cols>.s-media{position:absolute;top:0;right:0;width:50%;height:100%;max-height:none;object-fit:cover}
.s-deck[data-look=frame] .s-deck-cols>:first-child:not(.s-deck-col){right:auto;left:0}
.s-deck[data-look=frame] .s-deck-cols>:first-child:not(.s-deck-col)~.s-deck-col{margin-left:calc(50% + var(--s-deck-x))}
.s-deck[data-look=frame] .s-deck-cols>:first-child:not(.s-deck-col)~.s-deck-col .s-deck-kicker{color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.6)}
.s-deck[data-look=frame] .s-deck-media>.s-deck-body{padding:0}
.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body{color:inherit;justify-content:center;padding:var(--s-deck-x)}
.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body::after{content:none}
.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body>img,.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body>picture>img{left:auto;right:0;width:50%}
.s-deck[data-look=frame] .s-deck-media .s-deck-plate>*{max-width:calc(50% - var(--s-deck-x) * 2)}
.s-deck[data-look=frame] .s-deck-media .s-deck-cap{text-shadow:none}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-gallery)>.s-deck-body{justify-content:flex-start;padding-top:clamp(56px,6vw,88px)}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-gallery) .s-deck-h{font-size:clamp(18px,1.9vw,28px);align-self:flex-start;padding:.35em .6em;border:1px solid currentColor;border-radius:8px}
.s-deck[data-look=frame] .s-deck-gallery{position:absolute;left:0;right:0;bottom:0;height:62%;display:flex;gap:0}
.s-deck[data-look=frame] .s-deck-gallery>*{flex:1 1 0;min-width:0}
.s-deck[data-look=frame] .s-deck-gallery>:first-child{flex-grow:2.7}
.s-deck[data-look=frame] .s-deck-gallery h3{text-transform:none;text-decoration:underline;text-underline-offset:3px}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-gallery) .s-deck-kicker{color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.6)}
.s-deck[data-look=frame] .s-deck-table{width:calc(100% + var(--s-deck-x) * 2);margin-inline:calc(var(--s-deck-x) * -1)}
.s-deck[data-look=frame] .s-deck-table th:first-child,.s-deck[data-look=frame] .s-deck-table td:first-child{padding-left:var(--s-deck-x);border-left:0}
.s-deck[data-look=frame] .s-deck-table th:last-child,.s-deck[data-look=frame] .s-deck-table td:last-child{border-right:0}
.s-deck[data-look=frame] .s-deck-quote .s-deck-h{font-size:clamp(18px,2vw,30px);font-weight:400;line-height:1.25;max-width:34ch;margin-inline:auto}
@media screen and (max-width:760px){.s-deck[data-look=frame] .s-deck-cols>.s-deck-col,.s-deck[data-look=frame] .s-deck-media .s-deck-plate>*{max-width:none;margin-left:0!important}.s-deck[data-look=frame] .s-deck-cols>img,.s-deck[data-look=frame] .s-deck-cols>video,.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body>img{top:auto;bottom:0;left:0;width:100%;height:42%}.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-cols)>.s-deck-body,.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body{justify-content:flex-start}.s-deck[data-look=frame] .s-deck-gallery{height:48%}}
/* look "frame" — the frame itself: the brand's mark in the upper left and one small line at the lower right of every
   slide; contents as a ruled list beside a picture; a picture across the top with its words in columns under it; a
   statement between two short rules */
.s-deck[data-look=frame] .s-deck-slide::after{content:"";position:absolute;z-index:2;top:clamp(16px,2.2vw,30px);left:clamp(24px,6vw,96px);width:clamp(84px,9vw,140px);height:clamp(24px,2.6vw,38px);background:var(--s-deck-logo,none) left center/contain no-repeat;pointer-events:none}
.s-deck[data-look=frame] .s-deck-slide:not(.s-deck-media)>.s-deck-body::after,.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body::after{content:var(--s-deck-foot,"");position:absolute;inset:auto clamp(24px,6vw,96px) clamp(22px,3vw,40px) auto;z-index:2;background:none;font-size:clamp(11px,.95vw,14px);text-transform:uppercase;color:#fff;mix-blend-mode:difference;pointer-events:none}
.s-deck[data-look=frame] .s-deck-side{position:absolute;top:0;right:0;width:50%;height:100%;max-height:none;border-radius:0}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-grid,.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-h{max-width:calc(50% - var(--s-deck-x))}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered{grid-template-columns:1fr;gap:0}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered>*{display:flex;align-items:baseline;gap:.7em;padding:.55em 0;border-top:0!important;border-bottom:1px dashed color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered>*::after{content:counter(s-deck-n,decimal-leading-zero);margin-left:auto;font-size:clamp(13px,1.05vw,16px)}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered h3{margin:0;font-weight:400}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered h3::before{content:"";display:inline-block;width:.5em;height:.5em;margin-right:.7em;transform:rotate(45deg);background:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-numbered p{display:none}
.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty))>.s-deck-body>img,.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty))>.s-deck-body>picture>img{left:0;right:0;width:100%;height:68%}
.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty))>.s-deck-body{justify-content:flex-end;padding-bottom:clamp(64px,7vw,100px)}
.s-deck[data-look=frame] .s-deck-picture .s-deck-plate{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1.5fr);gap:clamp(16px,3vw,48px);align-items:start;height:calc(32svh - clamp(64px,7vw,100px) - var(--s-deck-x));min-height:0}
.s-deck[data-look=frame] .s-deck-picture .s-deck-plate>*{max-width:none}
.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty)) .s-deck-kicker{display:none}
.s-deck[data-look=frame] .s-deck-picture .s-deck-plate .s-deck-h{font-size:clamp(15px,1.3vw,19px)}
.s-deck[data-look=frame] .s-deck-picture .s-deck-plate .s-deck-cap{font-size:clamp(12px,1vw,15px);line-height:1.45}
.s-deck[data-look=frame] .s-deck-quote .s-deck-h::before,.s-deck[data-look=frame] .s-deck-quote .s-deck-h::after{content:"";display:block;width:1px;height:clamp(40px,7svh,72px);margin:0 auto clamp(18px,3svh,32px);background:currentColor}
.s-deck[data-look=frame] .s-deck-quote .s-deck-h::after{margin:clamp(18px,3svh,32px) auto 0}
.s-deck[data-look=frame] .s-deck-col .s-deck-aside{display:grid;font-size:clamp(11px,.9vw,13px);font-weight:600;white-space:pre-line;margin-top:clamp(8px,1.6vw,24px)}
@media screen and (max-width:760px){.s-deck[data-look=frame] .s-deck-side{top:auto;bottom:0;left:0;width:100%;height:40%}.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-grid,.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-h{max-width:none}.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side)>.s-deck-body{justify-content:flex-start}.s-deck[data-look=frame] .s-deck-picture .s-deck-plate{grid-template-columns:1fr;height:auto}.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty))>.s-deck-body>img{height:46%}}
/* the small devices, each template its own: the stressed phrase, the brand's mark on the first and the last slide */
.s-deck[data-look=frame] .s-mark{color:var(--s-accent-ink,#f04e23);font-weight:700}
.s-deck[data-look=panel] .s-mark{font-family:var(--s-font-accent,Georgia,serif);font-style:italic;font-weight:400;letter-spacing:0}
.s-deck[data-look=glow] .s-mark{color:var(--s-accent-ink,#2f5a43)}
.s-deck[data-look=glow] .s-deck-section .s-mark{color:var(--s-glow,#f0b274)}
.s-deck[data-look=panel] .s-deck-slide:first-of-type::after,.s-deck[data-look=panel] .s-deck-slide:last-of-type::after,.s-deck[data-look=glow] .s-deck-slide:first-of-type::after,.s-deck[data-look=glow] .s-deck-slide:last-of-type::after{content:"";position:absolute;z-index:2;top:clamp(20px,2.6vw,36px);left:clamp(24px,6vw,96px);width:clamp(84px,9vw,140px);height:clamp(24px,2.6vw,38px);background:var(--s-deck-logo,none) left center/contain no-repeat;pointer-events:none}
.s-deck[data-look=frame] .s-deck-gallery.s-deck-fit{position:static;height:min(46svh,420px);gap:clamp(12px,2vw,32px);margin-inline:calc(var(--s-deck-x) * -1);padding:clamp(10px,1.4vw,20px) var(--s-deck-x);border-block:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-gallery.s-deck-fit>:first-child{flex-grow:1}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-fit)>.s-deck-body{justify-content:center;padding-top:clamp(48px,5vw,72px)}
.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-fit) .s-deck-kicker{color:inherit;text-shadow:none}
.s-deck[data-look=frame] .s-deck-total tbody tr:last-child>:first-child{text-align:right}
.s-deck[data-look=frame] .s-deck-sign>*{border-top:0!important;padding-top:0!important}
.s-deck[data-look=frame] .s-deck-sign h3{font-size:clamp(12px,1vw,14px)}
/* look "frame" — the kinds of 2026-10-09 in its manner: square corners and hairlines, as its tables; columns of a
   comparison and of prices are divided by upright hairlines under one rule, the chosen one carries an orange bar; a
   timeline's marks are its small orange diamonds; a funnel is outlined bars, the last one orange; circles are drawn in line */
.s-deck[data-look=frame] .s-deck-compare,.s-deck[data-look=frame] .s-deck-pricing{gap:0}
.s-deck[data-look=frame] .s-deck-compare>*,.s-deck[data-look=frame] .s-deck-pricing>*{border-width:1px 0 0;border-radius:0;padding-inline:clamp(14px,1.8vw,28px);padding-bottom:0}
.s-deck[data-look=frame] .s-deck-compare>*+*,.s-deck[data-look=frame] .s-deck-pricing>*+*{border-left:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-compare>:first-child,.s-deck[data-look=frame] .s-deck-pricing>:first-child{padding-left:0}
.s-deck[data-look=frame] .s-deck-compare>[aria-current],.s-deck[data-look=frame] .s-deck-pricing>[aria-current]{box-shadow:inset 0 5px 0 var(--s-accent-ink,#f04e23);border-top-color:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-compare>*,.s-deck[data-look=frame] .s-deck-pricing>*{padding-bottom:clamp(8px,1vw,16px)}
.s-deck[data-look=frame] .s-deck-body>.s-deck-list{list-style:none;padding:0;max-width:min(100%,560px);font-size:clamp(15px,1.3vw,19px);text-transform:uppercase}
.s-deck[data-look=frame] .s-deck-body>.s-deck-list li{padding:.5em 0;border-bottom:1px dashed color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-body>.s-deck-list li::before{content:"";display:inline-block;width:.5em;height:.5em;margin-right:.7em;transform:rotate(45deg);background:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-pricing .s-deck-stat{font-weight:700;font-size:clamp(28px,3.4vw,52px)}
.s-deck[data-look=frame] .s-deck-pricing>[aria-current] .s-deck-stat{color:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-points li::before{border-radius:0;opacity:1;background:var(--s-accent-ink,#f04e23);transform:rotate(45deg);width:.4em;height:.4em}
.s-deck[data-look=frame] .s-deck-timeline>*{border-top:1px solid currentColor}
.s-deck[data-look=frame] .s-deck-timeline>*::before{top:-5px;width:9px;height:9px;border:0;border-radius:0;background:currentColor;transform:rotate(45deg)}
.s-deck[data-look=frame] .s-deck-timeline>[aria-current]::before{background:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-timeline>[aria-current] .s-deck-item-kicker{color:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-funnel>*{border-radius:0;background:none;border:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-funnel>:last-child{background:var(--s-accent-ink,#f04e23);border-color:transparent;color:#fff}
.s-deck[data-look=frame] .s-deck-funnel .s-deck-stat,.s-deck[data-look=frame] .s-deck-shares .s-deck-stat,.s-deck[data-look=frame] .s-deck-market .s-deck-stat,.s-deck[data-look=frame] .s-deck-case .s-deck-stat{font-weight:700}
.s-deck[data-look=frame] .s-deck-ring circle:first-child{stroke:var(--s-accent-ink,#f04e23)}
.s-deck[data-look=frame] .s-deck-rings circle{fill:none;stroke-width:1}
.s-deck[data-look=frame] .s-deck-rings circle:last-child{fill:var(--s-accent-ink,#f04e23);stroke:none}
.s-deck[data-look=frame] .s-deck-shares>*,.s-deck[data-look=frame] .s-deck-market>*,.s-deck[data-look=frame] .s-deck-faq>*{border-bottom-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-before h3,.s-deck[data-look=frame] .s-deck-lead-node,.s-deck[data-look=frame] .s-deck-org>*,.s-deck[data-look=frame] .s-deck-matrix{border-radius:0}
.s-deck[data-look=frame] .s-deck-lead-node h3{font-weight:700;text-transform:uppercase}
.s-deck[data-look=frame] .s-deck-org{gap:0}
.s-deck[data-look=frame] .s-deck-org>*{border:0}
.s-deck[data-look=frame] .s-deck-org>*+*{border-left:1px solid color-mix(in srgb,currentColor 30%,transparent)}
@media screen and (max-width:760px){.s-deck[data-look=frame] .s-deck-slide:not(.s-deck-media)>.s-deck-body::after,.s-deck[data-look=frame] .s-deck-media:not(:has(.s-deck-plate:empty))>.s-deck-body::after{content:none}.s-deck[data-look=frame] .s-deck-table{font-size:11px}.s-deck[data-look=frame] .s-deck-table th,.s-deck[data-look=frame] .s-deck-table td{padding:.6em .5em;overflow-wrap:normal;word-break:normal}.s-deck[data-look=frame] .s-deck-table th:first-child,.s-deck[data-look=frame] .s-deck-table td:first-child{padding-left:var(--s-deck-x)}.s-deck[data-look=frame] .s-deck-picture:not(:has(.s-deck-plate:empty))>.s-deck-body{justify-content:flex-start;padding-top:64px;padding-bottom:0}.s-deck[data-look=frame] .s-deck-gallery:not(.s-deck-fit){height:44svh}.s-deck[data-look=frame] .s-deck-gallery:not(.s-deck-fit)>:first-child{flex-grow:1.5}.s-deck[data-look=frame] .s-deck-gallery h3{font-size:11px;overflow-wrap:normal;word-break:normal}.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-cols>img:not(.s-deck-whole)) .s-deck-kicker,.s-deck[data-look=frame] .s-deck-slide:has(.s-deck-side) .s-deck-kicker{color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.6)}.s-deck[data-look=frame] .s-deck-cols>img.s-deck-whole{bottom:56px;height:calc(42% - 56px)}}
.s-deck[data-look=frame] .s-deck-matrix{border-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=frame] .s-deck-matrix .s-deck-spot{border-radius:0;box-shadow:none}
.s-deck[data-look=frame] .s-deck-matrix .s-deck-spot b{text-transform:uppercase;font-weight:700}
.s-deck[data-look=frame] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-ink,#f04e23)}
@media screen and (max-width:760px){.s-deck[data-look=frame] .s-deck-compare>*,.s-deck[data-look=frame] .s-deck-pricing>*{padding-inline:0;padding-bottom:12px}.s-deck[data-look=frame] .s-deck-compare>*+*,.s-deck[data-look=frame] .s-deck-pricing>*+*{border-left:0}.s-deck[data-look=frame] .s-deck-steps{row-gap:22px}.s-deck[data-look=frame] .s-deck-timeline>*{border-top:0}}
/* look "salon" — a dark ground, everything centred: a thin display serif for headings, a filmstrip of square pictures
   edge to edge, pictures with their captions under them, a statement in the display serif over a dimmed picture, the kicker as a filled pill */
.s-deck[data-look=salon]{--s-deck-x:clamp(24px,6vw,96px)}
.s-deck[data-look=salon] .s-deck-slide{padding:0}
.s-deck[data-look=salon] .s-deck-slide>.s-deck-body{position:relative;max-width:none;align-self:stretch;box-sizing:border-box;justify-content:center;align-items:center;text-align:center;padding:clamp(56px,6vw,88px) var(--s-deck-x)}
.s-deck[data-look=salon] .s-deck-slide::after{content:"";position:absolute;z-index:2;top:clamp(18px,2.2vw,30px);left:var(--s-deck-x);width:clamp(84px,9vw,140px);height:clamp(24px,2.6vw,38px);background:var(--s-deck-logo,none) left center/contain no-repeat;pointer-events:none}
/* the display serif is for a slide that is only words (the cover, a part, the last slide); a slide with things on it has a plain bold heading */
.s-deck[data-look=salon] .s-deck-slide>.s-deck-body{gap:clamp(20px,3vw,40px)}
.s-deck[data-look=salon] .s-deck-h{font-family:var(--s-font-body,inherit);font-weight:600;letter-spacing:0;line-height:1.25;font-size:clamp(24px,2.7vw,40px)}
.s-deck[data-look=salon] .s-deck-slide:not(.s-deck-quote):not(:has(.s-deck-grid:not(.s-deck-strip),.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart)) .s-deck-h{font-family:var(--s-font-heading,inherit);font-weight:400;letter-spacing:.06em;line-height:1.6;font-size:clamp(32px,4.2vw,62px)}
.s-deck[data-look=salon] .s-deck-p{font-weight:300;max-width:56ch;font-size:clamp(15px,1.35vw,20px)}
.s-deck[data-look=salon] .s-deck-kicker{align-self:center;padding:.75em 1.6em;border-radius:99px;background:var(--s-accent-ink,#6c823c);color:#fff;font-size:clamp(12px,1vw,15px);font-weight:700;letter-spacing:0;text-transform:none;opacity:1}
.s-deck[data-look=salon] .s-mark{color:var(--s-accent-soft,#a9bf74)}
.s-deck[data-look=salon] .s-deck-grid{width:100%;text-align:left}
.s-deck[data-look=salon] .s-deck-grid:where(:not(.s-deck-flat))>*{padding:clamp(14px,1.7vw,26px);border-radius:15px;background:color-mix(in srgb,currentColor 7%,transparent)}
.s-deck[data-look=salon] .s-deck-grid h3{font-weight:600}
.s-deck[data-look=salon] .s-deck-grid p{font-weight:300}
.s-deck[data-look=salon] .s-deck-stat{font-family:var(--s-font-body,inherit);line-height:1.15;font-weight:300;letter-spacing:-.02em;font-size:clamp(40px,5vw,78px)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat)>*{border-radius:0;background:none;padding:clamp(16px,2vw,28px) 0 0;border-top:1px solid color-mix(in srgb,currentColor 22%,transparent)}
.s-deck[data-look=salon] .s-deck-steps>*,.s-deck[data-look=salon] .s-deck-logos>*,.s-deck[data-look=salon] .s-deck-team>*,.s-deck[data-look=salon] .s-deck-sign>*{border-radius:0;background:none}
.s-deck[data-look=salon] .s-deck-steps>*{padding:clamp(18px,2vw,28px) clamp(12px,1.6vw,24px) 0 0}
.s-deck[data-look=salon] .s-deck-steps>*::before{background:var(--s-accent-ink,#6c823c);width:11px;height:11px;top:-6px}
.s-deck[data-look=salon] .s-deck-team{text-align:center}
.s-deck[data-look=salon] .s-deck-gallery{display:grid;grid-template-columns:none;grid-template-rows:auto;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);height:auto;gap:clamp(8px,1vw,14px)}
.s-deck[data-look=salon] .s-deck-gallery>*{grid-column:auto!important;grid-row:auto!important;padding:0;background:none;border-radius:0}
.s-deck[data-look=salon] .s-deck-gallery img{height:auto;aspect-ratio:1;border-radius:15px;margin:0}
.s-deck[data-look=salon] .s-deck-gallery h3{position:static;margin:12px 0 0;color:inherit;text-shadow:none;font-weight:300;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=salon] .s-deck-gallery.s-deck-strip{width:calc(100% + var(--s-deck-x) * 2);margin-inline:calc(var(--s-deck-x) * -1);gap:0}
.s-deck[data-look=salon] .s-deck-gallery.s-deck-strip img{border-radius:0}
.s-deck[data-look=salon] .s-deck-quote .s-deck-h{font-family:var(--s-font-heading,inherit);font-weight:400;letter-spacing:.04em;line-height:1.5;font-size:clamp(28px,3.6vw,54px);max-width:24ch}
.s-deck[data-look=salon] .s-deck-quote .s-deck-h::before{content:"";display:block;width:56px;height:3px;margin:0 auto clamp(20px,3vw,40px);border-radius:3px;background:var(--s-accent-ink,#6c823c)}
.s-deck[data-look=salon] .s-deck-quote .s-deck-cap{font-weight:300;opacity:.75}
.s-deck[data-look=salon] .s-deck-cols{width:100%;text-align:left;gap:clamp(24px,6vw,96px)}
.s-deck[data-look=salon] .s-deck-cols .s-deck-h{font-size:clamp(22px,2.3vw,34px)}
.s-deck[data-look=salon] .s-deck-cols .s-deck-kicker{align-self:flex-start}
.s-deck[data-look=salon] .s-deck-cols img,.s-deck[data-look=salon] .s-deck-cols video{border-radius:15px;max-height:66svh}
.s-deck[data-look=salon] .s-deck-table{border-collapse:separate;border-spacing:0;border-radius:15px;overflow:hidden;background:color-mix(in srgb,currentColor 7%,transparent);text-align:left;font-size:clamp(14px,1.2vw,18px);font-weight:300}
.s-deck[data-look=salon] .s-deck-table th,.s-deck[data-look=salon] .s-deck-table td{padding:.8em 1.1em}
.s-deck[data-look=salon] .s-deck-table tbody tr:last-child>*{border-bottom:0}
.s-deck[data-look=salon] .s-deck-copy button{padding:.6em 1.3em;border-radius:99px;background:var(--s-accent-ink,#6c823c);color:#fff}
.s-deck[data-look=salon] .s-deck-note{justify-content:center}
.s-deck[data-look=salon] .s-deck-media>.s-deck-body{padding:var(--s-deck-x);justify-content:center;gap:clamp(14px,2vw,26px)}
.s-deck[data-look=salon] .s-deck-media>.s-deck-body::after{inset:0;background:linear-gradient(rgba(30,30,30,.62),rgba(30,30,30,.74))}
.s-deck[data-look=salon] .s-deck-media .s-deck-h{font-family:var(--s-font-heading,inherit);font-weight:400;letter-spacing:.04em;line-height:1.65;font-size:clamp(26px,3.3vw,50px);max-width:28ch;text-wrap:balance}
.s-deck[data-look=salon] .s-deck-media:has(.s-deck-plate:empty)>.s-deck-body::after{content:none}
.s-deck[data-look=salon] .s-deck-media .s-deck-cap{font-weight:300;text-shadow:none;max-width:52ch}
@media screen and (max-width:760px){.s-deck[data-look=salon] .s-deck-gallery{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}.s-deck[data-look=salon] .s-deck-gallery.s-deck-strip{grid-template-columns:repeat(3,minmax(0,1fr))}}
/* look "salon" — the kinds of 2026-10-09 in its manner: soft tinted cards without outlines, the chosen one filled with
   the olive of its pills; a funnel is pills; questions, the field of a 2x2 and those who answer are tinted cards; rings
   in the light olive; a slide with a field, marks or a film keeps the plain heading — the script is for words alone */
.s-deck[data-look=salon] .s-deck-logos>*{padding:clamp(10px,1.2vw,18px) clamp(16px,2vw,30px);border-radius:15px;background:currentColor}
.s-deck[data-look=salon] .s-deck-logos{justify-content:center;gap:clamp(8px,1vw,14px)}
.s-deck[data-look=salon] .s-deck-slide:not(.s-deck-quote):not(.s-deck-media):not(.s-deck-section):has(.s-deck-matrix,.s-deck-spots,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,video) .s-deck-h{font-family:var(--s-font-body,inherit);font-weight:600;letter-spacing:0;line-height:1.25;font-size:clamp(24px,2.7vw,40px)}
.s-deck[data-look=salon] .s-deck-sub{font-weight:300}
/* the script (Great Vibes) is a joined hand: letters set apart lose their joins — it is set tight, a little larger, with less air between lines */
.s-deck[data-look=salon] .s-deck-slide:not(.s-deck-quote):not(.s-deck-media):not(:has(.s-deck-grid:not(.s-deck-strip),.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-matrix,.s-deck-spots,.s-deck-lead-node,video)) .s-deck-h{letter-spacing:.01em;line-height:1.35;font-size:clamp(36px,4.6vw,68px)}
.s-deck[data-look=salon] .s-deck-slide.s-deck-quote .s-deck-h,.s-deck[data-look=salon] .s-deck-slide.s-deck-media .s-deck-h{letter-spacing:.01em;line-height:1.4}
.s-deck[data-look=salon] .s-deck-slide>.s-deck-body:has(>.s-deck-ring,>.s-deck-rings)>.s-deck-kicker{justify-self:center}
.s-deck[data-look=salon] .s-deck-compare>*,.s-deck[data-look=salon] .s-deck-pricing>*,.s-deck[data-look=salon] .s-deck-case>*{border:0}
.s-deck[data-look=salon] .s-deck-compare>[aria-current],.s-deck[data-look=salon] .s-deck-pricing>[aria-current],.s-deck[data-look=salon] .s-deck-funnel>:last-child,.s-deck[data-look=salon] .s-deck-lead-node{background:var(--s-accent-ink,#6c823c);color:#fff;box-shadow:none}
.s-deck[data-look=salon] .s-deck-pricing .s-deck-stat,.s-deck[data-look=salon] .s-deck-case .s-deck-stat{font-size:clamp(30px,3.6vw,56px)}
.s-deck[data-look=salon] .s-deck-shares .s-deck-stat,.s-deck[data-look=salon] .s-deck-market .s-deck-stat,.s-deck[data-look=salon] .s-deck-funnel .s-deck-stat{font-size:clamp(22px,2.6vw,40px)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-pricing>*,.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-case>*{padding:clamp(14px,1.7vw,26px);border-radius:15px;background:color-mix(in srgb,currentColor 7%,transparent)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-pricing>[aria-current]{background:var(--s-accent-ink,#6c823c)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-funnel>*{padding:clamp(9px,1.4svh,18px) clamp(14px,2vw,28px);border:0;border-radius:99px;background:color-mix(in srgb,currentColor calc(7% + var(--n,0) * 4%),transparent)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-funnel>:last-child{background:var(--s-accent-ink,#6c823c)}
.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-shares>*,.s-deck[data-look=salon] .s-deck-grid:has(.s-deck-stat).s-deck-market>*{padding:clamp(8px,1.2svh,14px) 0;border-top:0;border-bottom:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.s-deck[data-look=salon] .s-deck-timeline{text-align:left}
.s-deck[data-look=salon] .s-deck-timeline>*{border-top:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=salon] .s-deck-timeline>*::before{top:-6px;width:11px;height:11px;border:0;background:var(--s-accent-ink,#6c823c)}
.s-deck[data-look=salon] .s-deck-timeline>[aria-current]::before{background:var(--s-accent-soft,#a9bf74);box-shadow:0 0 0 5px color-mix(in srgb,var(--s-accent-soft,#a9bf74) 26%,transparent)}
.s-deck[data-look=salon] .s-deck-timeline .s-deck-item-kicker{color:var(--s-accent-soft,#a9bf74)}
.s-deck[data-look=salon] .s-deck-ring circle:first-child,.s-deck[data-look=salon] .s-deck-rings circle:last-child{stroke:var(--s-accent-soft,#a9bf74)}
.s-deck[data-look=salon] .s-deck-rings circle{stroke:none}
.s-deck[data-look=salon] .s-deck-rings circle:last-child{fill:var(--s-accent-soft,#a9bf74)}
.s-deck[data-look=salon] .s-deck-faq{gap:clamp(8px,1vw,14px)}
.s-deck[data-look=salon] .s-deck-faq>*,.s-deck[data-look=salon] .s-deck-org>*{padding:clamp(14px,1.7vw,26px);border:0;border-radius:15px;background:color-mix(in srgb,currentColor 7%,transparent)}
.s-deck[data-look=salon] .s-deck-lead-node{border:0;border-radius:99px}
.s-deck[data-look=salon] .s-deck-lead-node::after{background:var(--s-accent-ink,#6c823c)}
.s-deck[data-look=salon] .s-deck-org{border-top-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=salon] .s-deck-matrix{border:0;border-radius:15px;background-color:color-mix(in srgb,currentColor 7%,transparent);text-align:left}
.s-deck[data-look=salon] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-soft,#a9bf74);box-shadow:0 0 0 6px color-mix(in srgb,var(--s-accent-soft,#a9bf74) 26%,transparent)}
.s-deck[data-look=salon] .s-deck-before img{border-radius:15px}
.s-deck[data-look=salon] .s-deck-chart,.s-deck[data-look=salon] .s-deck-line{align-self:stretch}
@media screen and (max-width:760px){.s-deck[data-look=salon] .s-deck-table{font-size:12px}.s-deck[data-look=salon] .s-deck-table th,.s-deck[data-look=salon] .s-deck-table td{padding:.7em .6em;overflow-wrap:normal;word-break:normal}.s-deck[data-look=salon] .s-deck-steps{row-gap:22px}.s-deck[data-look=salon] .s-deck-timeline>*{border-top:0}.s-deck[data-look=salon] .s-deck-faq>*,.s-deck[data-look=salon] .s-deck-org>*{padding:12px 14px}}
/* look "island" — a travel deck: photographs fill the slide and the words stand over them, centred; the heading is
   handwritten and very large; a small spaced line of capitals under it; pictures beside text stand in an arch;
   a gallery is a hand of tilted snapshots with a written caption; numbers are written by hand too */
.s-deck[data-look=island]{--s-deck-x:clamp(24px,6vw,96px)}
.s-deck[data-look=island] .s-deck-slide{padding:0}
.s-deck[data-look=island] .s-deck-slide>.s-deck-body{position:relative;max-width:none;align-self:stretch;box-sizing:border-box;justify-content:center;align-items:center;text-align:center;padding:clamp(56px,6vw,88px) var(--s-deck-x)}
.s-deck[data-look=island] .s-deck-slide::after{content:"";position:absolute;z-index:2;top:clamp(18px,2.2vw,30px);left:0;right:0;height:clamp(26px,2.8vw,40px);background:var(--s-deck-logo,none) center/contain no-repeat;pointer-events:none}
.s-deck[data-look=island] .s-deck-h{font-weight:500;letter-spacing:0;line-height:.92;font-size:clamp(54px,9vw,150px)}
.s-deck[data-look=island] .s-deck-slide:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-lead) .s-deck-h{font-size:clamp(40px,5.4vw,84px)}
.s-deck[data-look=island] .s-deck-p{max-width:48ch;font-size:clamp(15px,1.3vw,19px)}
.s-deck[data-look=island] .s-deck-kicker{font-family:var(--s-font-accent,ui-monospace,monospace);font-size:clamp(11px,.9vw,13px);letter-spacing:.24em;opacity:.9}
.s-deck[data-look=island] .s-mark{color:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-media>.s-deck-body{justify-content:center;padding:var(--s-deck-x);color:#fff}
.s-deck[data-look=island] .s-deck-media>.s-deck-body::after{inset:0;background:radial-gradient(70% 60% at 50% 50%,rgba(8,26,24,.42),rgba(8,26,24,.12))}
.s-deck[data-look=island] .s-deck-media .s-deck-cap{font-size:clamp(15px,1.4vw,20px);max-width:44ch}
.s-deck[data-look=island] .s-deck-media .s-deck-plate>.s-deck-kicker{order:3}
.s-deck[data-look=island] .s-deck-media>.s-deck-body,.s-deck[data-look=island] .s-deck-media .s-deck-plate{gap:clamp(10px,1.4vw,18px)}
.s-deck[data-look=island] .s-deck-cols{width:100%;text-align:left;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(24px,6vw,96px)}
.s-deck[data-look=island] .s-deck-cols>:first-child:not(.s-deck-col){order:0}
.s-deck[data-look=island] .s-deck-cols img,.s-deck[data-look=island] .s-deck-cols video{justify-self:center;width:min(100%,46svh);height:auto;max-height:72svh;aspect-ratio:4/5;border-radius:999px 999px 14px 14px}
.s-deck[data-look=island] .s-deck-grid{width:100%}
.s-deck[data-look=island] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-steps):not(.s-deck-logos) img{aspect-ratio:5/6;max-height:42svh;border-radius:999px 999px 10px 10px}
/* the mark is given light (it stands on photographs); on the sand ground it is drawn dark */
/* the person's mark is never inverted or recoloured — a guess at its other tone is always wrong (owner, 2026-10-09) */
.s-deck[data-look=island] .s-deck-stat{font-family:var(--s-font-heading,inherit);font-weight:500;letter-spacing:0;color:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-gallery{display:flex;justify-content:center;align-items:flex-start;height:auto;gap:clamp(10px,2vw,30px)}
.s-deck[data-look=island] .s-deck-gallery>*{flex:0 1 clamp(130px,17vw,250px);box-sizing:border-box;padding:10px 10px 12px;background:#fff;color:#16302b;box-shadow:0 18px 44px -20px rgba(0,0,0,.5);rotate:-3deg}
.s-deck[data-look=island] .s-deck-gallery>:nth-child(even){rotate:2.5deg;margin-top:clamp(10px,2vw,28px)}
.s-deck[data-look=island] .s-deck-gallery>:nth-child(3n){rotate:-1deg}
.s-deck[data-look=island] .s-deck-gallery img{height:auto;aspect-ratio:4/5;border-radius:0;margin:0}
.s-deck[data-look=island] .s-deck-gallery h3{position:static;margin:8px 0 0;color:inherit;text-shadow:none;text-align:center;font-family:var(--s-font-heading,inherit);font-weight:500;font-size:clamp(18px,1.8vw,26px);line-height:1}
.s-deck[data-look=island] .s-deck-steps{text-align:left}
.s-deck[data-look=island] .s-deck-steps>*{border-top-style:dashed}
.s-deck[data-look=island] .s-deck-steps>*::before{background:var(--s-accent-ink,#c8683f);width:11px;height:11px;top:-6px}
.s-deck[data-look=island] .s-deck-table{max-width:820px;text-align:left;font-size:clamp(14px,1.25vw,18px)}
.s-deck[data-look=island] .s-deck-table th,.s-deck[data-look=island] .s-deck-table td{border-bottom:1px dashed color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=island] .s-deck-table td:last-child{text-align:right;white-space:nowrap}
.s-deck[data-look=island] .s-deck-note{justify-content:center}
.s-deck[data-look=island] .s-deck-quote .s-deck-h{max-width:16ch;font-size:clamp(44px,6.4vw,104px)}
@media screen and (max-width:760px){.s-deck[data-look=island] .s-deck-cols{grid-template-columns:1fr;text-align:center}.s-deck[data-look=island] .s-deck-cols img{width:min(70%,34svh)}.s-deck[data-look=island] .s-deck-gallery{flex-wrap:wrap}.s-deck[data-look=island] .s-deck-gallery>*{flex-basis:40%}}
/* look "island" — the kinds of 2026-10-09 in its manner: dashed rules and dashed frames, as its tables and its steps; what
   is chosen is drawn in terracotta; figures are written by hand; lists read from the left though the slide is centred */
.s-deck[data-look=island] .s-deck-flat,.s-deck[data-look=island] .s-deck-compare,.s-deck[data-look=island] .s-deck-pricing,.s-deck[data-look=island] .s-deck-case{text-align:left}
.s-deck[data-look=island] .s-deck-sub{max-width:52ch}
.s-deck[data-look=island] .s-deck-compare>*,.s-deck[data-look=island] .s-deck-pricing>*,.s-deck[data-look=island] .s-deck-org>*,.s-deck[data-look=island] .s-deck-matrix{border:1px dashed color-mix(in srgb,currentColor 40%,transparent);border-radius:14px}
.s-deck[data-look=island] .s-deck-compare>[aria-current],.s-deck[data-look=island] .s-deck-pricing>[aria-current]{border:2px solid var(--s-accent-ink,#c8683f);box-shadow:none}
.s-deck[data-look=island] .s-deck-compare>[aria-current] h3{color:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-pricing .s-deck-stat,.s-deck[data-look=island] .s-deck-case .s-deck-stat{font-size:clamp(40px,4.8vw,76px);line-height:.95}
.s-deck[data-look=island] .s-deck-shares .s-deck-stat,.s-deck[data-look=island] .s-deck-market .s-deck-stat,.s-deck[data-look=island] .s-deck-funnel .s-deck-stat{font-size:clamp(30px,3.4vw,52px);line-height:1}
.s-deck[data-look=island] .s-deck-case>*,.s-deck[data-look=island] .s-deck-timeline>*{border-top:1px dashed currentColor}
.s-deck[data-look=island] .s-deck-timeline>*::before{top:-6px;width:11px;height:11px;border:0;background:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-timeline>[aria-current]::before{box-shadow:0 0 0 5px color-mix(in srgb,var(--s-accent-ink,#c8683f) 26%,transparent)}
.s-deck[data-look=island] .s-deck-timeline .s-deck-item-kicker{color:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-funnel>*{border-radius:99px;background:color-mix(in srgb,var(--s-accent-ink,#c8683f) calc(10% + var(--n,0) * 8%),transparent)}
.s-deck[data-look=island] .s-deck-funnel>:last-child{background:var(--s-accent-ink,#c8683f);color:#fff}
.s-deck[data-look=island] .s-deck-funnel>:last-child .s-deck-stat{color:inherit}
.s-deck[data-look=island] .s-deck-ring circle:first-child{stroke:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-rings circle{stroke-dasharray:3 3}
.s-deck[data-look=island] .s-deck-rings circle:last-child{fill:var(--s-accent-ink,#c8683f);stroke:none}
.s-deck[data-look=island] .s-deck-shares>*,.s-deck[data-look=island] .s-deck-market>*,.s-deck[data-look=island] .s-deck-faq>*{border-bottom:1px dashed color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=island] .s-deck-lead-node{border:0;border-radius:99px;background:var(--s-accent-ink,#c8683f);color:#fff}
.s-deck[data-look=island] .s-deck-lead-node::after{background:var(--s-accent-ink,#c8683f)}
.s-deck[data-look=island] .s-deck-org{border-top:1px dashed currentColor}
.s-deck[data-look=island] .s-deck-org>*{text-align:center}
.s-deck[data-look=island] .s-deck-matrix{text-align:left}
.s-deck[data-look=island] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-ink,#c8683f);box-shadow:0 0 0 6px color-mix(in srgb,var(--s-accent-ink,#c8683f) 24%,transparent)}
.s-deck[data-look=island] .s-deck-before img{border-radius:14px}
/* its pictures stood too small (owner, 2026-10-09): the arch beside the text, the arches of cards and of the team, and the snapshots take the room the slide has */
.s-deck[data-look=island] .s-deck-cols img:not(.s-deck-whole),.s-deck[data-look=island] .s-deck-cols video{width:min(100%,60svh);max-height:78svh}
.s-deck[data-look=island] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-steps):not(.s-deck-logos):not(.s-deck-team) img{max-height:46svh}
.s-deck[data-look=island] .s-deck-team img{width:min(84%,260px);aspect-ratio:4/5}
.s-deck[data-look=island] .s-deck-gallery>*{flex-basis:clamp(150px,20vw,300px)}
.s-deck[data-look=island] .s-deck-slide:has(.s-deck-matrix,.s-deck-spots,video) .s-deck-h{font-size:clamp(40px,5.4vw,84px)}
.s-deck[data-look=island] .s-deck-chart,.s-deck[data-look=island] .s-deck-line{align-self:stretch}
.s-deck[data-look=island] .s-deck-icon{margin-inline:auto}
.s-deck[data-look=island] .s-deck-slide>.s-deck-body:has(>.s-deck-ring,>.s-deck-rings)>.s-deck-kicker{justify-self:center}
@media screen and (max-width:760px){.s-deck[data-look=island] .s-deck-steps{row-gap:22px}.s-deck[data-look=island] .s-deck-timeline>*{border-top:0}}
/* look "glass" — liquid glass: a soft colour blob on a light blue ground, the heading at the top in two colours, the
   cover's name in a glass pill over the picture, frosted cards, a ruled note beside the object, the kicker as a running header */
.s-deck[data-look=glass] .s-deck-slide{background:radial-gradient(46% 62% at 72% 44%,var(--s-glow,#e79ad3) 0,transparent 68%),radial-gradient(40% 52% at 26% 78%,var(--s-glow-2,#cdbcff) 0,transparent 70%),var(--s-bg,#a9cdf3)!important}
.s-deck[data-look=glass] .s-deck-slide:nth-of-type(3n){background:var(--s-card,#f7f8fb)!important}
.s-deck[data-look=glass] .s-deck-slide:not(.s-deck-media)>.s-deck-body{justify-content:flex-start;gap:clamp(20px,3.4vw,48px);padding-top:clamp(64px,7vw,104px)}
.s-deck[data-look=glass] .s-deck-h{font-weight:400;letter-spacing:-.03em;line-height:1.08}
.s-deck[data-look=glass] .s-mark{display:block;color:var(--s-accent-ink,#6b2450)}
.s-deck[data-look=glass] .s-deck-kicker{position:absolute!important;z-index:2;top:clamp(18px,2.2vw,30px);left:var(--s-deck-x);font-size:clamp(11px,.9vw,13px);letter-spacing:0;text-transform:none;opacity:.7}
.s-deck[data-look=glass] .s-deck-lead,.s-deck[data-look=glass] .s-deck-body>.s-deck-p{margin-top:auto}
.s-deck[data-look=glass] .s-deck-media>.s-deck-body{justify-content:center;align-items:center;color:inherit}
.s-deck[data-look=glass] .s-deck-media>.s-deck-body::after{content:none}
.s-deck[data-look=glass] .s-deck-plate{display:flex;flex-direction:column;align-items:center;gap:6px;padding:.9em 2.2em;border-radius:40px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.6);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);color:#fff;text-align:center}
.s-deck[data-look=glass] .s-deck-plate .s-deck-h{font-size:clamp(40px,6vw,96px)}
.s-deck[data-look=glass] .s-deck-plate .s-deck-cap{text-shadow:none}
.s-deck[data-look=glass] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>*{padding:clamp(14px,1.8vw,26px);border-radius:22px;background:rgba(255,255,255,.55);border:1px solid rgba(20,20,40,.1);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.s-deck[data-look=glass] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos) img{aspect-ratio:4/3;object-fit:contain;border-radius:0}
.s-deck[data-look=glass] .s-deck-cols{margin-block:auto}
.s-deck[data-look=glass] .s-deck-cols img{object-fit:contain;border-radius:0;max-height:62svh;mix-blend-mode:multiply}
.s-deck[data-look=glass] .s-deck-col .s-deck-aside{max-width:30ch;padding-top:14px;border-top:1px solid currentColor;font-size:clamp(15px,1.4vw,20px)}
.s-deck[data-look=glass] .s-deck-stat{font-weight:400;color:var(--s-accent-ink,#6b2450)}
.s-deck[data-look=glass] .s-deck-gallery>*{border-radius:22px;background:rgba(255,255,255,.55);border:1px solid rgba(20,20,40,.1);overflow:hidden}
.s-deck[data-look=glass] .s-deck-gallery img{object-fit:contain;border-radius:0;mix-blend-mode:multiply}
/* look "glass" — the kinds of 2026-10-09 in its manner: everything that holds content is a frosted pane with a soft
   radius — the legend of a ring, a list of markets, questions, the field of a 2x2, those who answer; what is chosen is the
   plum pane; a funnel is glass pills growing denser, the last one plum; the marks of a timeline are glass beads */
.s-deck[data-look=glass] .s-deck-grid.s-deck-shares,.s-deck[data-look=glass] .s-deck-grid.s-deck-market,.s-deck[data-look=glass] .s-deck-faq>*,.s-deck[data-look=glass] .s-deck-org>*,.s-deck[data-look=glass] .s-deck-matrix,.s-deck[data-look=glass] .s-deck-timeline>*{border:1px solid rgba(20,20,40,.1);border-radius:22px;background-color:rgba(255,255,255,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.s-deck[data-look=glass] .s-deck-grid.s-deck-shares,.s-deck[data-look=glass] .s-deck-grid.s-deck-market{padding:clamp(6px,1vw,14px) clamp(16px,2.2vw,34px)}
.s-deck[data-look=glass] .s-deck-shares>:last-child,.s-deck[data-look=glass] .s-deck-market>:last-child{border-bottom:0}
.s-deck[data-look=glass] .s-deck-faq{gap:clamp(8px,1vw,14px)}
.s-deck[data-look=glass] .s-deck-faq>*,.s-deck[data-look=glass] .s-deck-org>*{padding:clamp(14px,1.8vw,26px)}
.s-deck[data-look=glass] .s-deck-quote>.s-deck-body{justify-content:center}
.s-deck[data-look=glass] .s-deck-plate>.s-deck-kicker{position:static!important;opacity:.85}
.s-deck[data-look=glass] .s-deck-table{border-collapse:separate;border-spacing:0;border:1px solid rgba(20,20,40,.1);border-radius:22px;background:rgba(255,255,255,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);overflow:hidden}
.s-deck[data-look=glass] .s-deck-table th,.s-deck[data-look=glass] .s-deck-table td{padding:.8em 1.1em}
.s-deck[data-look=glass] .s-deck-table tbody tr:last-child>*{border-bottom:0}
.s-deck[data-look=glass] .s-deck-grid.s-deck-compare:not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>[aria-current],.s-deck[data-look=glass] .s-deck-grid.s-deck-pricing:not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>[aria-current],.s-deck[data-look=glass] .s-deck-funnel>:last-child,.s-deck[data-look=glass] .s-deck-lead-node,.s-deck[data-look=glass] .s-deck-timeline>[aria-current]{background:color-mix(in srgb,var(--s-accent-ink,#6b2450) 90%,transparent);border-color:transparent;box-shadow:none;color:#fff}
.s-deck[data-look=glass] .s-deck-compare>[aria-current] .s-deck-stat,.s-deck[data-look=glass] .s-deck-pricing>[aria-current] .s-deck-stat,.s-deck[data-look=glass] .s-deck-funnel>:last-child .s-deck-stat{color:inherit}
.s-deck[data-look=glass] .s-deck-pricing .s-deck-stat,.s-deck[data-look=glass] .s-deck-case .s-deck-stat{font-size:clamp(30px,3.6vw,56px)}
.s-deck[data-look=glass] .s-deck-funnel>*{border:1px solid rgba(20,20,40,.1);border-radius:40px;background:rgba(255,255,255,calc(.3 + var(--n,0) * .14));-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.s-deck[data-look=glass] .s-deck-timeline{gap:clamp(8px,1vw,14px);padding-top:26px;background:linear-gradient(rgba(20,20,40,.3),rgba(20,20,40,.3)) 0 6px/100% 2px no-repeat}
/* the running header keeps its corner on a slide laid as a grid (a ring, three circles): there it was counted from the grid's cell and stood indented */
.s-deck:is([data-look=glass],[data-look=frame],[data-look=glow]) .s-deck-slide>.s-deck-body:has(>.s-deck-ring,>.s-deck-rings)>.s-deck-kicker{grid-area:auto}
.s-deck[data-look=glass] .s-deck-timeline>*{padding:clamp(14px,1.8vw,26px)}
.s-deck[data-look=glass] .s-deck-timeline>*::before{left:clamp(14px,1.8vw,26px);top:-26px;width:13px;height:13px;border:1px solid rgba(20,20,40,.25);background:#fff}
.s-deck[data-look=glass] .s-deck-timeline>[aria-current]::before{background:var(--s-accent-ink,#6b2450);border-color:transparent}
.s-deck[data-look=glass] .s-deck-ring circle:first-child,.s-deck[data-look=glass] .s-deck-rings circle:last-child{stroke:var(--s-accent-ink,#6b2450)}
.s-deck[data-look=glass] .s-deck-rings circle{fill:rgba(255,255,255,calc(.3 + var(--n,0) * .2));stroke:rgba(20,20,40,.14)}
.s-deck[data-look=glass] .s-deck-rings circle:last-child{fill:var(--s-accent-ink,#6b2450)}
.s-deck[data-look=glass] .s-deck-lead-node{border-radius:40px}
.s-deck[data-look=glass] .s-deck-lead-node::after,.s-deck[data-look=glass] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-ink,#6b2450)}
.s-deck[data-look=glass] .s-deck-org{border-top-color:rgba(20,20,40,.22)}
.s-deck[data-look=glass] .s-deck-before img{border-radius:22px}
.s-deck[data-look=glass] .s-deck-slide:has(.s-deck-ring,.s-deck-rings,.s-deck-matrix)>.s-deck-body{justify-content:center;align-content:center}
@media screen and (max-width:760px){.s-deck[data-look=glass] .s-deck-timeline{padding-top:0;background:none}.s-deck[data-look=glass] .s-deck-timeline>*{padding:12px 14px;border-left:1px solid rgba(20,20,40,.1)}.s-deck[data-look=glass] .s-deck-timeline>*::before{content:none}.s-deck[data-look=glass] .s-deck-faq>*,.s-deck[data-look=glass] .s-deck-org>*{padding:12px 14px}.s-deck[data-look=glass] .s-deck-steps{row-gap:22px}}
/* look "deco" — a fashion house: a cream sheet in an olive frame, a hair-thin display face, a part's opening slide is ONE
   huge word with a figure standing over it and a gold arch behind, ruled cells beside a tall picture, monochrome pictures */
.s-deck[data-look=deco]{--s-olive:var(--s-frame,#6d6a55)}
.s-deck[data-look=deco] .s-deck-kicker,.s-deck[data-look=deco] .s-deck-corners,.s-deck[data-look=deco] .s-deck-stat{color:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-slide>.s-deck-body{background:radial-gradient(circle at 50% 100%,transparent 0 46px,color-mix(in srgb,currentColor 5%,transparent) 46px 47px,transparent 47px) 0 0/140px 70px,var(--s-bg,#e9e3d2);overflow:hidden}
.s-deck[data-look=deco] img{filter:grayscale(1) contrast(1.08)}
.s-deck[data-look=deco] .s-deck-media>.s-deck-body{min-height:0;height:auto}
.s-deck[data-look=deco] .s-deck-h{position:relative;z-index:1;font-weight:400;letter-spacing:.01em;line-height:1;font-size:clamp(34px,4.6vw,72px)}
.s-deck[data-look=deco] .s-deck-kicker,.s-deck[data-look=deco] .s-deck-corners{font-size:clamp(10px,.85vw,12px);letter-spacing:.14em;text-transform:uppercase;opacity:1}
.s-deck[data-look=deco] .s-deck-section>.s-deck-body{align-items:center;text-align:center}
.s-deck[data-look=deco] .s-deck-section .s-deck-h{font-size:clamp(84px,21vw,330px);text-transform:uppercase;letter-spacing:.02em;white-space:nowrap}
.s-deck[data-look=deco] .s-deck-section .s-deck-p{position:absolute;right:var(--s-deck-x);bottom:clamp(20px,5svh,48px);max-width:44ch;font-size:clamp(10px,.85vw,12px);letter-spacing:.14em;text-transform:uppercase;text-align:right}
.s-deck[data-look=deco] .s-deck-section>.s-deck-body::before{content:"";position:absolute;z-index:0;left:22%;bottom:22%;width:15%;height:56%;border:2px solid var(--s-accent-ink,#b89a5a);border-bottom:0;border-radius:999px 999px 0 0;box-shadow:inset 0 0 0 9px var(--s-bg,#e9e3d2),inset 0 0 0 11px var(--s-accent-ink,#b89a5a)}
.s-deck[data-look=deco] .s-deck-section .s-deck-object{left:20%;right:auto;bottom:6%;width:auto;height:86%;mix-blend-mode:multiply}
.s-deck[data-look=deco] .s-deck-side{position:absolute;top:0;right:0;width:36%;height:100%;max-height:none;border-radius:0}
.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-side) .s-deck-grid,.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-side) .s-deck-h{max-width:calc(64% - var(--s-deck-x))}
.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-side) .s-deck-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.s-deck[data-look=deco] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(:has(.s-deck-stat))>*{padding:clamp(12px,1.5vw,22px);border:1px solid var(--s-olive)}
.s-deck[data-look=deco] .s-deck-grid h3{font-family:var(--s-font-heading,inherit);font-weight:400;font-size:clamp(22px,2.4vw,36px);line-height:1.1}
.s-deck[data-look=deco] .s-deck-grid p{opacity:1}
.s-deck[data-look=deco] .s-deck-grid img{aspect-ratio:16/9;border-radius:0}
.s-deck[data-look=deco] .s-deck-stat{font-weight:400;font-size:clamp(34px,4.2vw,64px)}
.s-deck[data-look=deco] .s-deck-brand{margin-top:auto;text-transform:uppercase;letter-spacing:.04em;font-size:clamp(34px,7.4vw,118px)}
.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-brand)>.s-deck-body{justify-content:flex-start;padding-bottom:clamp(20px,3vw,44px)}
.s-deck[data-look=deco] .s-deck-cols img,.s-deck[data-look=deco] .s-deck-gallery img{border-radius:0}
/* look "deco" (Maison) — the kinds of 2026-10-09 in its manner: square olive hairlines, as its cells; what is chosen is
   the cell filled with olive; figures in the thin display face; a funnel is ruled cells, the last one olive; rings and
   circles are drawn in olive line; the marks of a timeline are small olive squares set on their corner */
.s-deck[data-look=deco] .s-deck-item-kicker,.s-deck[data-look=deco] .s-deck-sub{color:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-sub{opacity:1}
.s-deck[data-look=deco] .s-deck-compare>*,.s-deck[data-look=deco] .s-deck-pricing>*,.s-deck[data-look=deco] .s-deck-org>*,.s-deck[data-look=deco] .s-deck-lead-node,.s-deck[data-look=deco] .s-deck-matrix,.s-deck[data-look=deco] .s-deck-funnel>*{border:1px solid var(--s-olive);border-radius:0}
.s-deck[data-look=deco] .s-deck-pricing>*{padding:clamp(12px,1.5vw,22px)}
.s-deck[data-look=deco] .s-deck-grid.s-deck-compare:not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos)>[aria-current],.s-deck[data-look=deco] .s-deck-pricing>[aria-current],.s-deck[data-look=deco] .s-deck-funnel>:last-child,.s-deck[data-look=deco] .s-deck-lead-node{background:var(--s-olive);box-shadow:none;color:var(--s-bg,#e9e3d2)}
.s-deck[data-look=deco] .s-deck-pricing>[aria-current] .s-deck-stat,.s-deck[data-look=deco] .s-deck-pricing>[aria-current] .s-deck-item-kicker,.s-deck[data-look=deco] .s-deck-funnel>:last-child .s-deck-stat,.s-deck[data-look=deco] .s-deck-lead-node .s-deck-item-kicker{color:inherit}
.s-deck[data-look=deco] .s-deck-pricing .s-deck-stat,.s-deck[data-look=deco] .s-deck-case .s-deck-stat{font-family:var(--s-font-heading,inherit);font-size:clamp(34px,4.2vw,64px);line-height:1}
.s-deck[data-look=deco] .s-deck-shares .s-deck-stat,.s-deck[data-look=deco] .s-deck-market .s-deck-stat,.s-deck[data-look=deco] .s-deck-funnel .s-deck-stat{font-family:var(--s-font-heading,inherit);font-size:clamp(26px,3vw,46px);line-height:1}
.s-deck[data-look=deco] .s-deck-case>*,.s-deck[data-look=deco] .s-deck-timeline>*{border-top:1px solid var(--s-olive)}
.s-deck[data-look=deco] .s-deck-org{border-top-color:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-timeline>*::before{top:-5px;width:9px;height:9px;border:0;border-radius:0;background:var(--s-olive);transform:rotate(45deg)}
.s-deck[data-look=deco] .s-deck-timeline>[aria-current]::before{top:-7px;width:13px;height:13px;background:var(--s-accent-ink,#b89a5a)}
.s-deck[data-look=deco] .s-deck-funnel>*{background:none}
.s-deck[data-look=deco] .s-deck-ring circle{stroke:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-ring circle:first-child{stroke:var(--s-ink,currentColor)}
.s-deck[data-look=deco] .s-deck-rings circle{fill:none;stroke:var(--s-olive);stroke-width:1}
.s-deck[data-look=deco] .s-deck-rings circle:last-child{fill:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-shares>*,.s-deck[data-look=deco] .s-deck-market>*,.s-deck[data-look=deco] .s-deck-faq>*{border-bottom:1px solid color-mix(in srgb,var(--s-olive) 55%,transparent)}
.s-deck[data-look=deco] .s-deck-lead-node::after{background:var(--s-olive)}
.s-deck[data-look=deco] .s-deck-matrix .s-deck-spot,.s-deck[data-look=deco] .s-deck-matrix .s-deck-spot[aria-current]{border-radius:0;box-shadow:none;background:none}
.s-deck[data-look=deco] .s-deck-matrix .s-deck-spot::before{content:"";position:absolute;inset:2px;background:var(--s-olive);transform:rotate(45deg)}
.s-deck[data-look=deco] .s-deck-matrix .s-deck-spot[aria-current]::before{background:var(--s-accent-ink,#b89a5a)}
.s-deck[data-look=deco] .s-deck-before h3{border-radius:0;font-family:inherit}
.s-deck[data-look=deco] .s-deck-grid.s-deck-before img{aspect-ratio:4/3}
.s-deck[data-look=deco] .s-deck-points li::before{border-radius:0;transform:rotate(45deg);background:var(--s-olive);opacity:1;width:.38em;height:.38em}
.s-deck[data-look=deco] .s-deck-compare>[aria-current] .s-deck-points li::before,.s-deck[data-look=deco] .s-deck-pricing>[aria-current] .s-deck-points li::before{background:currentColor}
/* a portrait is never cut into a wide band: the team stands in upright frames, a card's picture is a square that keeps the head; a client's mark is left as it is — not tinted, not stretched */
.s-deck[data-look=deco] .s-deck-team img{width:min(72%,230px);aspect-ratio:4/5;border-radius:0;object-position:50% 12%}
.s-deck[data-look=deco] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos) img:not(.s-deck-whole){aspect-ratio:1;max-height:36svh;object-position:50% 14%}
.s-deck[data-look=deco] .s-deck-logos img{aspect-ratio:auto;filter:none}
.s-deck[data-look=deco] .s-deck-steps>*::before{content:none}
/* a part's opening word: two or three words stand in two lines and stay inside the sheet */
.s-deck[data-look=deco] .s-deck-section .s-deck-h{font-size:clamp(84px,18vw,280px);line-height:.92}
@media screen and (max-width:760px){.s-deck[data-look=deco] .s-deck-steps{row-gap:22px}.s-deck[data-look=deco] .s-deck-timeline>*{border-top:0;border-left-color:var(--s-olive);border-left-width:1px}.s-deck[data-look=deco] .s-deck-timeline>*::before{left:-5px;top:3px}.s-deck[data-look=deco] .s-deck-timeline>[aria-current]::before{left:-7px;top:1px}}
/* looks panel, glow, frame, salon, island, glass, deco — the motion counts a card's turn from its number, and since the number is written on the card itself the sixth card and those after it never arrived whole (a faint last logo, a displaced last row, also in the PDF): cards past the fifth come with the fifth; a funnel keeps its numbers, its widths are counted from them */
.s-deck:is([data-look=panel],[data-look=glow],[data-look=frame],[data-look=salon],[data-look=island],[data-look=glass],[data-look=deco]) .s-deck-grid:not(.s-deck-funnel)>:nth-child(n+6){--n:4!important}
/* looks panel, glow, frame, salon, island, glass, deco — on a phone: a mark's label in the right half of a picture opens to the left (it ran out of the slide), and a long address on the last slide is set small enough to stay in one line */
@media screen and (max-width:760px){.s-deck:is([data-look=panel],[data-look=glow],[data-look=frame],[data-look=salon],[data-look=island],[data-look=glass],[data-look=deco]) .s-deck-spots .s-deck-spot b{left:clamp(-10px,(50% - var(--x)) * 9999,24px);translate:clamp(-100%,(50% - var(--x)) * 9999,0%)}.s-deck:is([data-look=panel],[data-look=glow],[data-look=frame],[data-look=salon],[data-look=island],[data-look=glass],[data-look=deco]) .s-deck-slide .s-deck-h:has(.s-deck-copy),.s-deck:is([data-look=panel],[data-look=glow],[data-look=frame],[data-look=salon],[data-look=island],[data-look=glass],[data-look=deco]) .s-deck-slide:last-of-type:not(:first-of-type):not(.s-deck-media):not(.s-deck-section) .s-deck-h{font-size:clamp(16px,6vw,26px);letter-spacing:0}.s-deck:is([data-look=panel],[data-look=glow],[data-look=glass],[data-look=deco]) .s-deck-gallery:not(.s-deck-strip):not(.s-deck-tall):has(>:nth-child(3):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}.s-deck:is([data-look=panel],[data-look=glow],[data-look=glass],[data-look=deco]) .s-deck-gallery:not(.s-deck-strip):not(.s-deck-tall):has(>:nth-child(3):last-child)>:first-child{grid-column:span 2}}
/* look "book" — a workshop's catalogue set like an old book: an ivory page with dark edges, a dropped first letter in
   blackletter, a gold rule with a bead under a statement, the piece on a clean page beside its story, swatches and prices */
.s-deck[data-look=book] .s-deck-slide{box-shadow:inset 8px 0 0 var(--s-edge,#2b211c),inset -8px 0 0 var(--s-edge,#2b211c)}
.s-deck[data-look=book] .s-deck-h{font-weight:500;letter-spacing:0;line-height:1.12;font-size:clamp(28px,3.4vw,52px)}
.s-deck[data-look=book] .s-deck-h::first-letter{font-family:var(--s-font-accent,"UnifrakturCook",serif);font-size:1.3em;color:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-kicker,.s-deck[data-look=book] .s-deck-item-kicker{font-size:clamp(11px,.9vw,13px)!important;letter-spacing:.16em;text-transform:uppercase;opacity:1!important}
.s-deck[data-look=book] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-lead,.s-deck-spots,.s-deck-list))>.s-deck-body{align-items:center;text-align:center}
.s-deck[data-look=book] .s-deck-slide:not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-lead,.s-deck-spots,.s-deck-list)) .s-deck-h::after,.s-deck[data-look=book] .s-deck-media .s-deck-h::after{content:"";display:block;width:180px;height:9px;margin:.55em auto 0;background:radial-gradient(circle,var(--s-gold,#b08d3c) 0 3.5px,transparent 4px) center/9px 9px no-repeat,linear-gradient(var(--s-gold,#b08d3c),var(--s-gold,#b08d3c)) center/100% 2px no-repeat}
.s-deck[data-look=book] .s-deck-slide:not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-lead,.s-deck-spots,.s-deck-list)) .s-deck-p,.s-deck[data-look=book] .s-deck-choice,.s-deck[data-look=book] .s-deck-cap{font-style:italic}
.s-deck[data-look=book] .s-deck-cols img{object-fit:contain;mix-blend-mode:multiply;border-radius:0;max-height:70svh}
.s-deck[data-look=book] .s-deck-p{font-size:clamp(15px,1.35vw,20px)}
.s-deck[data-look=book] .s-deck-media>.s-deck-body{align-items:flex-end;justify-content:center;color:#f4ecdd}
.s-deck[data-look=book] .s-deck-media>.s-deck-body::after{inset:0;background:linear-gradient(90deg,transparent 28%,rgba(12,9,7,.84) 72%)}
.s-deck[data-look=book] .s-deck-plate{display:flex;flex-direction:column;align-items:center;text-align:center;gap:clamp(8px,1.2vw,16px);width:min(42%,480px)}
.s-deck[data-look=book] .s-deck-plate .s-deck-h::first-letter{color:inherit}
.s-deck[data-look=book] .s-deck-plate .s-deck-cap{text-shadow:none}
.s-deck[data-look=book] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>*{padding-top:clamp(12px,1.4vw,20px);border-top:2px solid var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-grid img,.s-deck[data-look=book] .s-deck-gallery img{border-radius:2px}
.s-deck[data-look=book] .s-deck-stat{font-weight:500;color:var(--s-accent-ink,#5a1f1f)}
/* look "book" — every kind in the book's own manner: gold rules instead of boxes, figures in oxblood, the chosen thing on a clean page in a gold frame, a price list with dotted leaders, the last step of a funnel in oxblood; the serif is set a size larger in cards (it reads small) */
.s-deck[data-look=book] .s-deck-sub{font-style:italic;font-size:clamp(16px,1.5vw,22px)}
.s-deck[data-look=book] .s-deck-grid:not(.s-deck-gallery):not(.s-deck-before) h3{font-weight:500;font-size:clamp(19px,1.75vw,26px)}
.s-deck[data-look=book] .s-deck-grid p:not(.s-deck-item-kicker),.s-deck[data-look=book] .s-deck-points{font-size:clamp(15px,1.3vw,19px)}
.s-deck[data-look=book] .s-deck-list{font-size:clamp(18px,1.9vw,28px);gap:.35em}
.s-deck[data-look=book] .s-deck-table{font-size:clamp(16px,1.6vw,23px)}
.s-deck[data-look=book] .s-deck-table th,.s-deck[data-look=book] .s-deck-table td{border-bottom-color:color-mix(in srgb,var(--s-gold,#b08d3c) 55%,transparent)}
.s-deck[data-look=book] .s-deck-table thead th{border-bottom:2px solid var(--s-gold,#b08d3c);opacity:1}
.s-deck[data-look=book] .s-deck-table td:not(:first-child){font-variant-numeric:tabular-nums}
.s-deck[data-look=book] .s-deck-total tbody tr:last-child>*{color:var(--s-accent-ink,#5a1f1f);border-bottom:0}
.s-deck[data-look=book] .s-deck-bar i{border-radius:2px 2px 0 0}
.s-deck[data-look=book] .s-deck-bar:last-child i{background:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-line svg{border-bottom-color:var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-line polyline:first-of-type{stroke:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-legend span:first-child::before{background:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-steps>*{border-top-color:var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-steps>*::before{background:var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-compare>*,.s-deck[data-look=book] .s-deck-pricing>*{border:0;border-top:2px solid var(--s-gold,#b08d3c);border-radius:0;padding:clamp(14px,1.6vw,24px)}
.s-deck[data-look=book] .s-deck-compare>[aria-current],.s-deck[data-look=book] .s-deck-pricing>[aria-current]{background:color-mix(in srgb,var(--s-bg,#efe7d6) 45%,#fff);box-shadow:0 0 0 1px var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-points li{opacity:1}
.s-deck[data-look=book] .s-deck-points li::before{background:var(--s-gold,#b08d3c);opacity:1}
.s-deck[data-look=book] .s-deck-timeline>*{border-top:2px solid var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-timeline>*::before{border-color:var(--s-gold,#b08d3c);background:var(--s-bg,#efe7d6)}
.s-deck[data-look=book] .s-deck-timeline>[aria-current]::before{background:var(--s-accent-ink,#5a1f1f);border-color:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-timeline .s-deck-item-kicker{color:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-funnel>*{border-radius:2px;background:color-mix(in srgb,var(--s-gold,#b08d3c) calc(14% + var(--n,0) * 9%),transparent)}
.s-deck[data-look=book] .s-deck-funnel>:last-child{background:var(--s-accent-ink,#5a1f1f);color:var(--s-bg,#efe7d6)}
.s-deck[data-look=book] .s-deck-funnel>:last-child .s-deck-stat{color:inherit}
.s-deck[data-look=book] .s-deck-case>*{border-top:2px solid var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-faq>*{border-bottom-color:color-mix(in srgb,var(--s-gold,#b08d3c) 60%,transparent)}
.s-deck[data-look=book] .s-deck-faq h3{font-style:italic}
.s-deck[data-look=book] .s-deck-ring circle{stroke:var(--s-gold,#b08d3c);opacity:calc(1 - var(--n,0) * .2)}
.s-deck[data-look=book] .s-deck-ring circle:first-child{stroke:var(--s-accent-ink,#5a1f1f);opacity:1}
.s-deck[data-look=book] .s-deck-shares>*,.s-deck[data-look=book] .s-deck-market>*{border-bottom-color:color-mix(in srgb,var(--s-gold,#b08d3c) 60%,transparent)}
.s-deck[data-look=book] .s-deck-rings circle{fill:color-mix(in srgb,var(--s-gold,#b08d3c) calc(14% + var(--n,0) * 14%),transparent);stroke:var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-rings circle:last-child{fill:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-lead-node{border-color:var(--s-gold,#b08d3c);border-radius:2px;background:color-mix(in srgb,var(--s-bg,#efe7d6) 45%,#fff);box-shadow:0 0 0 3px var(--s-bg,#efe7d6),0 0 0 4px var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-lead-node::after{background:var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-org{border-top:2px solid var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-org>*{border:0;border-radius:0;border-bottom:1px solid color-mix(in srgb,var(--s-gold,#b08d3c) 60%,transparent)}
.s-deck[data-look=book] .s-deck-matrix{border-color:var(--s-gold,#b08d3c);border-radius:2px;background:linear-gradient(var(--s-gold,#b08d3c),var(--s-gold,#b08d3c)) 50% 0/1px 100% no-repeat,linear-gradient(var(--s-gold,#b08d3c),var(--s-gold,#b08d3c)) 0 50%/100% 1px no-repeat,color-mix(in srgb,var(--s-bg,#efe7d6) 45%,#fff)}
.s-deck[data-look=book] .s-deck-matrix .s-deck-spot[aria-current]{background:var(--s-accent-ink,#5a1f1f)}
.s-deck[data-look=book] .s-deck-matrix .s-deck-spot b{font-size:clamp(14px,1.2vw,18px)}
.s-deck[data-look=book] .s-deck-rows>div{padding:.45em 0;border-radius:0;background:none;border-bottom:1px dotted color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=book] .s-deck-rows b{color:var(--s-accent-ink,#5a1f1f);font-size:clamp(17px,1.5vw,22px)}
.s-deck[data-look=book] .s-deck-rows span{font-size:clamp(12px,.95vw,14px);opacity:.9}
.s-deck[data-look=book] .s-deck-before h3{border-radius:2px;background:var(--s-bg,#efe7d6);color:var(--s-ink,#2b211c)}
.s-deck[data-look=book] .s-deck-spot b{font-family:inherit;font-size:15px}
@media screen and (max-width:760px){
.s-deck[data-look=book] .s-deck-timeline>*{border-top:0;border-left:2px solid var(--s-gold,#b08d3c)}
.s-deck[data-look=book] .s-deck-compare>*,.s-deck[data-look=book] .s-deck-pricing>*{padding:10px 12px}
.s-deck[data-look=book] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=book] .s-deck-steps{row-gap:20px}
}
/* look "villa" — classic luxury: the mark alone in a white band above the picture, headings in spaced serif capitals
   beside a hairline, a picture across the top with the words under it and an object standing over the seam, a ribbon of
   large pictures that runs off the slide */
.s-deck[data-look=villa]{--s-deck-band:clamp(76px,12svh,116px)}
.s-deck[data-look=villa] .s-deck-slide:nth-of-type(even):not(.s-deck-media){background:var(--s-card,#eeede8)!important}
.s-deck[data-look=villa] .s-deck-h{font-weight:400;text-transform:uppercase;letter-spacing:.16em;line-height:1.25;font-size:clamp(20px,2.4vw,38px);color:var(--s-muted,#77736a)}
.s-deck[data-look=villa] .s-deck-slide:not(.s-deck-media) .s-deck-h{padding:.5em 0 .5em 1.1em;border-left:1px solid currentColor}
.s-deck[data-look=villa] .s-deck-p,.s-deck[data-look=villa] .s-deck-cap,.s-deck[data-look=villa] .s-deck-grid p{font-weight:300;letter-spacing:.06em;line-height:1.7;color:var(--s-muted,#77736a);font-size:clamp(14px,1.15vw,17px)}
.s-deck[data-look=villa] .s-deck-kicker{font-size:clamp(11px,.9vw,13px);letter-spacing:.2em}
.s-deck[data-look=villa] .s-deck-media>.s-deck-body{padding-top:calc(var(--s-deck-band) + var(--s-deck-x));justify-content:center;align-items:center;text-align:center;color:#fff}
.s-deck[data-look=villa] .s-deck-media>.s-deck-body>img,.s-deck[data-look=villa] .s-deck-media>.s-deck-body>picture>img{top:var(--s-deck-band);height:calc(100% - var(--s-deck-band))}
.s-deck[data-look=villa] .s-deck-media>.s-deck-body::after{inset:var(--s-deck-band) 0 0;background:rgba(40,34,26,.5)}
.s-deck[data-look=villa] .s-deck-slide:first-of-type.s-deck-media>.s-deck-body::after{background:linear-gradient(transparent 62%,rgba(30,26,20,.7))}
.s-deck[data-look=villa] .s-deck-media:has(.s-deck-plate:empty)>.s-deck-body::after{content:none}
.s-deck[data-look=villa] .s-deck-media::after{content:"";position:absolute;z-index:2;top:0;left:0;right:0;height:var(--s-deck-band);background:var(--s-deck-logo,none) center/auto 52% no-repeat,#fff;pointer-events:none}
.s-deck[data-look=villa] .s-deck-plate{display:flex;flex-direction:column;align-items:center;gap:clamp(10px,1.6vw,22px);max-width:560px}
.s-deck[data-look=villa] .s-deck-media .s-deck-h,.s-deck[data-look=villa] .s-deck-media .s-deck-cap{color:#fff;text-shadow:none}
.s-deck[data-look=villa] .s-deck-slide:first-of-type.s-deck-media>.s-deck-body{justify-content:flex-end;padding-bottom:clamp(16px,3svh,32px)}
.s-deck[data-look=villa] .s-deck-cols{display:block}
.s-deck[data-look=villa] .s-deck-slide:has(.s-deck-cols)>.s-deck-body{justify-content:flex-end}
.s-deck[data-look=villa] .s-deck-cols>img,.s-deck[data-look=villa] .s-deck-cols>video{position:absolute;top:0;left:0;width:100%;height:40%;max-height:none;border-radius:0}
.s-deck[data-look=villa] .s-deck-cols>.s-deck-col{max-width:58%;min-height:44svh;justify-content:center}
/* the band across the top is for a scene; a thing shown whole stands beside the words instead, in its tile */
/* the words and the thing are ONE group: each column is as wide as what it holds and the pair stands in the middle — the gap between them is the slide's own step, not whatever is left over */
.s-deck[data-look=villa] .s-deck-cols:has(>img.s-deck-whole){display:grid;grid-template-columns:fit-content(50ch) auto;justify-content:center;align-items:center;gap:clamp(28px,5vw,80px)}
.s-deck[data-look=villa] .s-deck-slide:has(.s-deck-cols>img.s-deck-whole)>.s-deck-body{justify-content:center}
.s-deck[data-look=villa] .s-deck-cols>img.s-deck-whole{position:static;width:auto;max-width:min(100%,46vw);height:auto;max-height:62svh}
.s-deck[data-look=villa] .s-deck-cols:has(>img.s-deck-whole)>.s-deck-col{max-width:none!important;min-height:0}
@media screen and (max-width:760px){.s-deck[data-look=villa] .s-deck-cols:has(>img.s-deck-whole){grid-template-columns:minmax(0,1fr)}.s-deck[data-look=villa] .s-deck-cols>img.s-deck-whole{max-height:34svh}}
.s-deck[data-look=villa] .s-deck-object{top:20%;bottom:auto;width:min(30%,400px);filter:drop-shadow(0 20px 30px rgba(0,0,0,.3))}
.s-deck[data-look=villa] .s-deck-gallery{display:flex;height:min(56svh,520px);gap:clamp(14px,2vw,30px);margin-right:calc(var(--s-deck-x) * -1);overflow:hidden}
.s-deck[data-look=villa] .s-deck-gallery>*{flex:0 0 40%;min-width:0}
.s-deck[data-look=villa] .s-deck-gallery>:first-child{flex-basis:62%}
.s-deck[data-look=villa] .s-deck-gallery img,.s-deck[data-look=villa] .s-deck-grid img{border-radius:0}
.s-deck[data-look=villa] .s-deck-list{display:grid;gap:14px;padding:0;list-style:none;font-size:clamp(12px,1vw,15px);letter-spacing:.14em;text-transform:uppercase}
.s-deck[data-look=villa] .s-deck-list li{padding:.4em 0 .4em 1.2em;border-left:1px solid currentColor}
.s-deck[data-look=villa] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>*{padding-left:1.1em;border-left:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=villa] .s-deck-grid h3{font-family:var(--s-font-heading,inherit);font-weight:400;text-transform:uppercase;letter-spacing:.12em}
.s-deck[data-look=villa] .s-deck-stat{font-weight:400;letter-spacing:.04em;color:var(--s-muted,#77736a)}
/* look "villa" — every kind in the villa's manner: no boxes and no rounded plates, a hairline at the left of each thing, the chosen one on a quiet tint beside a full-strength hairline, a thin ring, spaced capitals for every small label */
.s-deck[data-look=villa] .s-deck-sub{font-weight:300;letter-spacing:.06em;line-height:1.7;color:var(--s-muted,#77736a);font-size:clamp(14px,1.15vw,17px)}
.s-deck[data-look=villa] .s-deck-quote .s-deck-h{max-width:30em;font-size:clamp(22px,2.9vw,44px)}
.s-deck[data-look=villa] .s-deck-points{font-weight:300;letter-spacing:.06em;color:var(--s-muted,#77736a)}
.s-deck[data-look=villa] .s-deck-points li::before{top:.62em;width:.7em;height:1px;border-radius:0;opacity:1}
.s-deck[data-look=villa] .s-deck-compare>*,.s-deck[data-look=villa] .s-deck-pricing>*{border:0;border-left:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:0;padding:clamp(14px,1.6vw,24px) clamp(14px,1.6vw,24px) clamp(14px,1.6vw,24px) 1.3em}
.s-deck[data-look=villa] .s-deck-compare>[aria-current],.s-deck[data-look=villa] .s-deck-pricing>[aria-current]{border-left-color:currentColor;box-shadow:none;background:color-mix(in srgb,currentColor 7%,transparent)}
.s-deck[data-look=villa] .s-deck-timeline>*{border-top-width:1px}
.s-deck[data-look=villa] .s-deck-timeline>*::before{top:-4px;width:7px;height:7px;border:0;background:currentColor}
.s-deck[data-look=villa] .s-deck-timeline>[aria-current]::before{top:-6px;left:-2px;width:11px;height:11px;box-shadow:0 0 0 4px var(--s-bg,#fff),0 0 0 5px currentColor}
.s-deck[data-look=villa] .s-deck-timeline .s-deck-item-kicker{letter-spacing:.2em;font-weight:400}
.s-deck[data-look=villa] .s-deck-funnel>*{border-radius:0;text-transform:uppercase;letter-spacing:.12em}
.s-deck[data-look=villa] .s-deck-funnel .s-deck-stat{letter-spacing:.04em}
.s-deck[data-look=villa] .s-deck-case>*{padding:.2em 0 .2em 1.1em;border-top:0;border-left:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=villa] .s-deck-case>:last-child{border-left-color:currentColor}
.s-deck[data-look=villa] .s-deck-ring circle{stroke-width:5}
.s-deck[data-look=villa] .s-deck-rings circle{stroke-width:1}
.s-deck[data-look=villa] .s-deck-shares .s-deck-stat,.s-deck[data-look=villa] .s-deck-market .s-deck-stat{min-width:3.8em}
.s-deck[data-look=villa] .s-deck-lead-node{border-radius:0;padding-inline:clamp(28px,4vw,60px)}
.s-deck[data-look=villa] .s-deck-org{border-top-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=villa] .s-deck-org>*{border:0;border-radius:0;border-left:1px solid color-mix(in srgb,currentColor 30%,transparent);text-align:left;padding:.4em 0 .4em 1.1em}
.s-deck[data-look=villa] .s-deck-matrix{border-radius:0}
.s-deck[data-look=villa] .s-deck-matrix .s-deck-spot b{letter-spacing:.1em;text-transform:uppercase;font-weight:400;font-size:clamp(11px,.9vw,13px)}
.s-deck[data-look=villa] .s-deck-rows>div{padding:.6em 0;border-radius:0;background:none;border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}
.s-deck[data-look=villa] .s-deck-rows b{font-weight:400;letter-spacing:.04em}
.s-deck[data-look=villa] .s-deck-before h3{border-radius:0;font-family:inherit;font-weight:400;letter-spacing:.2em}
.s-deck[data-look=villa] .s-deck-table thead th{letter-spacing:.2em}
.s-deck[data-look=villa] .s-deck-table{font-weight:300;letter-spacing:.04em;font-size:clamp(14px,1.3vw,19px)}
.s-deck[data-look=villa] .s-deck-table tbody th{text-transform:uppercase;letter-spacing:.12em;font-size:.86em}
.s-deck[data-look=villa] .s-deck-table td:not(:first-child),.s-deck[data-look=villa] .s-deck-table thead th:not(:first-child){text-align:right}
.s-deck[data-look=villa] .s-deck-bar i{border-radius:0}
.s-deck[data-look=villa] .s-deck-spot b{font-weight:400;letter-spacing:.06em}
@media screen and (max-width:760px){
.s-deck[data-look=villa] .s-deck-timeline>*{border-top-width:0;border-left-width:1px}
.s-deck[data-look=villa] .s-deck-timeline>*::before{left:-4px;top:4px}
.s-deck[data-look=villa] .s-deck-timeline>[aria-current]::before{left:-6px;top:2px}
.s-deck[data-look=villa] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=villa] .s-deck-steps{row-gap:20px}
.s-deck[data-look=villa] .s-deck-org{grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck[data-look=villa] .s-deck-cols>img.s-deck-whole{max-width:100%}
.s-deck[data-look=villa] .s-deck-media::after{box-sizing:border-box;padding:calc(var(--s-deck-band) * .24) 12%;background-origin:content-box;background-size:contain,auto}
}
.s-deck[data-look=villa] .s-deck-aside{font-weight:300;letter-spacing:.06em;line-height:1.7;color:var(--s-muted,#77736a)}
.s-deck[data-look=villa] .s-deck-lead-node h3{font-family:var(--s-font-heading,inherit);font-weight:400;text-transform:uppercase;letter-spacing:.12em}
/* look "ember" — a sourcebook on warm plaster: hair-thin capitals set very large, a small word stacked inside the line, a
   book that lies on the wall with its shadow, links one under another, light type only */
.s-deck[data-look=ember] .s-deck-slide{background:radial-gradient(120% 90% at 28% 18%,var(--s-glow,#8d6d50) 0,var(--s-bg,#5e4632) 100%)!important}
.s-deck[data-look=ember] .s-deck-h{font-weight:200;text-transform:uppercase;letter-spacing:-.01em;line-height:.96;font-size:clamp(34px,5.4vw,88px)}
.s-deck[data-look=ember] .s-mark{display:inline-block;width:min-content;margin:0 .4em;vertical-align:middle;font-size:.3em;line-height:1.1;letter-spacing:.06em;font-weight:300}
.s-deck[data-look=ember] .s-deck-kicker{font-size:clamp(11px,.95vw,14px);letter-spacing:.32em;opacity:.95}
.s-deck[data-look=ember] .s-deck-p,.s-deck[data-look=ember] .s-deck-cap,.s-deck[data-look=ember] .s-deck-grid p{font-weight:300;text-transform:uppercase;letter-spacing:.08em;line-height:1.5;font-size:clamp(13px,1.15vw,17px);opacity:.95}
.s-deck[data-look=ember] .s-deck-media>.s-deck-body{justify-content:flex-start;align-items:center;text-align:center;padding-top:14svh;gap:clamp(8px,1.2vw,16px)}
.s-deck[data-look=ember] .s-deck-media>.s-deck-body::after{inset:0;background:rgba(34,22,13,.38)}
.s-deck[data-look=ember] .s-deck-media:has(.s-deck-plate:empty)>.s-deck-body::after{content:none}
.s-deck[data-look=ember] .s-deck-media .s-deck-cap{text-shadow:none}
.s-deck[data-look=ember] .s-deck-section.s-deck-media>.s-deck-body{justify-content:center;padding-top:var(--s-deck-x)}
.s-deck[data-look=ember] .s-deck-cols{grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(24px,6vw,96px)}
.s-deck[data-look=ember] .s-deck-cols img{justify-self:center;width:auto;height:min(70svh,640px);max-height:none;aspect-ratio:3/4;border-radius:2px;box-shadow:16px 22px 44px rgba(0,0,0,.5),5px 0 0 rgba(40,28,18,.9)}
.s-deck[data-look=ember] .s-deck-list{display:grid;gap:.9em;padding:0;margin-top:.6em;list-style:none;font-size:clamp(13px,1.2vw,17px);letter-spacing:.06em;text-transform:uppercase}
.s-deck[data-look=ember] .s-deck-list li{width:max-content;text-decoration:underline;text-underline-offset:6px}
.s-deck[data-look=ember] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>*{padding-top:clamp(12px,1.4vw,20px);border-top:1px solid color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-grid h3{font-weight:300;text-transform:uppercase;letter-spacing:.08em}
.s-deck[data-look=ember] .s-deck-stat{font-weight:200}
.s-deck[data-look=ember] .s-deck-grid img,.s-deck[data-look=ember] .s-deck-gallery img{border-radius:2px}
.s-deck[data-look=ember] .s-deck-slide:first-of-type::after,.s-deck[data-look=ember] .s-deck-slide:last-of-type::after{content:"";position:absolute;z-index:2;top:clamp(18px,2.2vw,30px);left:var(--s-deck-x);width:clamp(84px,9vw,140px);height:clamp(24px,2.6vw,38px);background:var(--s-deck-logo,none) left center/contain no-repeat;pointer-events:none}
/* look "ember" — its own composition for words alone: the heading runs very large across the wall, and the text hangs from a hairline at the lower right, like a caption plate beside a piece */
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,.s-deck-brand,video))>.s-deck-body{justify-content:center;gap:clamp(18px,3vw,44px)}
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,.s-deck-brand,video)) .s-deck-h{font-size:clamp(38px,6.6vw,108px);max-width:none;overflow-wrap:anywhere}
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,.s-deck-brand,video)) .s-deck-h:has(.s-deck-copy),.s-deck[data-look=ember] .s-deck-quote .s-deck-h{font-size:clamp(28px,4.6vw,74px);max-width:22em}
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,.s-deck-brand,video))>.s-deck-body>:is(.s-deck-p,.s-deck-cap,.s-deck-lead){align-self:flex-end;box-sizing:border-box;width:min(100%,560px);max-width:none;padding-top:1.1em;border-top:1px solid color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media)>.s-deck-body>.s-deck-lead{width:min(100%,780px);grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:clamp(18px,3vw,44px)}
.s-deck[data-look=ember] .s-deck-aside{font-weight:300;text-transform:uppercase;letter-spacing:.08em;line-height:1.5;font-size:clamp(12px,1vw,15px);opacity:.8}
.s-deck[data-look=ember] .s-deck-quote .s-deck-cap{opacity:.95}
/* beside a picture the heading is a size smaller — at full size one word stood alone on a line or ran under the picture */
.s-deck[data-look=ember] .s-deck-cols .s-deck-h{font-size:clamp(28px,3.9vw,62px);overflow-wrap:anywhere}
/* a thing shown whole: the heading across the wall, the piece in its tile at the left under it, the words small at the lower right, their foot on the tile's foot */
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole){grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);grid-template-rows:auto auto 1fr auto auto auto auto;column-gap:clamp(24px,4vw,64px);row-gap:clamp(8px,1.2vw,16px);align-items:start}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole)>.s-deck-col{display:contents}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-kicker{grid-area:1/1/2/-1}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-h{grid-area:2/1/3/-1;font-size:clamp(28px,4.6vw,74px);margin-bottom:.25em}
.s-deck[data-look=ember] .s-deck-slide .s-deck-body .s-deck-cols>img.s-deck-whole{grid-area:3/1/8/2;max-height:46svh!important}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-p{grid-area:4/2;padding-top:1.1em;border-top:1px solid color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-aside{grid-area:5/2}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-list{grid-area:6/2}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) .s-deck-note{grid-area:7/2}
/* look "ember" — every kind in its manner: hairlines and thin capitals, no boxes; the chosen thing under a full-strength line on a faint wash of light; a hair-thin ring; a logo keeps its own colours on a light plate */
.s-deck[data-look=ember] .s-deck-sub,.s-deck[data-look=ember] .s-deck-points{font-weight:300;text-transform:uppercase;letter-spacing:.08em;line-height:1.5;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=ember] .s-deck-points li::before{top:.7em;width:.7em;height:1px;border-radius:0;opacity:.8}
.s-deck[data-look=ember] .s-deck-table{font-weight:300;font-size:clamp(14px,1.35vw,20px)}
.s-deck[data-look=ember] .s-deck-table th,.s-deck[data-look=ember] .s-deck-table td{border-bottom-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=ember] .s-deck-table thead th{letter-spacing:.32em;opacity:.95;border-bottom-color:color-mix(in srgb,currentColor 60%,transparent)}
.s-deck[data-look=ember] .s-deck-table tbody th{text-transform:uppercase;letter-spacing:.08em;font-weight:300}
.s-deck[data-look=ember] .s-deck-bar i{border-radius:2px 2px 0 0}
.s-deck[data-look=ember] .s-deck-bar b{font-weight:300}
.s-deck[data-look=ember] .s-deck-compare>*,.s-deck[data-look=ember] .s-deck-pricing>*{border:0;border-top:1px solid color-mix(in srgb,currentColor 45%,transparent);border-radius:0;padding:clamp(14px,1.6vw,22px) clamp(12px,1.4vw,20px)}
.s-deck[data-look=ember] .s-deck-compare>[aria-current],.s-deck[data-look=ember] .s-deck-pricing>[aria-current]{border-top-color:currentColor;box-shadow:none;background:linear-gradient(color-mix(in srgb,currentColor 13%,transparent),transparent)}
.s-deck[data-look=ember] .s-deck-timeline>*{border-top:1px solid color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-timeline>*::before{top:-5px;width:9px;height:9px;border-width:1px;background:var(--s-bg,#5e4632)}
.s-deck[data-look=ember] .s-deck-timeline>[aria-current]::before{background:currentColor}
.s-deck[data-look=ember] .s-deck-timeline .s-deck-item-kicker{letter-spacing:.32em;font-weight:300}
.s-deck[data-look=ember] .s-deck-funnel>*{border-radius:2px;font-weight:300;text-transform:uppercase;letter-spacing:.08em;background:color-mix(in srgb,currentColor calc(9% + var(--n,0) * 6%),transparent)}
.s-deck[data-look=ember] .s-deck-case>*{border-top-color:color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-case>:last-child{border-top-color:currentColor}
.s-deck[data-look=ember] .s-deck-faq>*{border-bottom-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=ember] .s-deck-ring circle{stroke-width:3}
.s-deck[data-look=ember] .s-deck-rings circle{stroke-width:1;fill:color-mix(in srgb,currentColor calc(6% + var(--n,0) * 8%),transparent)}
.s-deck[data-look=ember] .s-deck-rings circle:last-child{fill:currentColor}
.s-deck[data-look=ember] .s-deck-shares>*,.s-deck[data-look=ember] .s-deck-market>*{border-bottom-color:color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=ember] .s-deck-lead-node{border-radius:2px;border-color:color-mix(in srgb,currentColor 60%,transparent)}
.s-deck[data-look=ember] .s-deck-lead-node h3{font-weight:300;text-transform:uppercase;letter-spacing:.08em}
.s-deck[data-look=ember] .s-deck-lead-node::after,.s-deck[data-look=ember] .s-deck-org{border-top-color:color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-lead-node::after{background:color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-org>*{border:0;border-radius:0;padding-block:clamp(6px,1vw,14px)}
.s-deck[data-look=ember] .s-deck-org>*+*{border-left:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=ember] .s-deck-matrix{border-radius:2px}
.s-deck[data-look=ember] .s-deck-matrix .s-deck-spot b{font-weight:300;text-transform:uppercase;letter-spacing:.08em}
.s-deck[data-look=ember] .s-deck-rows>div{padding:.55em 0;border-radius:0;background:none;border-bottom:1px solid color-mix(in srgb,currentColor 30%,transparent)}
.s-deck[data-look=ember] .s-deck-rows b{font-weight:300}
.s-deck[data-look=ember] .s-deck-before h3{border-radius:2px;background:var(--s-ink,#f4ecdf);color:var(--s-bg,#5e4632);font-weight:400}
.s-deck[data-look=ember] .s-deck-logos img{box-sizing:content-box;padding:clamp(10px,1.2vw,16px) clamp(16px,2vw,28px);background:var(--s-ink,#f4ecdf);border-radius:2px}
.s-deck[data-look=ember] .s-deck-icon{background:none;color:inherit;border:1px solid color-mix(in srgb,currentColor 60%,transparent)}
@media screen and (max-width:760px){
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole){grid-template-columns:minmax(0,1fr);grid-template-rows:none}
.s-deck[data-look=ember] .s-deck-cols:has(>img.s-deck-whole) :is(.s-deck-kicker,.s-deck-h,.s-deck-p,.s-deck-aside,.s-deck-list,.s-deck-note),.s-deck[data-look=ember] .s-deck-slide .s-deck-body .s-deck-cols>img.s-deck-whole{grid-area:auto}
.s-deck[data-look=ember] .s-deck-slide .s-deck-body .s-deck-cols>img.s-deck-whole{max-height:40svh!important}
.s-deck[data-look=ember] .s-deck-slide:not(.s-deck-media)>.s-deck-body>.s-deck-lead{grid-template-columns:minmax(0,1fr)}
.s-deck[data-look=ember] .s-deck-timeline>*{border-top:0;border-left:1px solid color-mix(in srgb,currentColor 45%,transparent)}
.s-deck[data-look=ember] .s-deck-timeline>*::before{left:-5px;top:3px}
.s-deck[data-look=ember] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=ember] .s-deck-steps{row-gap:20px}
.s-deck[data-look=ember] .s-deck-org>*+*{border-left:0}
.s-deck[data-look=ember] .s-deck-logos img{padding:8px 14px}
}
/* look "swiss" — a design journal: white, no rules and no cards; a plain grotesque for headings and a serif for text, both
   large; the mark in a small plate that floats over every slide; a menu of parts set huge beside a tall picture */
.s-deck[data-look=swiss]{--s-deck-x:clamp(16px,2vw,28px)}
.s-deck[data-look=swiss] .s-deck-slide>.s-deck-body{justify-content:flex-start;padding-top:clamp(84px,9vw,120px);gap:clamp(20px,3.4vw,52px)}
.s-deck[data-look=swiss] .s-deck-slide::after{content:"";position:absolute;z-index:3;top:14px;left:50%;translate:-50% 0;width:clamp(170px,20vw,300px);height:clamp(40px,4.2vw,56px);border-radius:8px;background:var(--s-deck-logo,none) center/auto 46% no-repeat,rgba(255,255,255,.9);box-shadow:0 6px 24px rgba(0,0,0,.13);pointer-events:none}
.s-deck[data-look=swiss] .s-deck-h{font-weight:400;letter-spacing:-.02em;line-height:1.1;font-size:clamp(28px,3.4vw,52px)}
.s-deck[data-look=swiss] .s-deck-p,.s-deck[data-look=swiss] .s-deck-aside,.s-deck[data-look=swiss] .s-deck-cap{font-family:var(--s-font-accent,Georgia,serif);font-size:clamp(17px,1.75vw,26px);line-height:1.35;max-width:60ch}
.s-deck[data-look=swiss] .s-deck-kicker{letter-spacing:0;text-transform:none;font-size:clamp(13px,1.05vw,15px)}
.s-deck[data-look=swiss] .s-deck-lead{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
.s-deck[data-look=swiss] .s-deck-list{display:grid;gap:0;padding:0;list-style:none;font-size:clamp(26px,3.6vw,56px);line-height:1.2;letter-spacing:-.02em}
.s-deck[data-look=swiss] .s-deck-cols{flex:1;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:clamp(16px,2vw,28px)}
.s-deck[data-look=swiss] .s-deck-cols img,.s-deck[data-look=swiss] .s-deck-gallery img,.s-deck[data-look=swiss] .s-deck-grid img{border-radius:0}
.s-deck[data-look=swiss] .s-deck-cols img{max-height:66svh}
.s-deck[data-look=swiss] .s-deck-gallery{display:flex;height:auto;gap:12px;margin-right:calc(var(--s-deck-x) * -1);overflow:hidden}
.s-deck[data-look=swiss] .s-deck-gallery>*{flex:0 0 26%;min-width:0}
.s-deck[data-look=swiss] .s-deck-gallery img{height:auto;aspect-ratio:1}
.s-deck[data-look=swiss] .s-deck-gallery h3{position:static;margin:10px 0 0;color:inherit;text-shadow:none;font-weight:400;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=swiss] .s-deck-grid h3{font-weight:400}
.s-deck[data-look=swiss] .s-deck-item-kicker{letter-spacing:0!important;text-transform:none;opacity:1!important}
.s-deck[data-look=swiss] .s-deck-stat{font-weight:400}
.s-deck[data-look=swiss] .s-deck-table{font-size:clamp(14px,1.35vw,20px)}
/* a slide of words alone (a cover without a picture, a statement) stands in the middle and large — pinned to the top it was a line over an empty page */
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-lead,.s-deck-list,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-matrix,.s-deck-ring,.s-deck-rings,video))>.s-deck-body{justify-content:center}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-lead,.s-deck-list,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-matrix,.s-deck-ring,.s-deck-rings,video)) .s-deck-h{font-size:clamp(40px,6.4vw,104px);line-height:1.02;letter-spacing:-.03em;max-width:16ch}
.s-deck[data-look=swiss] .s-deck-media>.s-deck-body{justify-content:flex-end;padding-top:var(--s-deck-x)}
/* look "swiss" — the journal's page grid for a document: the heading (with its small line and its note) is the narrow left column, what it heads stands in the wide right one from the top — a table, figures, a list of cards, questions, a text with its aside. No rules anywhere: figures and cards are set as a LIST (the figure or the name at the left in the grotesque, the words at the right in the serif), a table is columns of type */
.s-deck[data-look=swiss] .s-deck-slide>.s-deck-body{padding-bottom:clamp(28px,3vw,44px)}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);grid-template-rows:auto auto auto auto 1fr;column-gap:clamp(16px,2vw,28px);row-gap:clamp(10px,1.4vw,20px);align-content:start;align-items:start}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body>*{grid-column:1}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-grid){grid-column:2;grid-row:1/-1}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body>.s-deck-h{font-size:clamp(26px,3.2vw,48px);line-height:1.08;letter-spacing:-.02em;max-width:none}
.s-deck[data-look=swiss] .s-deck-grid:has(img):not(.s-deck-gallery):not(.s-deck-logos){margin-block:auto}
.s-deck[data-look=swiss] .s-deck-sub{font-family:var(--s-font-accent,Georgia,serif);font-size:clamp(15px,1.35vw,20px);opacity:.7}
.s-deck[data-look=swiss] .s-deck-note{opacity:.55}
.s-deck[data-look=swiss] .s-deck-note::before{content:none}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)),.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq{grid-template-columns:fit-content(44%) minmax(0,1fr)!important;column-gap:clamp(20px,3vw,48px);row-gap:clamp(14px,2.2svh,26px)}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img))>*,.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq>*{display:grid;grid-template-columns:subgrid;grid-column:1/-1;align-items:baseline;row-gap:4px;padding:0;border:0}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img))>*>*,.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq>*>*{grid-column:2;margin:0}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img))>*>:is(.s-deck-icon,.s-deck-item-kicker,.s-deck-stat,h3),.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq>*>h3{grid-column:1}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img))>:has(>.s-deck-stat)>:is(h3,.s-deck-item-kicker){grid-column:2}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)) h3,.s-deck[data-look=swiss] .s-deck-faq h3{font-size:clamp(18px,1.75vw,26px);line-height:1.25;letter-spacing:-.01em}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)) p:not(.s-deck-item-kicker),.s-deck[data-look=swiss] .s-deck-faq p{font-family:var(--s-font-accent,Georgia,serif);font-size:clamp(17px,1.75vw,26px);line-height:1.3;opacity:1}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)) .s-deck-stat{font-size:clamp(40px,5.2vw,84px);line-height:.95;margin:0}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):has(>:nth-child(6)){row-gap:clamp(8px,1.4svh,16px)}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):has(>:nth-child(6)) .s-deck-stat{font-size:clamp(30px,3.6vw,56px)}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):has(>:nth-child(6)) :is(h3,p:not(.s-deck-item-kicker)){font-size:clamp(15px,1.4vw,20px)}
.s-deck[data-look=swiss] .s-deck-icon{margin:0;align-self:center}
.s-deck[data-look=swiss] .s-deck-slide>.s-deck-body>.s-deck-lead{gap:clamp(16px,2vw,28px)}
/* a table: no rules — the row's name in the grotesque, its values in the serif, a small grey heading row; it is as wide as its columns need and starts at the left */
.s-deck[data-look=swiss] .s-deck-table{width:auto;max-width:100%;font-size:clamp(15px,1.6vw,23px);font-variant-numeric:tabular-nums}
.s-deck[data-look=swiss] .s-deck-table th,.s-deck[data-look=swiss] .s-deck-table td{border:0;padding:.36em 1.4em .36em 0;vertical-align:baseline}
.s-deck[data-look=swiss] .s-deck-table tbody th{width:11em}
.s-deck[data-look=swiss] .s-deck-table th,.s-deck[data-look=swiss] .s-deck-table td,.s-deck[data-look=swiss] .s-deck-grid h3{overflow-wrap:break-word}
.s-deck[data-look=swiss] .s-deck-slide>.s-deck-body>.s-deck-table{justify-self:start;align-self:flex-start}
.s-deck[data-look=swiss] .s-deck-table tr>:last-child{padding-right:0}
.s-deck[data-look=swiss] .s-deck-table td{font-family:var(--s-font-accent,Georgia,serif)}
.s-deck[data-look=swiss] .s-deck-table thead th{font-size:.62em;letter-spacing:0;text-transform:none;opacity:.55;vertical-align:bottom;padding-bottom:.9em}
.s-deck[data-look=swiss] .s-deck-total tbody tr:last-child>*{font-weight:600;padding-top:.9em}
/* little matter is set large: a table of a few rows and columns, a list of two or three */
.s-deck[data-look=swiss] .s-deck-table:not(:has(tbody tr:nth-child(5))):not(:has(tr>:nth-child(3))){font-size:clamp(18px,2.3vw,34px)}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):not(:has(>:nth-child(4))) :is(h3,p:not(.s-deck-item-kicker)){font-size:clamp(19px,2.2vw,32px)}
/* a picture shown whole: on the white page its tile cannot be seen, so it takes no room for a tile's edge and starts at the left with its caption; alone on a slide it is as large as the page allows under the mark */
.s-deck[data-look=swiss] .s-deck-grid img.s-deck-whole:not([style*="--s-tile"]),.s-deck[data-look=swiss] .s-deck-cols img.s-deck-whole:not([style*="--s-tile"]){padding:0!important;border-radius:0!important;object-position:0 50%}
.s-deck[data-look=swiss] .s-deck-slide .s-deck-body .s-deck-grid img.s-deck-whole{max-height:50svh}
.s-deck[data-look=swiss] .s-deck-slide.s-deck-media>.s-deck-body>img.s-deck-whole{inset:calc(50% + clamp(18px,2.4svh,30px)) auto auto 50%!important;max-width:calc(100% - 2 * var(--s-deck-x))!important;max-height:calc(100% - clamp(96px,13svh,130px))!important;border-radius:0!important}
.s-deck[data-look=swiss] .s-deck-slide:has(.s-deck-cols>img.s-deck-whole) .s-deck-cols{align-items:stretch}
.s-deck[data-look=swiss] .s-deck-cols:has(>img.s-deck-whole)>.s-deck-col>.s-deck-p{margin-top:auto}
.s-deck[data-look=swiss] .s-deck-cols>img.s-deck-whole{align-self:start}
/* words without a heading are the statement themselves: the serif, large, in the middle of the page */
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-h,.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-lead,.s-deck-list,.s-deck-line,.s-deck-chart,.s-deck-spots)) .s-deck-p{font-size:clamp(24px,3.1vw,48px);line-height:1.18;letter-spacing:-.01em;max-width:30em}
/* every other kind in the journal's manner: no boxes, no lines, no dots — the chosen thing is black and the rest steps back to grey; a funnel is black bars from the left edge; a 2x2 field is only its two axes */
.s-deck[data-look=swiss] .s-deck-grid:is(.s-deck-steps,.s-deck-timeline,.s-deck-compare,.s-deck-pricing,.s-deck-case,.s-deck-groups,.s-deck-funnel),.s-deck[data-look=swiss] .s-deck-chart,.s-deck[data-look=swiss] .s-deck-line,.s-deck[data-look=swiss] .s-deck-matrix,.s-deck[data-look=swiss] .s-deck-spots{margin-block:auto}
.s-deck[data-look=swiss] .s-deck-spots{align-self:flex-start}
.s-deck[data-look=swiss] .s-deck-gallery>*{flex-basis:31%}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-grid){align-self:end}
.s-deck[data-look=swiss] .s-deck-grid h3{font-size:clamp(18px,1.6vw,24px)}
.s-deck[data-look=swiss] .s-deck-grid p:not(.s-deck-item-kicker),.s-deck[data-look=swiss] .s-deck-points{font-family:var(--s-font-accent,Georgia,serif);font-size:clamp(15px,1.35vw,20px);line-height:1.35;opacity:1}
.s-deck[data-look=swiss] .s-deck-steps{counter-reset:s-step;gap:clamp(16px,2vw,28px)}
.s-deck[data-look=swiss] .s-deck-steps>*{counter-increment:s-step;padding:0;border:0}
.s-deck[data-look=swiss] .s-deck-steps>*::before{content:counter(s-step);position:static;display:block;width:auto;height:auto;border-radius:0;background:none;font-size:clamp(40px,5.2vw,84px);line-height:1;letter-spacing:-.03em;opacity:.28;margin-bottom:.18em}
.s-deck[data-look=swiss] .s-deck-timeline{gap:clamp(16px,2vw,28px)}
.s-deck[data-look=swiss] .s-deck-timeline>*{padding:0;border:0;opacity:.4}
.s-deck[data-look=swiss] .s-deck-timeline>[aria-current]{opacity:1}
.s-deck[data-look=swiss] .s-deck-timeline>*::before{content:none}
.s-deck[data-look=swiss] .s-deck-timeline .s-deck-item-kicker{font-size:clamp(26px,3.2vw,48px)!important;line-height:1;letter-spacing:-.02em!important;font-weight:400;margin-bottom:.3em!important}
.s-deck[data-look=swiss] .s-deck-compare>*,.s-deck[data-look=swiss] .s-deck-pricing>*{padding:0;border:0;border-radius:0;opacity:.42}
.s-deck[data-look=swiss] .s-deck-compare>[aria-current],.s-deck[data-look=swiss] .s-deck-pricing>[aria-current]{box-shadow:none;opacity:1}
.s-deck[data-look=swiss] :is(.s-deck-compare,.s-deck-pricing):not(:has(>[aria-current]))>*{opacity:1}
.s-deck[data-look=swiss] :is(.s-deck-compare,.s-deck-pricing) h3{font-size:clamp(20px,2.2vw,32px);letter-spacing:-.02em}
.s-deck[data-look=swiss] .s-deck-pricing .s-deck-stat{font-size:clamp(36px,4.6vw,72px)}
.s-deck[data-look=swiss] .s-deck-points li{padding-left:0;opacity:1}
.s-deck[data-look=swiss] .s-deck-points li::before{content:none}
.s-deck[data-look=swiss] .s-deck-funnel{justify-items:start;gap:6px}
.s-deck[data-look=swiss] .s-deck-funnel>*{justify-content:flex-start;border-radius:0;background:var(--s-ink,#111);color:var(--s-bg,#fff);text-align:left}
.s-deck[data-look=swiss] .s-deck-funnel p{font-family:inherit;opacity:.8}
.s-deck[data-look=swiss] .s-deck-case>*{padding:0;border:0}
.s-deck[data-look=swiss] .s-deck-case>:not(:last-child) .s-deck-stat{opacity:.28}
.s-deck[data-look=swiss] .s-deck-case .s-deck-stat{font-size:clamp(36px,4.6vw,72px)}
.s-deck[data-look=swiss] .s-deck-shares>*,.s-deck[data-look=swiss] .s-deck-market>*{border:0}
.s-deck[data-look=swiss] .s-deck-rings circle{stroke:none}
.s-deck[data-look=swiss] .s-deck-lead-node{align-self:flex-start;text-align:left;padding:0;border:0;border-radius:0;margin-bottom:0}
.s-deck[data-look=swiss] .s-deck-lead-node::after{content:none}
.s-deck[data-look=swiss] .s-deck-lead-node h3{font-size:clamp(26px,3.2vw,48px);font-weight:400;letter-spacing:-.02em}
.s-deck[data-look=swiss] .s-deck-org{padding-top:0;border:0;gap:clamp(16px,2vw,28px)}
.s-deck[data-look=swiss] .s-deck-org>*{text-align:left;padding:0;border:0;border-radius:0}
.s-deck[data-look=swiss] .s-deck-matrix{align-self:flex-start;border:0;border-radius:0;background:linear-gradient(currentColor,currentColor) 50% 0/1px 100% no-repeat,linear-gradient(currentColor,currentColor) 0 50%/100% 1px no-repeat}
.s-deck[data-look=swiss] .s-deck-matrix .s-deck-spot{box-shadow:none;opacity:.4}
.s-deck[data-look=swiss] .s-deck-matrix .s-deck-spot[aria-current]{opacity:1}
.s-deck[data-look=swiss] .s-deck-rows>div{padding:.25em 0;border-radius:0;background:none}
.s-deck[data-look=swiss] .s-deck-rows span{letter-spacing:0;text-transform:none;font-size:clamp(14px,1.2vw,18px)}
.s-deck[data-look=swiss] .s-deck-rows b{font-family:var(--s-font-accent,Georgia,serif);font-weight:400;font-size:clamp(17px,1.75vw,26px)}
.s-deck[data-look=swiss] .s-deck-before h3{position:static;display:block;padding:0;margin:0 0 8px;border-radius:0;background:none;color:inherit;font:inherit;font-size:clamp(18px,1.6vw,24px);letter-spacing:0;text-transform:none}
.s-deck[data-look=swiss] .s-deck-before>*{display:flex;flex-direction:column}
.s-deck[data-look=swiss] .s-deck-before>*>h3{order:-1}
.s-deck[data-look=swiss] .s-deck-bar i{border-radius:0}
.s-deck[data-look=swiss] .s-deck-bar b{font-weight:400}
.s-deck[data-look=swiss] .s-deck-team{text-align:left}
.s-deck[data-look=swiss] .s-deck-team img{width:100%;aspect-ratio:1;border-radius:0;margin:0 0 12px}
@media screen and (max-width:760px){
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body{grid-template-columns:minmax(0,1fr);grid-template-rows:none}
.s-deck[data-look=swiss] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-copy,.s-deck-cols,.s-deck-list,.s-deck-brand,.s-deck-grid img)):has(>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-faq,[class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]))>.s-deck-body>:is(.s-deck-table,.s-deck-lead,.s-deck-grid){grid-column:1;grid-row:auto;margin-top:10px}
.s-deck[data-look=swiss] .s-deck-table{width:100%;font-size:13px}
.s-deck[data-look=swiss] .s-deck-table th,.s-deck[data-look=swiss] .s-deck-table td{padding-right:.9em}
.s-deck[data-look=swiss] .s-deck-timeline{grid-template-columns:repeat(2,minmax(0,1fr))}
.s-deck[data-look=swiss] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=swiss] .s-deck-slide.s-deck-media>.s-deck-body>img.s-deck-whole{max-height:calc(100% - 150px)!important}
.s-deck[data-look=swiss] .s-deck-team img{width:100%}
.s-deck[data-look=swiss] .s-deck-gallery>*{flex-basis:70%}
.s-deck[data-look=swiss] .s-deck-cols:has(>img.s-deck-whole)>.s-deck-col>.s-deck-p{margin-top:0}
.s-deck[data-look=swiss] .s-deck-table tbody th{width:auto}
.s-deck[data-look=swiss] .s-deck-slide .s-deck-grid:has(>*>img):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-before){grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:18px 12px}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):not(:has(.s-deck-stat)),.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq{grid-template-columns:minmax(0,1fr)!important}
.s-deck[data-look=swiss] :is([class="s-deck-grid"],[class="s-deck-grid s-deck-numbered"]):not(:has(img)):not(:has(.s-deck-stat))>*>*,.s-deck[data-look=swiss] .s-deck-grid.s-deck-faq>*>*{grid-column:1}
}
/* look "nordic" — a shop: products shot on white standing on light tiles, bold plain headings set in the middle, tall
   category pictures side by side with a progress rule, marks on a picture with a price tag, two actions on the cover */
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media)>.s-deck-body{align-items:center}
.s-deck[data-look=nordic] .s-deck-h{font-weight:700;letter-spacing:-.02em;line-height:1.1;font-size:clamp(24px,2.8vw,42px);text-align:center}
.s-deck[data-look=nordic] .s-deck-grid{width:100%}
.s-deck[data-look=nordic] .s-deck-slide::after{content:"";position:absolute;z-index:2;top:clamp(14px,2vw,26px);left:0;right:0;height:clamp(22px,2.4vw,34px);background:var(--s-deck-logo,none) center/contain no-repeat;pointer-events:none}
.s-deck[data-look=nordic] .s-deck-media>.s-deck-body{justify-content:flex-end;align-items:flex-start;gap:clamp(8px,1.2vw,16px);padding-bottom:clamp(40px,9svh,90px)}
.s-deck[data-look=nordic] .s-deck-media>.s-deck-body::after{inset:0;background:linear-gradient(90deg,rgba(20,16,12,.55),rgba(20,16,12,.15))}
.s-deck[data-look=nordic] .s-deck-media:has(.s-deck-plate:empty)>.s-deck-body::after{content:none}
.s-deck[data-look=nordic] .s-deck-media .s-deck-kicker{font-family:var(--s-font-accent,Georgia,serif);font-size:clamp(20px,2.6vw,38px);font-weight:400;letter-spacing:0;text-transform:none;opacity:1}
.s-deck[data-look=nordic] .s-deck-media .s-deck-h{font-size:clamp(30px,4vw,60px);text-align:left}
.s-deck[data-look=nordic] .s-deck-list{display:flex;flex-wrap:wrap;gap:14px;padding:0;margin-top:.6em;list-style:none;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=nordic] .s-deck-list li{padding:.85em 1.2em;border:1px solid currentColor}
.s-deck[data-look=nordic] .s-deck-list li::after{content:"→";margin-left:.9em}
.s-deck[data-look=nordic] .s-deck-list li:nth-child(2){background:#fff;border-color:#fff;color:#111}
.s-deck[data-look=nordic] .s-deck-gallery{display:flex;height:auto;gap:8px;margin-right:calc(var(--s-deck-x) * -1);padding-bottom:22px;overflow:hidden;background:linear-gradient(currentColor,currentColor) left bottom/46% 2px no-repeat,linear-gradient(color-mix(in srgb,currentColor 18%,transparent),color-mix(in srgb,currentColor 18%,transparent)) left bottom/100% 1px no-repeat}
.s-deck[data-look=nordic] .s-deck-gallery>*{flex:0 0 23.5%;min-width:0}
.s-deck[data-look=nordic] .s-deck-gallery img{height:auto;aspect-ratio:3/4;border-radius:0}
.s-deck[data-look=nordic] .s-deck-gallery h3{position:static;margin:12px 0 0;color:inherit;text-shadow:none;font-weight:700;font-size:clamp(16px,1.6vw,24px)}
.s-deck[data-look=nordic] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos) img{aspect-ratio:1;object-fit:contain;border-radius:0;filter:brightness(.955);margin-bottom:12px}
.s-deck[data-look=nordic] .s-deck-grid h3{font-weight:400;font-size:clamp(14px,1.15vw,17px);margin-bottom:4px}
.s-deck[data-look=nordic] .s-deck-grid .s-deck-swatches{margin:8px 0}
.s-deck[data-look=nordic] .s-deck-grid .s-deck-swatches li{width:10px;height:10px}
.s-deck[data-look=nordic] .s-deck-meta{font-weight:700;opacity:1}
.s-deck[data-look=nordic] .s-deck-cols img{border-radius:0}
/* look "nordic" — the showroom's manner for a document: one middle axis (words are centred under their centred heading), and everything that is not a picture stands on a light TILE, as the products do — figures, cards, a chosen plan (the black tile), the rows of a table (every other row a tile); a picture shown whole keeps its own white and gets a hairline shop card with its name under it */
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media)>.s-deck-body{text-align:center}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) :is(.s-deck-p,.s-deck-aside,.s-deck-sub){margin-inline:auto}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) .s-deck-note{justify-content:center}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) .s-deck-list{justify-content:center}
.s-deck[data-look=nordic] .s-deck-lead{grid-template-columns:minmax(0,1fr);justify-items:center;gap:clamp(10px,1.4vw,18px);width:100%}
.s-deck[data-look=nordic] .s-deck-aside{opacity:.62}
.s-deck[data-look=nordic] .s-deck-sub{max-width:56ch}
.s-deck[data-look=nordic] .s-deck-chart,.s-deck[data-look=nordic] .s-deck-line,.s-deck[data-look=nordic] .s-deck-cols,.s-deck[data-look=nordic] .s-deck-table{width:100%}
.s-deck[data-look=nordic] .s-deck-cols,.s-deck[data-look=nordic] .s-deck-cols .s-deck-h,.s-deck[data-look=nordic] .s-deck-grid,.s-deck[data-look=nordic] .s-deck-table{text-align:left}
.s-deck[data-look=nordic] .s-deck-cols :is(.s-deck-p,.s-deck-aside){margin-inline:0}
.s-deck[data-look=nordic] .s-deck-cols .s-deck-note,.s-deck[data-look=nordic] .s-deck-cols .s-deck-list{justify-content:flex-start}
.s-deck[data-look=nordic] .s-deck-cols .s-deck-h{font-size:clamp(26px,3.2vw,48px)}
/* words alone are a statement: larger, in the middle */
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,video)) .s-deck-h{font-size:clamp(32px,4.6vw,72px);line-height:1.05;letter-spacing:-.03em;max-width:17em}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,video)) .s-deck-p{font-size:clamp(18px,1.9vw,28px);line-height:1.4;max-width:44ch}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media):not(:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-spots,.s-deck-list,.s-deck-matrix,.s-deck-ring,.s-deck-rings,video)) .s-deck-aside{font-size:clamp(14px,1.25vw,18px);max-width:52ch}
.s-deck[data-look=nordic] .s-deck-quote .s-deck-h{font-size:clamp(28px,3.8vw,60px)}
/* tiles */
.s-deck[data-look=nordic] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps){gap:clamp(8px,1vw,14px)}
.s-deck[data-look=nordic] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>:not(:has(>img)),.s-deck[data-look=nordic] .s-deck-org>*{padding:clamp(18px,2.2vw,32px) clamp(14px,1.8vw,26px);border:0;border-radius:0;background:color-mix(in srgb,currentColor 5%,transparent);text-align:center}
.s-deck[data-look=nordic] .s-deck-grid>:not(:has(>img)) h3{font-weight:700;font-size:clamp(16px,1.5vw,22px);margin-bottom:6px}
.s-deck[data-look=nordic] .s-deck-grid>:not(:has(>img)) .s-deck-icon{margin-inline:auto}
.s-deck[data-look=nordic] .s-deck-stat{font-weight:700;letter-spacing:-.03em}
.s-deck[data-look=nordic] .s-deck-compare>[aria-current],.s-deck[data-look=nordic] .s-deck-pricing>[aria-current],.s-deck[data-look=nordic] .s-deck-case>:last-child,.s-deck[data-look=nordic] .s-deck-funnel>:last-child,.s-deck[data-look=nordic] .s-deck-lead-node{background:var(--s-ink,#161616)!important;color:var(--s-bg,#fff);box-shadow:none}
.s-deck[data-look=nordic] .s-deck-logos{justify-content:center}
.s-deck[data-look=nordic] .s-deck-grid.s-deck-team{text-align:center}
/* a list on a white slide is a menu, not two actions: plain lines in the middle */
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) .s-deck-list{flex-direction:column;align-items:center;gap:.25em;margin-top:0;font-size:clamp(18px,1.9vw,28px)}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) .s-deck-list li{padding:0;border:0;background:none;color:inherit}
.s-deck[data-look=nordic] .s-deck-slide:not(.s-deck-media) .s-deck-list li::after{content:none}
.s-deck[data-look=nordic] .s-deck-cols .s-deck-list{align-items:flex-start}
.s-deck[data-look=nordic] .s-deck-points{text-align:center}
.s-deck[data-look=nordic] .s-deck-points li{padding-left:0}
.s-deck[data-look=nordic] .s-deck-points li::before{content:none}
.s-deck[data-look=nordic] .s-deck-rows{text-align:left}
.s-deck[data-look=nordic] .s-deck-rows>div{border-radius:0;background:var(--s-bg,#fff)}
.s-deck[data-look=nordic] .s-deck-lead-node{border:0;border-radius:0}
.s-deck[data-look=nordic] .s-deck-org{gap:clamp(8px,1vw,14px);border-top-color:color-mix(in srgb,currentColor 18%,transparent)}
.s-deck[data-look=nordic] .s-deck-funnel>*{border-radius:0}
.s-deck[data-look=nordic] .s-deck-funnel>:last-child p{opacity:.8}
.s-deck[data-look=nordic] .s-deck-matrix{border-radius:0;border:0;background:linear-gradient(var(--s-bg,#fff),var(--s-bg,#fff)) 50% 0/2px 100% no-repeat,linear-gradient(var(--s-bg,#fff),var(--s-bg,#fff)) 0 50%/100% 2px no-repeat,color-mix(in srgb,currentColor 5%,transparent)}
.s-deck[data-look=nordic] .s-deck-before h3{border-radius:0}
.s-deck[data-look=nordic] .s-deck-bar i{border-radius:0}
/* the progress rule of the category ribbon serves a road and a plan: a hairline, heavy up to where we are */
.s-deck[data-look=nordic] .s-deck-timeline>*,.s-deck[data-look=nordic] .s-deck-steps>*{border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)}
.s-deck[data-look=nordic] .s-deck-timeline>*::before,.s-deck[data-look=nordic] .s-deck-steps>*::before{content:none}
.s-deck[data-look=nordic] .s-deck-timeline>[aria-current],.s-deck[data-look=nordic] .s-deck-timeline>:has(~[aria-current]),.s-deck[data-look=nordic] .s-deck-steps>:first-child{border-top:2px solid currentColor}
.s-deck[data-look=nordic] .s-deck-timeline h3,.s-deck[data-look=nordic] .s-deck-steps h3{font-weight:700;font-size:clamp(16px,1.5vw,22px)}
/* a table: every other row on a tile, no lines */
.s-deck[data-look=nordic] .s-deck-table{max-width:1080px;font-size:clamp(14px,1.4vw,20px);font-variant-numeric:tabular-nums}
.s-deck[data-look=nordic] .s-deck-table th,.s-deck[data-look=nordic] .s-deck-table td{border:0;padding:.72em 1.1em}
.s-deck[data-look=nordic] .s-deck-table tbody tr:nth-child(odd)>*{background:color-mix(in srgb,currentColor 5%,transparent)}
.s-deck[data-look=nordic] .s-deck-table thead th{font-weight:700;opacity:1;letter-spacing:.06em}
.s-deck[data-look=nordic] .s-deck-table tbody th{font-weight:600}
/* a thing shown whole: a shop card — the thing on its own white inside a hairline, its name under it */
.s-deck[data-look=nordic] .s-deck-grid>:has(>img.s-deck-whole){padding:0 0 clamp(12px,1.4vw,18px);border:1px solid color-mix(in srgb,currentColor 12%,transparent)}
.s-deck[data-look=nordic] .s-deck-grid>:has(>img.s-deck-whole)>:not(img){margin-inline:clamp(12px,1.4vw,18px)}
.s-deck[data-look=nordic] .s-deck-grid>:has(>img.s-deck-whole) h3{font-weight:700}
.s-deck[data-look=nordic] .s-deck-slide .s-deck-body .s-deck-grid img.s-deck-whole{max-height:46svh;margin-bottom:12px!important}
.s-deck[data-look=nordic] .s-deck-grid:has(>*>img.s-deck-whole){gap:clamp(8px,1vw,14px)}
@media screen and (max-width:760px){
.s-deck[data-look=nordic] .s-deck-timeline>*{border-top:0;border-left:1px solid color-mix(in srgb,currentColor 18%,transparent)}
.s-deck[data-look=nordic] .s-deck-timeline>[aria-current],.s-deck[data-look=nordic] .s-deck-timeline>:has(~[aria-current]){border-top:0;border-left:2px solid currentColor}
.s-deck[data-look=nordic] .s-deck-steps{row-gap:20px}
.s-deck[data-look=nordic] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=nordic] .s-deck-slide .s-deck-grid:has(>*>img.s-deck-whole){grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:8px}
.s-deck[data-look=nordic] .s-deck-table{font-size:12.5px;table-layout:auto}
.s-deck[data-look=nordic] .s-deck-table th,.s-deck[data-look=nordic] .s-deck-table td{padding:.6em .35em;overflow-wrap:anywhere}
.s-deck[data-look=nordic] .s-deck-table thead th{letter-spacing:0}
.s-deck[data-look=nordic] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>:not(:has(>img)){padding:14px 12px}
}
/* look "gloss" — a glossy campaign: the mark in a white band and one line in a black band above every slide, the picture
   under them edge to edge, a slogan in a formal script over it, a part's opening slide in plain capitals with two actions */
.s-deck[data-look=gloss]{--s-deck-band:clamp(48px,8svh,70px)}
.s-deck[data-look=gloss] .s-deck-slide::after{content:"";position:absolute;z-index:3;top:0;left:0;right:0;height:var(--s-deck-band);background:var(--s-deck-logo,none) center/auto 44% no-repeat,#fff;pointer-events:none}
/* (the black line under the mark was a shop's promo bar in the reference — not a part of the look; taken out, owner 2026-10-09) */
.s-deck[data-look=gloss] .s-deck-slide>.s-deck-body{padding-top:calc(var(--s-deck-band) + clamp(24px,4vw,56px));align-items:center;text-align:center}
.s-deck[data-look=gloss] .s-deck-media>.s-deck-body>img,.s-deck[data-look=gloss] .s-deck-media>.s-deck-body>picture>img{top:var(--s-deck-band);height:calc(100% - var(--s-deck-band))}
.s-deck[data-look=gloss] .s-deck-media>.s-deck-body{justify-content:center;color:#fff}
.s-deck[data-look=gloss] .s-deck-media>.s-deck-body::after{inset:var(--s-deck-band) 0 0;background:rgba(0,0,0,.2)}
.s-deck[data-look=gloss] .s-deck-media:has(.s-deck-plate:empty)>.s-deck-body::after{content:none}
.s-deck[data-look=gloss] .s-deck-plate{display:flex;flex-direction:column;align-items:center;gap:clamp(12px,2vw,26px)}
.s-deck[data-look=gloss] .s-deck-h{font-weight:400;letter-spacing:0;line-height:1;font-size:clamp(54px,9.5vw,170px)}
.s-deck[data-look=gloss] .s-deck-slide:has(.s-deck-grid,.s-deck-table,.s-deck-cols,.s-deck-line,.s-deck-chart,.s-deck-lead,.s-deck-spots,.s-deck-list) .s-deck-h,.s-deck[data-look=gloss] .s-deck-section .s-deck-h{font-family:var(--s-font-body,inherit);text-transform:uppercase;letter-spacing:.02em;font-size:clamp(26px,3.6vw,56px)}
.s-deck[data-look=gloss] .s-deck-section.s-deck-media>.s-deck-body{justify-content:flex-end;padding-bottom:clamp(30px,7svh,70px)}
.s-deck[data-look=gloss] .s-deck-section.s-deck-media .s-deck-h{font-size:clamp(34px,5vw,80px)}
.s-deck[data-look=gloss] .s-deck-media .s-deck-cap{text-shadow:none}
.s-deck[data-look=gloss] .s-deck-kicker{letter-spacing:.2em}
.s-deck[data-look=gloss] .s-deck-list{display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(12px,2.4vw,34px);padding:0;list-style:none;font-size:clamp(12px,1.05vw,15px);font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.s-deck[data-look=gloss] .s-deck-list li{min-width:11em;padding:.95em 1.8em;border:1px solid currentColor}
.s-deck[data-look=gloss] .s-deck-grid{width:100%;text-align:left}
.s-deck[data-look=gloss] .s-deck-grid img,.s-deck[data-look=gloss] .s-deck-gallery img,.s-deck[data-look=gloss] .s-deck-cols img{border-radius:0}
.s-deck[data-look=gloss] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos) img{aspect-ratio:1;max-height:42svh;object-fit:contain;background:#f6f6f6}
.s-deck[data-look=gloss] .s-deck-grid h3{text-transform:uppercase;letter-spacing:.06em;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=gloss] .s-deck-stat{font-family:var(--s-font-body,inherit);font-weight:300}
.s-deck[data-look=gloss] .s-deck-cols{width:100%;text-align:left}
/* look "gloss" — every kind in the campaign's manner: all on the middle axis, plain spaced capitals for names, and the look's one device for a thing that is not a picture — the outlined plate of its two actions (a hairline rectangle), the chosen one filled black */
.s-deck[data-look=gloss] .s-deck-slide:has(.s-deck-matrix,.s-deck-ring,.s-deck-rings,.s-deck-lead-node,video) .s-deck-h{font-family:var(--s-font-body,inherit);text-transform:uppercase;letter-spacing:.02em;font-size:clamp(26px,3.6vw,56px)}
.s-deck[data-look=gloss] .s-deck-chart,.s-deck[data-look=gloss] .s-deck-line,.s-deck[data-look=gloss] .s-deck-table{width:100%}
.s-deck[data-look=gloss] .s-deck-chart{max-width:900px}
.s-deck[data-look=gloss] .s-deck-sub,.s-deck[data-look=gloss] .s-deck-slide:not(.s-deck-media) .s-deck-p,.s-deck[data-look=gloss] .s-deck-slide:not(.s-deck-media) .s-deck-aside{margin-inline:auto}
.s-deck[data-look=gloss] .s-deck-cols :is(.s-deck-p,.s-deck-aside){margin-inline:0}
.s-deck[data-look=gloss] .s-deck-note{justify-content:center}
.s-deck[data-look=gloss] .s-deck-cols .s-deck-note{justify-content:flex-start}
.s-deck[data-look=gloss] .s-deck-lead{grid-template-columns:minmax(0,1fr);justify-items:center;gap:clamp(10px,1.4vw,18px);width:100%}
.s-deck[data-look=gloss] .s-deck-aside{opacity:.62}
/* a list on a white slide is a menu in spaced capitals, one under another — the two outlined actions belong to a part's opening picture */
.s-deck[data-look=gloss] .s-deck-slide:not(.s-deck-media) .s-deck-list{flex-direction:column;align-items:center;gap:.9em;font-size:clamp(13px,1.2vw,17px);font-weight:400;letter-spacing:.2em}
.s-deck[data-look=gloss] .s-deck-slide:not(.s-deck-media) .s-deck-list li{min-width:0;padding:0;border:0}
.s-deck[data-look=gloss] .s-deck-cols .s-deck-list{align-items:flex-start}
/* figures and cards stand in the middle of their columns */
.s-deck[data-look=gloss] .s-deck-grid:where(:not(.s-deck-flat)):not(.s-deck-gallery):not(.s-deck-team):not(.s-deck-logos):not(.s-deck-steps)>:not(:has(>img)){text-align:center}
.s-deck[data-look=gloss] .s-deck-grid>:not(:has(>img)) .s-deck-icon{margin-inline:auto}
.s-deck[data-look=gloss] .s-deck-grid p:not(.s-deck-item-kicker){font-size:clamp(14px,1.2vw,18px)}
.s-deck[data-look=gloss] .s-deck-item-kicker{letter-spacing:.2em}
.s-deck[data-look=gloss] .s-deck-compare>*,.s-deck[data-look=gloss] .s-deck-pricing>*,.s-deck[data-look=gloss] .s-deck-org>*,.s-deck[data-look=gloss] .s-deck-lead-node,.s-deck[data-look=gloss] .s-deck-funnel>*{border:1px solid currentColor;border-radius:0;background:none}
.s-deck[data-look=gloss] .s-deck-compare>*,.s-deck[data-look=gloss] .s-deck-pricing>*{padding:clamp(20px,2.4vw,36px) clamp(16px,2vw,28px)}
.s-deck[data-look=gloss] .s-deck-compare>[aria-current],.s-deck[data-look=gloss] .s-deck-pricing>[aria-current],.s-deck[data-look=gloss] .s-deck-lead-node,.s-deck[data-look=gloss] .s-deck-funnel>:last-child{background:var(--s-ink,#0a0a0a);color:var(--s-bg,#fff);border-color:var(--s-ink,#0a0a0a);box-shadow:none}
.s-deck[data-look=gloss] .s-deck-lead-node h3{font-weight:600;text-transform:uppercase;letter-spacing:.06em;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=gloss] .s-deck-points{text-align:center;font-size:clamp(13px,1.1vw,16px)}
.s-deck[data-look=gloss] .s-deck-points li{padding-left:0}
.s-deck[data-look=gloss] .s-deck-points li::before{content:none}
.s-deck[data-look=gloss] .s-deck-funnel{gap:0}
.s-deck[data-look=gloss] .s-deck-funnel>*+*{border-top:0}
.s-deck[data-look=gloss] .s-deck-funnel h3{font-weight:400}
.s-deck[data-look=gloss] .s-deck-timeline>*,.s-deck[data-look=gloss] .s-deck-steps>*{border-top-width:1px;border-top-color:currentColor;text-align:left}
.s-deck[data-look=gloss] .s-deck-timeline>*::before{top:-5px;width:9px;height:9px;border-width:1px}
.s-deck[data-look=gloss] .s-deck-timeline .s-deck-item-kicker{font-weight:400}
.s-deck[data-look=gloss] .s-deck-case>*{text-align:center;padding-top:clamp(16px,2vw,28px)}
.s-deck[data-look=gloss] .s-deck-faq,.s-deck[data-look=gloss] .s-deck-shares,.s-deck[data-look=gloss] .s-deck-market{text-align:left}
.s-deck[data-look=gloss] .s-deck-ring circle{stroke-width:6}
.s-deck[data-look=gloss] .s-deck-matrix{border-radius:0;border-color:currentColor;text-align:left}
.s-deck[data-look=gloss] .s-deck-matrix .s-deck-spot b{font-weight:600;letter-spacing:.06em;text-transform:uppercase;font-size:clamp(11px,.9vw,13px)}
.s-deck[data-look=gloss] .s-deck-rows>div{padding:.6em 0;border-radius:0;background:none;border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}
.s-deck[data-look=gloss] .s-deck-rows b{font-weight:300;font-size:clamp(17px,1.6vw,24px)}
.s-deck[data-look=gloss] .s-deck-before h3{border-radius:0;letter-spacing:.2em}
.s-deck[data-look=gloss] .s-deck-before p{text-align:left}
.s-deck[data-look=gloss] .s-deck-bar i{border-radius:0}
.s-deck[data-look=gloss] .s-deck-bar b{font-weight:300}
.s-deck[data-look=gloss] .s-deck-table{max-width:1080px;table-layout:fixed;font-weight:300;font-size:clamp(14px,1.4vw,20px)}
.s-deck[data-look=gloss] .s-deck-table th,.s-deck[data-look=gloss] .s-deck-table td{text-align:center;padding:.8em .6em}
.s-deck[data-look=gloss] .s-deck-table tr>:first-child{text-align:left;padding-left:0}
.s-deck[data-look=gloss] .s-deck-table thead th{letter-spacing:.2em;opacity:1;border-bottom-color:currentColor}
.s-deck[data-look=gloss] .s-deck-table tbody th{font-weight:600;text-transform:uppercase;letter-spacing:.06em;font-size:.82em}
.s-deck[data-look=gloss] .s-deck-team{text-align:center}
.s-deck[data-look=gloss] .s-deck-logos{justify-content:center}
@media screen and (max-width:760px){
.s-deck[data-look=gloss] .s-deck-timeline>*{border-top-width:0;border-left:1px solid currentColor}
.s-deck[data-look=gloss] .s-deck-timeline>*::before{left:-5px;top:3px}
.s-deck[data-look=gloss] .s-deck-steps{row-gap:20px}
.s-deck[data-look=gloss] .s-deck-grid.s-deck-before.s-deck-flat{grid-template-columns:minmax(0,1fr);grid-auto-flow:row;grid-auto-columns:auto;overflow:visible;gap:14px}
.s-deck[data-look=gloss] .s-deck-table{font-size:12.5px}
.s-deck[data-look=gloss] .s-deck-table th,.s-deck[data-look=gloss] .s-deck-table td{padding:.6em .3em;overflow-wrap:anywhere}
.s-deck[data-look=gloss] .s-deck-table thead th{letter-spacing:.04em}
.s-deck[data-look=gloss] .s-deck-table tbody th{letter-spacing:0;font-size:.8em}
.s-deck[data-look=gloss] .s-deck-table tr>:first-child{width:34%}
.s-deck[data-look=gloss] .s-deck-compare>*,.s-deck[data-look=gloss] .s-deck-pricing>*{padding:12px 14px}
}
@media screen and (max-width:760px){
.s-deck[data-look=deco] .s-deck-side,.s-deck[data-look=villa] .s-deck-object{display:none}
.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-side) .s-deck-grid,.s-deck[data-look=deco] .s-deck-slide:has(.s-deck-side) .s-deck-h,.s-deck[data-look=villa] .s-deck-cols>.s-deck-col{max-width:none}
.s-deck[data-look=deco] .s-deck-section>.s-deck-body::before,.s-deck[data-look=deco] .s-deck-section .s-deck-object{left:8%}
.s-deck[data-look=deco] .s-deck-section .s-deck-h{font-size:clamp(40px,15.5vw,84px)}
.s-deck[data-look=deco] .s-deck-section>.s-deck-body{justify-content:flex-start;padding-top:13svh}
.s-deck[data-look=deco] .s-deck-section .s-deck-object{left:50%;translate:-50% 0;height:66%;bottom:9%}
.s-deck[data-look=deco] .s-deck-section>.s-deck-body::before{left:50%;translate:-50% 0;width:46%;height:52%;bottom:16%}
.s-deck[data-look=ember] .s-deck-cols,.s-deck[data-look=swiss] .s-deck-cols,.s-deck[data-look=swiss] .s-deck-lead{grid-template-columns:1fr}
.s-deck[data-look=ember] .s-deck-cols img{height:38svh}
.s-deck[data-look=swiss] .s-deck-cols img{max-height:36svh}
.s-deck[data-look=swiss] .s-deck-gallery>*,.s-deck[data-look=villa] .s-deck-gallery>*{flex-basis:70%}
.s-deck[data-look=nordic] .s-deck-gallery>*{flex-basis:44%}
/* many pictures on a phone: three in a row, lower rows */
@media screen and (max-width:700px){.s-deck .s-deck-gallery:has(>:nth-child(7)):not(.s-deck-strip){grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:14svh;gap:6px}.s-deck .s-deck-gallery:has(>:nth-child(7)) h3{display:none}}
.s-deck[data-look=book] .s-deck-plate{width:auto}
.s-deck[data-look=book] .s-deck-media>.s-deck-body{align-items:center}
}
/* a suggested slide's mark (the preview only); the slide itself is left out of the PDF below and of the published file */
.s-deck-suggested{position:absolute;z-index:6;top:14px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:#111;color:#fff;font:500 12px/1.2 system-ui,sans-serif;white-space:nowrap;pointer-events:none}
@media print{.s-deck .s-deck-slide[data-suggested]{display:none!important}}
.s-deck.s-deck-still .s-deck-slide[data-suggested]{display:none!important}
/* the PDF: one slide a page, as it stands — no motion, no controls; a film prints its first scene */
/* a ribbon of pictures that runs off the slide's edge (swiss, nordic, villa): on the web it is pulled sideways — no card is out of reach; in the PDF, the PowerPoint file and every static frame all its cards stand inside the slide */
.s-deck:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall){overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;scrollbar-width:none}
.s-deck:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall)>*{scroll-snap-align:start}
.s-deck-still:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall){margin-right:0;overflow:hidden}
.s-deck-still:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall)>*{flex:1 1 0}
@media print{
.s-deck:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall){margin-right:0;overflow:hidden}
.s-deck:is([data-look=swiss],[data-look=nordic],[data-look=villa]) .s-deck-gallery:not(.s-deck-tall)>*{flex:1 1 0}
}
/* The PDF is the FINAL frame of every slide, as the wide screen shows it (owner, 2026-10-09: the PDF must work like a Swiss watch). Chrome sizes a print page for media queries by the default paper, not by @page — so every phone rule in this file is "screen and (max-width…)", or the PDF comes out in the phone layout. */
@media print{
@page{size:1440px 810px;margin:0}
html,body{margin:0!important;background:var(--s-bg,#fff)}
.s-deck,.s-deck *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.s-deck{height:auto!important}
.s-deck .s-deck-slide{--q:1!important;--k:0!important}
.s-deck>.s-deck-stage{position:static!important;display:block!important;height:auto!important;overflow:visible!important}
.s-deck .s-deck-slide{position:relative!important;display:grid!important;width:1440px!important;height:810px!important;min-height:0!important;opacity:1!important;visibility:visible!important;transform:none!important;filter:none!important;clip-path:none!important;border-radius:0!important;box-shadow:none!important;break-after:page;break-inside:avoid}
.s-deck .s-deck-slide>.s-deck-body{transform:none!important;filter:none!important;min-height:0!important}
.s-deck .s-deck-slide [style*=opacity]{opacity:1!important}
.s-deck .s-deck-slide [style*=transform]{transform:none!important}
.s-deck .s-deck-slide>.s-deck-body>img,.s-deck .s-deck-slide>.s-deck-body>video{transform:none!important}
.s-deck-dots,.s-deck-sound,.s-deck-save,.s-reel-bars,.s-deck-copy-mark,.s-deck-copy-open,.s-deck [data-slot-empty]{display:none!important}
.s-reel .s-reel-scene:first-of-type{opacity:1!important;clip-path:none!important}
.s-reel .s-reel-scene:first-of-type img,.s-reel .s-reel-scene:first-of-type strong i,.s-reel .s-reel-scene:first-of-type em{transform:none!important;opacity:1!important}
.s-reel .s-reel-scene:not(:first-of-type){display:none!important}
}
/* PowerPoint (deck-runtime.ts, savePptx): the PDF's final frame, said by a class — the export lays the deck out once more in a hidden frame 1440 px wide and measures it there. The print rules above, word for word, under .s-deck-still; keep the two alike. */
.s-deck-still,.s-deck-still *,.s-deck-still *::before,.s-deck-still *::after{transition:none!important;animation:none!important}
.s-deck.s-deck-still{height:auto!important}
.s-deck-still .s-deck-slide{--q:1!important;--k:0!important}
.s-deck-still>.s-deck-stage{position:static!important;display:block!important;height:auto!important;overflow:visible!important}
.s-deck-still .s-deck-slide{position:relative!important;display:grid!important;width:var(--s-still-w,1440px)!important;height:var(--s-still-h,810px)!important;min-height:0!important;opacity:1!important;visibility:visible!important;transform:none!important;filter:none!important;clip-path:none!important;border-radius:0!important;box-shadow:none!important;}
.s-deck-still .s-deck-slide>.s-deck-body{transform:none!important;filter:none!important;min-height:0!important}
.s-deck-still .s-deck-slide [style*=opacity]{opacity:1!important}
.s-deck-still .s-deck-slide [style*=transform]{transform:none!important}
.s-deck-still .s-deck-slide>.s-deck-body>img,.s-deck-still .s-deck-slide>.s-deck-body>video{transform:none!important}
.s-deck-still .s-deck-dots,.s-deck-still .s-deck-sound,.s-deck-still .s-deck-save,.s-deck-still .s-reel-bars,.s-deck-still .s-deck-copy-mark,.s-deck-still .s-deck-copy-open{display:none!important}
.s-deck-still .s-reel .s-reel-scene:first-of-type{opacity:1!important;clip-path:none!important}
.s-deck-still .s-reel .s-reel-scene:first-of-type img,.s-deck-still .s-reel .s-reel-scene:first-of-type strong i,.s-deck-still .s-reel .s-reel-scene:first-of-type em{transform:none!important;opacity:1!important}
.s-deck-still .s-reel .s-reel-scene:not(:first-of-type){display:none!important}
`;
