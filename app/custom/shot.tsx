/**
 * A screenshot of the product in a browser window. The picture is a REAL screenshot of the cabinet with example
 * data, taken by `node scripts/shots.mjs` into public/shots/<slug>.png (1440×900). Until that file exists a neat
 * drawn window of the same proportions stands in — never a broken picture, never an empty box.
 */
import { existsSync } from "node:fs";
import path from "node:path";

/** Is there a picture to show? A file of the site (public/…) must exist; an https address is taken on trust. */
export function hasShot(src: string | undefined): src is string {
  if (!src) return false;
  if (/^https:\/\//.test(src)) return true;
  if (!src.startsWith("/")) return false;
  const root = path.join(process.cwd(), "public");
  const file = path.join(root, path.normalize(src));
  return file.startsWith(root + path.sep) && existsSync(file);
}

export function ProductShot({ src, alt, title, look = 0, eager = false, className = "" }: { src?: string; alt: string; title: string; look?: number; eager?: boolean; className?: string }) {
  return (
    <div className={"s-window " + className} data-lightbox="">
      <div className="s-window-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span className="s-window-url">{title}</span>
      </div>
      {hasShot(src) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={1440} height={900} loading={eager ? "eager" : "lazy"} decoding="async" className="s-window-body" />
      ) : (
        <Drawn look={look} />
      )}
    </div>
  );
}

const bg = "fill-[var(--s-bg)]";
const card = "fill-[var(--s-surface)]";
// The grey bars are the text colour at a low strength — they stay quiet in any palette (a style's border may be black).
const line = "fill-[var(--s-text)] opacity-[0.13]";
const ink = "fill-[var(--s-text)]";
const accent = "fill-[var(--s-primary)]";
const edge = "fill-[var(--s-bg)] stroke-[var(--s-border)]";

/** A cabinet drawn with the site's own colours: the rail and one of four screens (figures and a list, a board, a table, a chart). */
function Drawn({ look }: { look: number }) {
  const body = [<Figures key="f" />, <Board key="b" />, <Table key="t" />, <Chart key="c" />][look % 4];
  return (
    <svg viewBox="0 0 160 100" className="s-window-body" aria-hidden="true" focusable="false">
      <rect width="160" height="100" className={bg} />
      <rect x="32" width="0.25" height="100" className={line} />
      <circle cx="8.5" cy="9" r="3" className={accent} />
      {[18, 14, 17, 12, 15].map((w, i) => (
        <rect key={i} x="6" y={21 + i * 8} width={w} height="2.4" rx="1.2" className={i === look % 4 ? ink : line} opacity={i === look % 4 ? 0.75 : 1} />
      ))}
      <rect x="38" y="7.2" width="34" height="3.6" rx="1.2" className={ink} opacity="0.8" />
      <rect x="134" y="5.6" width="20" height="6.8" rx="3.4" className={accent} />
      {body}
    </svg>
  );
}

function Figures() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={38 + i * 39.5} y="18" width="37" height="20" rx="2.4" className={card} />
          <rect x={42 + i * 39.5} y="23" width={[16, 12, 18][i]} height="2" rx="1" className={line} />
          <rect x={42 + i * 39.5} y="29" width="13" height="4.6" rx="1.4" className={ink} opacity="0.8" />
        </g>
      ))}
      {[56, 44, 50, 38, 47].map((w, i) => (
        <g key={i}>
          <rect x="38.2" y={44 + i * 10.6} width="115.6" height="8.6" rx="2.2" strokeWidth="1" vectorEffect="non-scaling-stroke" className={edge} />
          <circle cx="44.5" cy={48.3 + i * 10.6} r="2.2" className={card} />
          <rect x="50" y={47.2 + i * 10.6} width={w} height="2.2" rx="1.1" className={line} />
          <rect x="137" y={46.4 + i * 10.6} width="12.5" height="3.8" rx="1.9" className={i === 1 ? accent : card} opacity={i === 1 ? 0.85 : 1} />
        </g>
      ))}
    </>
  );
}

function Board() {
  return (
    <>
      {[3, 2, 3, 1].map((n, i) => (
        <g key={i}>
          <rect x={38 + i * 29.5} y="18" width="27.5" height="76" rx="2.4" className={card} />
          <rect x={41 + i * 29.5} y="22" width={[12, 15, 10, 13][i]} height="2.2" rx="1.1" className={ink} opacity="0.55" />
          {Array.from({ length: n }, (_, j) => (
            <g key={j}>
              <rect x={40.2 + i * 29.5} y={28 + j * 21} width="23.1" height="18" rx="1.8" strokeWidth="1" vectorEffect="non-scaling-stroke" className={edge} />
              <rect x={43 + i * 29.5} y={32 + j * 21} width={[14, 11, 16][j]} height="2" rx="1" className={ink} opacity="0.7" />
              <rect x={43 + i * 29.5} y={36.5 + j * 21} width={[9, 13, 8][j]} height="1.8" rx="0.9" className={line} />
              <rect x={43 + i * 29.5} y={40.6 + j * 21} width="7" height="2.8" rx="1.4" className={j === 0 && i < 2 ? accent : card} opacity={j === 0 && i < 2 ? 0.85 : 1} />
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

function Table() {
  return (
    <>
      <rect x="38.2" y="18.2" width="115.6" height="75.6" rx="2.4" strokeWidth="1" vectorEffect="non-scaling-stroke" className={edge} />
      <rect x="38.4" y="18.4" width="115.2" height="9" rx="2.2" className={card} />
      {[43, 80, 108, 134].map((x, c) => (
        <rect key={c} x={x} y="21.8" width={[14, 10, 12, 9][c]} height="2" rx="1" className={ink} opacity="0.5" />
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((r) => (
        <g key={r}>
          <rect x="38.4" y={36.6 + r * 9.2} width="115.2" height="0.35" className={line} />
          <rect x="43" y={31 + r * 9.2} width={[26, 20, 29, 23, 18, 27, 21][r]} height="2.2" rx="1.1" className={ink} opacity="0.7" />
          <rect x="80" y={31 + r * 9.2} width={[16, 20, 13, 18, 22, 14, 17][r]} height="2" rx="1" className={line} />
          <rect x="108" y={31 + r * 9.2} width={[12, 9, 14, 10, 12, 8, 13][r]} height="2" rx="1" className={line} />
          <rect x="134" y={30.2 + r * 9.2} width="12" height="3.6" rx="1.8" className={r % 3 === 0 ? accent : card} opacity={r % 3 === 0 ? 0.85 : 1} />
        </g>
      ))}
    </>
  );
}

function Chart() {
  return (
    <>
      <rect x="38" y="18" width="76" height="48" rx="2.4" className={card} />
      <rect x="42" y="22.5" width="18" height="2.2" rx="1.1" className={ink} opacity="0.6" />
      {[14, 21, 17, 27, 22, 31, 25, 35].map((h, i) => (
        <rect key={i} x={43.5 + i * 8.5} y={61 - h} width="5.2" height={h} rx="1.3" className={accent} opacity={i === 7 ? 0.95 : 0.3} />
      ))}
      <rect x="118" y="18" width="36" height="48" rx="2.4" className={card} />
      {[20, 15, 23, 17].map((w, i) => (
        <g key={i}>
          <circle cx="123.5" cy={27 + i * 9.6} r="1.9" className={i === 0 ? accent : line} />
          <rect x="127.5" y={25.9 + i * 9.6} width={w} height="2.1" rx="1" className={line} />
        </g>
      ))}
      {[48, 60, 41].map((w, i) => (
        <g key={i}>
          <rect x="38.2" y={71 + i * 8.2} width="115.6" height="6.6" rx="2" strokeWidth="1" vectorEffect="non-scaling-stroke" className={edge} />
          <rect x="42.5" y={73.3 + i * 8.2} width={w} height="2" rx="1" className={line} />
        </g>
      ))}
    </>
  );
}
