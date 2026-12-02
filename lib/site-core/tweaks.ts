/**
 * Hand-made changes of the visual editor (`tweaks` in site.config.ts) as a style sheet: per element (its
 * `data-slot`) and per screen width. `!important` on purpose — the owner's own hand wins over the design's
 * classes, whatever their weight. Pure; the site draws it in the layout, the editor redraws it live while a
 * hand drags. Part of the site core — do not edit.
 */
import type { Tweak, TweakDevice } from "./schema";
import { slotSelector } from "./slots";

/** Phone up to this width (the same breakpoint as the core's and the editor's device switch). */
export const PHONE_MAX = 767;
/** A row's split (`split`) holds from this width: below it a design's rows usually stack, and so they still do. */
export const SPLIT_MIN = 1024;

export const deviceOfWidth = (width: number): TweakDevice => (width <= PHONE_MAX ? "phone" : "desktop");

const px = (n: number) => `${Math.round(n * 10) / 10}px!important`;

/** The CSS rules of one element's tweak. */
export function tweakRules(slot: string, t: Tweak): string {
  const sel = slotSelector(slot);
  if (!sel) return "";
  if (t.hidden) return `${sel}{display:none!important}`;
  const d: string[] = [];
  if (t.ib) d.push("display:inline-block!important");
  if (t.mt !== undefined) d.push(`margin-block-start:${px(t.mt)}`);
  if (t.ml !== undefined) d.push(`margin-inline-start:${px(t.ml)}`);
  if (t.mb !== undefined) d.push(`margin-block-end:${px(t.mb)}`);
  if (t.mr !== undefined) d.push(`margin-inline-end:${px(t.mr)}`);
  if (t.w !== undefined) d.push(`inline-size:${px(t.w)}`, "max-inline-size:100%!important");
  if (t.h !== undefined) d.push(t.fit ? `block-size:${px(t.h)}` : `min-block-size:${px(t.h)}`);
  if (t.fs !== undefined) d.push(`font-size:${px(t.fs)}`);
  if (t.cols) d.push("display:grid!important", `grid-template-columns:repeat(${t.cols},minmax(0,1fr))!important`);
  if (t.bold) d.push("font-weight:700!important");
  if (t.italic) d.push("font-style:italic!important");
  if (t.ink) d.push(`color:${t.ink}!important`);
  if (t.fill) d.push(`background-color:${t.fill}!important`);
  if (t.round !== undefined) d.push(`border-radius:${px(t.round)}`);
  let css = d.length ? `${sel}{${d.join(";")}}` : "";
  // A picture's corners are the <img>'s own (the theme rounds it), and so is how it fills its box.
  const img = [...(t.round !== undefined ? [`border-radius:${px(t.round)}`] : []), ...(t.whole ? ["object-fit:contain!important"] : [])];
  // A picture fills the box the hand set — cropped, never stretched.
  if (t.fit && (t.w !== undefined || t.h !== undefined)) css += `${sel} img{inline-size:100%!important;block-size:100%!important;aspect-ratio:auto!important;object-fit:cover}`;
  if (img.length) css += `${sel} img{${img.join(";")}}`;
  if (t.cols) css += `${sel}>*{grid-column:auto!important;min-inline-size:0}`;
  if (t.split?.length) {
    // A grid takes the shares as its columns; a flex row as its children's growth (both written: the sheet knows no DOM).
    const cols = t.split.map((n) => `minmax(0,${Math.round(n)}fr)`).join(" ");
    const kids = t.split.map((n, i) => `${sel}>:nth-child(${i + 1}){flex:${Math.round(n)} 1 0%!important;min-inline-size:0}`).join("");
    css += `@media (min-width:${SPLIT_MIN}px){${sel}{grid-template-columns:${cols}!important}${kids}}`;
  }
  return css;
}

/** The whole sheet: desktop rules above the phone width, phone rules up to it. */
export function tweaksCss(tweaks: Partial<Record<TweakDevice, Record<string, Tweak>>> | undefined): string {
  const block = (map: Record<string, Tweak> | undefined) =>
    Object.entries(map ?? {})
      .map(([slot, t]) => tweakRules(slot, t))
      .join("");
  const desktop = block(tweaks?.desktop);
  const phone = block(tweaks?.phone);
  return (desktop ? `@media (min-width:${PHONE_MAX + 1}px){${desktop}}` : "") + (phone ? `@media (max-width:${PHONE_MAX}px){${phone}}` : "");
}
