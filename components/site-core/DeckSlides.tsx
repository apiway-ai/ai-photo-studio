/**
 * The slides of a deck, drawn from DATA — the ONE place a slide's markup is written. DeckSection.tsx draws an app's
 * own slides through it (texts and pictures are the editor's slots); a template's sample and the templates' catalogue
 * draw plain data through it (`plainDeckSource`). A new kind of slide is added here and nowhere else.
 *
 * Only relative imports: Apiway's own pages import this file by path, where the app's `@/…` aliases do not exist.
 */
import { Fragment, type CSSProperties, type ElementType, type ReactNode } from "react";

import { DeckChart, DeckCopy, DeckIcon, DeckLine, DeckReel, DeckSlide } from "./Deck";

type Rec = Record<string, unknown>;
export type DeckTextOpts = { as?: ElementType; className?: string; mark?: string };
export type DeckImageOpts = { eager?: boolean; placeholder?: boolean; className?: string };
/** Where a slide's words and pictures come from: the editor's slots (DeckSection) or plain data (a sample). */
export type DeckSource = {
  /** The text at `k` ("slides.3.title") as an element, or null when it is empty. */
  text: (k: string, o?: DeckTextOpts) => ReactNode;
  /** The picture at `k` as the `<img>` itself, or null. */
  image: (k: string, o?: DeckImageOpts) => ReactNode;
  /** Attributes of a card of a list (the editor moves, copies and deletes it). */
  item: (k: string, index: number) => Record<string, string>;
  t: (s: string) => string;
};

/** A text as written; a number written as a number (a cell, a figure) is its text. */
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "");
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : Number(v) || 0);
/** The number inside a written value: "45%" is 45, "$1,200" is 1200. */
const amount = (v: unknown) => (typeof v === "number" ? v : parseFloat(str(v).replace(/[^\d.-]/g, "")) || 0);
/** A cell that is a figure (or an empty mark): "1,150", "$6,400", "46%", "−12", "—". */
const isFigure = (v: unknown) => /^\s*(?:[—–-]|[+\-−–(]?\s*[$€£₽¥]?\s*\d[\d\s.,]*\s*(?:%|[kmb]|[$€£₽¥])?\)?)?\s*$/i.test(str(v));
const srcOf = (v: unknown) => (typeof v === "string" ? v : str((v as Rec | undefined)?.src));

/** A deck picture's class and style: `whole` stands whole in a tile (or bare), `focus` moves the crop. */
export function deckImageLook(v: { whole?: unknown; ground?: unknown; focus?: unknown }, className?: string): { className?: string; style?: CSSProperties } {
  if (v.whole)
    return {
      className: `${className ?? ""} s-deck-whole${v.ground === "none" ? " s-deck-bare" : ""}`.trim(),
      style: typeof v.ground === "string" && v.ground !== "none" ? ({ "--s-tile": v.ground } as CSSProperties) : undefined,
    };
  const f = v.focus as { x?: number; y?: number } | string | undefined;
  return { className, style: typeof f === "string" ? { objectPosition: f } : f && typeof f === "object" ? { objectPosition: `${f.x}% ${f.y}%` } : undefined };
}

/** Plain data as a source: a sample deck, the catalogue. `base` is put before a picture's bare name. */
export function plainDeckSource(slides: Rec[], opts: { base?: string; ext?: string; t?: (s: string) => string } = {}): DeckSource {
  const at = (k: string) => k.split(".").reduce<unknown>((v, part) => (v && typeof v === "object" ? (v as Rec)[part] : undefined), { slides });
  return {
    text: (k, o = {}) => {
      const v = str(at(k));
      if (!v) return null;
      const Tag = o.as ?? "p";
      const i = o.mark ? v.indexOf(o.mark) : -1;
      return (
        <Tag className={o.className}>
          {i < 0 || !o.mark ? (
            v
          ) : (
            <>
              {v.slice(0, i)}
              <mark className="s-mark">{o.mark}</mark>
              {v.slice(i + o.mark.length)}
            </>
          )}
        </Tag>
      );
    },
    image: (k, o = {}) => {
      const raw = at(k);
      const v = (typeof raw === "string" ? { src: raw } : raw) as Rec | undefined;
      const src = str(v?.src);
      if (!v || !src) return null;
      const look = deckImageLook(v, o.className);
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src.startsWith("/") || src.startsWith("data:") || src.startsWith("http") ? src : `${opts.base ?? ""}${src}${opts.ext ?? ""}`} alt={str(v.alt)} loading={o.eager ? "eager" : "lazy"} decoding="async" className={look.className} style={look.style} />;
    },
    item: () => ({}),
    t: opts.t ?? ((s) => s),
  };
}

/** Shares of a whole as a ring: each share an arc, the first one in the accent colour. */
function Ring({ values }: { values: number[] }) {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const R = 42;
  const C = 2 * Math.PI * R;
  let done = 0;
  return (
    <svg className="s-deck-ring" viewBox="0 0 100 100" role="img" aria-hidden="true">
      {values.map((v, n) => {
        const len = (Math.max(0, v) / total) * C;
        const arc = <circle key={n} cx="50" cy="50" r={R} fill="none" strokeWidth="12" strokeDasharray={`${Math.max(0, len - 0.8)} ${C}`} strokeDashoffset={-done} style={{ ["--n" as string]: Math.min(n, 4) }} />;
        done += len;
        return arc;
      })}
    </svg>
  );
}

/** The kinds drawn as a grid of cards: the kind is the grid's class, the look and the base CSS arrange it. */
const GRID = ["stats", "cards", "groups", "gallery", "team", "steps", "logos", "sign", "compare", "pricing", "timeline", "funnel", "before", "case", "faq", "market", "shares", "org"];

/** Kinds that are lines and rows, not cards: a template's card style does not dress them. */
const FLAT = ["timeline", "funnel", "before", "shares", "market", "faq", "org"];

/**
 * A page copied from a reference (`kind: "page"`): every block stands where the reference put it — `box` is
 * [x, y, w, h] in fractions of the page, a text's `size` is its height per 1000 of the page height, so the page holds
 * its composition at any width and in the PDF (container units). `aspect` is the page's width over its height,
 * `ground` its paper. The runtime makes a text that outgrows its block smaller (deck-runtime.ts, fitPages). On a phone
 * the page is read as a column in reading order: left half first, top to bottom.
 */
type PageBox = { t?: string; box?: unknown; size?: unknown; role?: unknown; family?: unknown; weight?: unknown; italic?: unknown; upper?: unknown; color?: unknown; align?: unknown; one?: unknown };
const PHONE_SIZE: Record<string, number> = { bigword: 40, display: 30, quote: 24, lede: 20, body: 16, label: 13, kicker: 12, folio: 12 };
const boxOf = (v: unknown): [number, number, number, number] | null => (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && isFinite(n)) ? (v as [number, number, number, number]) : null);
const pct = (n: number) => `${(n * 100).toFixed(3)}%`;

function deckPage(s: Rec, k: (f: string) => string, src: DeckSource): ReactNode {
  const aspect = num(s.aspect) > 0.3 && num(s.aspect) < 4 ? num(s.aspect) : 16 / 9;
  const boxes = list(s.boxes) as PageBox[];
  // reading order for the phone: the left half of a spread first, then top to bottom
  const order = boxes
    .map((b, n) => ({ n, b: boxOf(b.box) }))
    .filter((x): x is { n: number; b: [number, number, number, number] } => !!x.b)
    .sort((a, b) => {
      const half = (x: [number, number, number, number]) => (aspect > 1.2 && x[2] < 0.6 && x[0] + x[2] / 2 > 0.5 ? 1 : 0);
      return half(a.b) - half(b.b) || (Math.abs(a.b[1] - b.b[1]) < 0.02 ? a.b[0] - b.b[0] : a.b[1] - b.b[1]);
    })
    .map((x) => x.n);
  return (
    <div className="s-deck-canvas" style={{ ["--a" as string]: aspect, background: str(s.ground) || undefined } as CSSProperties}>
      {boxes.map((b, n) => {
        const box = boxOf(b.box);
        if (!box) return null;
        const style: Rec = { left: pct(box[0]), top: pct(box[1]), width: pct(box[2]), height: pct(box[3]), order: order.indexOf(n) };
        if (b.t === "fill") return <div key={n} className="s-deck-pbox s-deck-pfill" style={{ ...style, background: str(b.color) } as CSSProperties} />;
        if (b.t === "line") return <div key={n} className="s-deck-pbox s-deck-pline" style={style as CSSProperties} />;
        if (b.t === "image") {
          style["--r"] = String(Math.min(2.2, Math.max(0.62, (box[2] * aspect) / Math.max(box[3], 0.01))));
          return (
            <div key={n} className="s-deck-pbox s-deck-pimg" style={style as CSSProperties}>
              {src.image(k(`boxes.${n}.image`), { placeholder: true })}
            </div>
          );
        }
        const role = str(b.role) || "body";
        style["--s"] = num(b.size) || 30;
        style["--m"] = `${PHONE_SIZE[role] ?? 16}px`;
        const fam = str(b.family);
        if (fam === "heading" || fam === "body" || fam === "accent") style.fontFamily = `var(--s-font-${fam},inherit)`;
        if (num(b.weight)) style.fontWeight = num(b.weight);
        if (b.italic) style.fontStyle = "italic";
        if (str(b.color)) style.color = str(b.color);
        if (b.align === "right" || b.align === "center") style.textAlign = b.align;
        const cls = `s-deck-pbox s-deck-ptext s-deck-p-${role}${b.upper ? " s-deck-pupper" : ""}${b.one ? " s-deck-pone" : ""}`;
        return (
          <div key={n} className={cls} style={style as CSSProperties}>
            {src.text(k(`boxes.${n}.text`), { as: "p" })}
          </div>
        );
      })}
    </div>
  );
}

export function deckSlides(slides: Rec[], from: DeckSource): ReactNode[] {
  // the first slide stands complete at once: none of its pictures waits to be scrolled to
  const src: DeckSource = { ...from, image: (k, o) => from.image(k, k.startsWith("slides.0.") ? { ...o, eager: true } : o) };
  return slides.map((s, i) => {
    const k = (field: string) => `slides.${i}.${field}`;
    // A suggested slide (`suggested: true` — a blank the person has not filled in): `data-suggested` keeps it out of the
    // published file, the PDF and the saved copies; in Apiway's preview the attribute carries the mark's words.
    const item = s.suggested ? { ...src.item("slides", i), "data-suggested": process.env.APIWAY_SLOT === "preview" ? src.t("Suggested — fill in or delete") : "" } : src.item("slides", i);
    const kind = str(s.kind) || "text";
    const mark = str(s.mark) || undefined;
    const head = (
      <>
        {src.text(k("kicker"), { className: "s-deck-kicker" })}
        {src.text(k("title"), { as: i === 0 ? "h1" : "h2", className: "s-deck-h", mark })}
      </>
    );
    const note = src.text(k("note"), { className: "s-deck-note" });
    const part = kind === "section" ? "s-deck-section" : undefined;
    // Small things a template places its own way: labels in the slide's four corners, the brand's name as one huge
    // line, a list (a menu of parts, links, two actions), an object that stands over the slide's seam.
    const side = kind === "text" && !!s.image && s.layout !== "none";
    // layout "card": the photograph fills the slide, the words lie over it on a card (deck-extras.ts)
    const over = side && s.layout === "card";
    const bullets = (at: string, items: unknown, className = "s-deck-list") =>
      list(items).length ? (
        <ul className={className}>
          {list(items).map((_x, n) => (
            <Fragment key={n}>{src.text(`${at}.${n}`, { as: "li" })}</Fragment>
          ))}
        </ul>
      ) : null;
    const menu = bullets(k("list"), s.list);
    // The last return (title, text, section without a picture) places the list itself, before the note.
    const tailOf = (withMenu: boolean) => (
      <>
        {withMenu ? menu : null}
        {src.text(k("brand"), { className: "s-deck-brand" })}
        {src.image(k("object"), { className: "s-deck-object" })}
        {list(s.corners).length ? (
          <div className="s-deck-corners">
            {/* an empty corner keeps its place: the template puts each label by its number */}
            {[0, 1, 2, 3].map((n) => (
              <Fragment key={n}>{src.text(k(`corners.${n}`), { as: "span" }) ?? <span hidden />}</Fragment>
            ))}
          </div>
        ) : null}
      </>
    );
    const tail = tailOf(!side);
    const swatches = (at: string, items: unknown) =>
      list(items).length ? (
        <ul className="s-deck-swatches">
          {(list(items) as Rec[]).map((c, n) => (
            <li key={n} {...src.item(at, n)} style={{ ["--c" as string]: str(c.color) }} aria-current={c.chosen ? "true" : undefined} title={str(c.name)} />
          ))}
        </ul>
      ) : null;
    if (kind === "page")
      return (
        <DeckSlide key={i} className="s-deck-page" {...{ item }}>
          {deckPage(s, k, src)}
        </DeckSlide>
      );
    if (kind === "product")
      return (
        <DeckSlide key={i} className="s-deck-product" {...{ item }}>
          <div className="s-deck-cols">
            {src.image(k("image"), { placeholder: true })}
            <div className="s-deck-col">
              {head}
              {src.text(k("text"), { className: "s-deck-p", mark })}
              {src.text(k("label"), { className: "s-deck-item-kicker" })}
              {swatches(k("swatches"), s.swatches)}
              {src.text(k("choice"), { className: "s-deck-choice" })}
              {src.text(k("meta"), { className: "s-deck-meta" })}
              {note}
            </div>
          </div>
          {tail}
        </DeckSlide>
      );
    if (kind === "spots" || kind === "matrix")
      return (
        <DeckSlide key={i} {...{ item }}>
          {head}
          <div className={kind === "matrix" ? "s-deck-matrix" : "s-deck-spots"}>
            {kind === "matrix" ? (
              // a 2×2 field: `axes` are the four ends — left, right, bottom, top
              <div className="s-deck-axes">
                {[0, 1, 2, 3].map((n) => (
                  <Fragment key={n}>{src.text(k(`axes.${n}`), { as: "span" }) ?? <span hidden />}</Fragment>
                ))}
              </div>
            ) : (
              src.image(k("image"), { placeholder: true })
            )}
            {(list(s.spots) as Rec[]).map((sp, n) => (
              <span
                key={n}
                className="s-deck-spot"
                {...src.item(k("spots"), n)}
                aria-current={sp.chosen ? "true" : undefined}
                data-side={num(sp.x) > 55 ? "left" : undefined}
                style={{
                  ["--x" as string]: `${num(sp.x)}%`,
                  ["--y" as string]: `${num(sp.y)}%`,
                }}
              >
                {str(sp.title) ? (
                  <b>
                    {src.text(k(`spots.${n}.title`), { as: "span" })}
                    {src.text(k(`spots.${n}.text`), { as: "small" })}
                  </b>
                ) : null}
              </span>
            ))}
          </div>
          {note}
          {tail}
        </DeckSlide>
      );
    if (kind === "video" && srcOf(s.video))
      return (
        <DeckSlide key={i} className="s-deck-video" {...{ item }}>
          {head}
          <video src={srcOf(s.video)} poster={srcOf(s.image) || undefined} controls playsInline preload="metadata" />
          {src.text(k("text"), { className: "s-deck-cap" })}
          {note}
        </DeckSlide>
      );
    if (kind === "picture" || ((kind === "title" || kind === "section") && s.image))
      return (
        <DeckSlide key={i} media className={kind === "picture" ? "s-deck-picture" : part} {...{ item }}>
          {src.image(k("image"), { eager: i === 0, placeholder: true })}
          <div className="s-deck-plate">
            {head}
            {src.text(k("caption"), { className: "s-deck-cap" })}
            {src.text(k("text"), { className: "s-deck-cap" })}
            {note}
          </div>
          {tail}
        </DeckSlide>
      );
    if (kind === "film")
      return (
        <DeckSlide key={i} media hold={num(s.hold) || 5} {...{ item }}>
          <DeckReel
            look={s.look === "split" ? "split" : "cover"}
            audio={str(s.audio) || undefined}
            scenes={list(s.scenes).map((sc: Rec) => ({
              image: srcOf(sc.image),
              title: str(sc.title),
              text: str(sc.text) || undefined,
            }))}
          />
        </DeckSlide>
      );
    if (GRID.includes(kind)) {
      const items = list(s.items) as Rec[];
      return (
        <DeckSlide key={i} {...{ item }}>
          {head}
          {src.text(k("text"), { className: "s-deck-sub" })}
          {/* a whole and its shares: the ring, then the shares as its legend */}
          {kind === "shares" ? <Ring values={items.map((it) => amount(it.value))} /> : null}
          {/* a market inside a market inside a market: three circles, the smallest is ours */}
          {kind === "market" ? (
            <svg className="s-deck-rings" viewBox="0 0 100 100" role="img" aria-hidden="true">
              {[48, 31, 15].slice(0, Math.max(1, Math.min(3, items.length))).map((r, n) => (
                <circle key={n} cx="50" cy={98 - r} r={r} style={{ ["--n" as string]: n }} />
              ))}
            </svg>
          ) : null}
          {/* who answers for what: the one above, then those under */}
          {kind === "org" && s.lead ? (
            <div className="s-deck-lead-node">
              {src.text(k("lead.title"), { as: "h3" })}
              {src.text(k("lead.label"), { className: "s-deck-item-kicker" })}
            </div>
          ) : null}
          <div
            className={
              "s-deck-grid" +
              (kind === "cards" || kind === "stats" ? "" : ` s-deck-${kind}`) +
              (FLAT.includes(kind) ? " s-deck-flat" : "") +
              (s.numbered ? " s-deck-numbered" : "") +
              (kind === "gallery" && s.layout === "strip" ? " s-deck-strip" : "") +
              (kind === "gallery" && s.layout === "fit" ? " s-deck-fit" : "") +
              (kind === "gallery" && s.layout === "tall" ? " s-deck-tall" : "")
            }
            style={
              num(s.cols) >= 2 && num(s.cols) <= 4
                ? {
                    // `cols` is a ceiling as well: a track is never narrower than its share of the row, so 8 cards in 4 columns stay 4 + 4, not 5 + 3
                    gridTemplateColumns: `repeat(auto-fit,minmax(max(min(100%,${Math.floor(880 / num(s.cols))}px),calc((100% - ${num(s.cols) - 1} * clamp(16px,2.4vw,36px)) / ${num(s.cols)})),1fr))`,
                  }
                : undefined
            }
          >
            {items.map((it, j) => (
              <div key={j} {...src.item(k("items"), j)} aria-current={it.chosen ? "true" : undefined} style={{ ["--n" as string]: Math.min(j, 5), ["--of" as string]: Math.min(items.length, 6) }}>
                {src.image(k(`items.${j}.image`), { placeholder: kind === "gallery" || kind === "team" || kind === "logos" || kind === "before" })}
                {str(it.icon) ? <DeckIcon name={str(it.icon)} /> : null}
                {src.text(k(`items.${j}.kicker`), { className: "s-deck-item-kicker" })}
                {src.text(k(`items.${j}.value`), { as: "span", className: "s-deck-stat" })}
                {src.text(k(`items.${j}.title`), { as: "h3" })}
                {src.text(k(`items.${j}.label`), { className: kind === "team" || kind === "case" || kind === "org" ? "s-deck-item-kicker" : undefined })}
                {src.text(k(`items.${j}.text`))}
                {bullets(k(`items.${j}.list`), it.list, "s-deck-points")}
                {swatches(k(`items.${j}.swatches`), it.swatches)}
                {src.text(k(`items.${j}.meta`), { className: "s-deck-meta" })}
                {list(it.rows).length ? (
                  <div className="s-deck-rows">
                    {(list(it.rows) as unknown[][]).map((_r, n) => (
                      <div key={n}>
                        {src.text(k(`items.${j}.rows.${n}.0`), { as: "span" })}
                        {src.text(k(`items.${j}.rows.${n}.1`), { as: "b" })}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {src.image(k("image"), { className: "s-deck-side" })}
          {note}
          {tail}
        </DeckSlide>
      );
    }
    if (kind === "table") {
      const rows = list(s.rows) as unknown[][];
      // A column of figures is set to the right with even digits; a long table is set smaller (a template may restyle both).
      const body = rows.slice(1);
      const cols = Math.max(0, ...rows.map((r) => list(r).length));
      const figures = Array.from({ length: cols }, (_x, c) => c > 0 && body.length > 0 && body.every((r) => isFigure(list(r)[c])) && body.some((r) => /\d/.test(str(list(r)[c]))));
      const dense = body.length > 11 || cols > 7 ? 2 : body.length > 7 || cols > 5 ? 1 : 0;
      const cell = (c: number) => (figures[c] ? "s-num" : undefined);
      return (
        <DeckSlide key={i} {...{ item }}>
          {head}
          {src.text(k("text"), { className: "s-deck-sub" })}
          <table className={"s-deck-table" + (s.total ? " s-deck-total" : "")} data-dense={dense || undefined} data-cols={cols}>
            {/* a table whose first row is empty has no heading row */}
            {list(rows[0]).some((c) => str(c)) ? (
              <thead>
                <tr>
                  {list(rows[0]).map((_, c) => (
                    <Fragment key={c}>{src.text(k(`rows.0.${c}`), { as: "th", className: cell(c) }) ?? <th />}</Fragment>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {rows.slice(1).map((r, n) => (
                <tr key={n}>
                  {list(r).map((_, c) => (
                    <Fragment key={c}>{src.text(k(`rows.${n + 1}.${c}`), { as: c === 0 ? "th" : "td", className: cell(c) }) ?? (c === 0 ? <th /> : <td />)}</Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {note}
        </DeckSlide>
      );
    }
    if (kind === "quote")
      return (
        <DeckSlide key={i} className="s-deck-quote" {...{ item }}>
          {src.text(k("kicker"), { className: "s-deck-kicker" })}
          {src.text(k("title"), { as: "h2", className: "s-deck-h", mark })}
          {src.text(k("by"), { className: "s-deck-cap" })}
          {note}
        </DeckSlide>
      );
    if (kind === "chart" && list(s.lines).length)
      return (
        <DeckSlide key={i} {...{ item }}>
          {head}
          <DeckLine
            labels={list(s.labels).map(str)}
            lines={list(s.lines).map((l: Rec) => ({
              name: str(l.name),
              values: list(l.values).map(num),
            }))}
          />
          {note}
        </DeckSlide>
      );
    if (kind === "chart")
      return (
        <DeckSlide key={i} {...{ item }}>
          {head}
          <DeckChart
            bars={list(s.bars).map((b: Rec) => ({
              label: str(b.label),
              value: num(b.value),
              text: str(b.text) || undefined,
            }))}
          />
          {note}
        </DeckSlide>
      );
    if (kind === "contact")
      return (
        <DeckSlide key={i} {...{ item }}>
          {src.text(k("kicker"), { className: "s-deck-kicker" })}
          {str(s.email) ? (
            <h2 className="s-deck-h">
              <DeckCopy value={str(s.email)} href={`mailto:${str(s.email)}`} copied={src.t("Copied")} open={src.t("Write")} />
            </h2>
          ) : (
            src.text(k("title"), { as: "h2", className: "s-deck-h" })
          )}
          <p className="s-deck-p">
            {str(s.phone) ? <DeckCopy value={str(s.phone)} href={`tel:${str(s.phone).replace(/[^+\d]/g, "")}`} copied={src.t("Copied")} open={src.t("Call")} /> : null}
            {str(s.phone) && str(s.address) ? <br /> : null}
            {str(s.address) ? <DeckCopy value={str(s.address)} copied={src.t("Copied")} /> : null}
          </p>
          {note}
        </DeckSlide>
      );
    // "title" with no picture and "text": the words, with the picture beside them when there is one.
    // A text slide's picture may be a clip (`video: { src }`, its `image` the poster): it stands still under a Play
    // button and plays without sound when pressed (owner, 2026-11-02: «кнопку плей, чтобы видео начало играть без звука»).
    const picture = srcOf(s.video) ? (
      <div className="s-deck-clip">
        <video src={srcOf(s.video)} poster={srcOf(s.image) || undefined} muted playsInline loop preload="metadata" />
        <button type="button" className="s-deck-play" aria-label="Play">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </button>
      </div>
    ) : (
      src.image(k("image"), { placeholder: true })
    );
    const words = (
      <div className="s-deck-col">
        {head}
        {src.text(k("text"), { className: "s-deck-p", mark })}
        {side ? src.text(k("aside"), { className: "s-deck-aside" }) : null}
        {side ? menu : null}
        {side ? note : null}
      </div>
    );
    if (over)
      return (
        <DeckSlide key={i} className="s-deck-over" {...{ item }}>
          {src.image(k("image"), { eager: i === 0, placeholder: true })}
          <div className="s-deck-card">
            {head}
            {src.text(k("text"), { className: "s-deck-p", mark })}
            {src.text(k("aside"), { className: "s-deck-aside" })}
            {menu}
            {note}
          </div>
          {tail}
        </DeckSlide>
      );
    return (
      <DeckSlide key={i} className={part} {...{ item }}>
        {side ? (
          <div className="s-deck-cols">
            {s.layout === "left" ? picture : null}
            {words}
            {s.layout === "left" ? null : picture}
          </div>
        ) : (
          <>
            {head}
            {str(s.aside) ? (
              <div className="s-deck-lead">
                {src.text(k("text"), { className: "s-deck-p", mark })}
                {src.text(k("aside"), { className: "s-deck-aside" })}
              </div>
            ) : (
              src.text(k("text"), { className: "s-deck-p", mark })
            )}
            {/* the list stands with the words, and the small note comes under both, never between the title and its list */}
            {menu}
            {note}
          </>
        )}
        {tailOf(false)}
      </DeckSlide>
    );
  });
}
