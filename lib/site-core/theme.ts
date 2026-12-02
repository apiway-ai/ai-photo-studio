/**
 * The style passport → CSS variables every section reads (motion too: --s-dur, --s-ease, --s-shift, --s-zoom) (`var(--s-bg)`, `var(--s-radius)`…). The
 * sections never carry a colour or a size of their own, so one library dresses any business.
 */
import type { Palette, StylePassport } from "./schema";

const SPACE = { s: [40, 56], m: [56, 96], l: [72, 128] } as const;
const DENSITY = { compact: 0.85, regular: 1, airy: 1.2 } as const;
const SHADOW = { none: "none", soft: "0 8px 24px rgba(0,0,0,.06)", strong: "0 12px 32px rgba(0,0,0,.14)" } as const;
const BORDER = { none: "0px", hairline: "1px", strong: "2px" } as const;
const TREATMENT = { none: "none", grayscale: "grayscale(1)", soft: "saturate(.8) brightness(1.04)", contrast: "contrast(1.1) saturate(1.05)" } as const;

function palette(p: Palette): string {
  return Object.entries({ bg: p.bg, text: p.text, muted: p.muted, primary: p.primary, "primary-text": p.primaryText, accent: p.accent, surface: p.surface, border: p.border })
    .map(([k, v]) => `--s-${k}:${v};`)
    .join("");
}

/** The CSS for `.site` — colours for light and dark, shapes, rhythm and pictures. */
export function themeCss(p: StylePassport, fonts: { heading: string; body: string; h1?: string; h2?: string; h3?: string }): string {
  const d = DENSITY[p.rhythm.density];
  const [mobile, desktop] = SPACE[p.rhythm.sectionSpacing].map((x) => Math.round(x * d));
  const btn = p.shape.button === "pill" ? "999px" : p.shape.button === "rounded" ? `${Math.max(6, Math.round(p.shape.radius / 2))}px` : "0px";
  const [rw, rh] = p.images.ratio.split(":");
  const base =
    `--s-radius:${p.shape.radius}px;--s-btn-radius:${btn};--s-shadow:${SHADOW[p.shape.shadow]};--s-line:${BORDER[p.shape.border]};` +
    `--s-width:${p.rhythm.contentWidth}px;--s-space:${mobile}px;--s-space-lg:${desktop}px;` +
    `--s-img-radius:${p.images.radius}px;--s-img-ratio:${rw}/${rh};--s-img-filter:${TREATMENT[p.images.treatment]};` +
    `--s-font-heading:${fonts.heading};--s-font-body:${fonts.body};${(['h1', 'h2', 'h3'] as const).map((l) => (fonts[l] ? `--s-font-${l}:${fonts[l]};` : '')).join('')}--s-weight-heading:${p.fonts.heading.weight};--s-weight-body:${p.fonts.body.weight};` +
    `--s-h1-letter:${(p.fonts.heading.case === "upper" ? 0.8 : 0.64) + Math.max(0, p.fonts.heading.tracking)};--s-case-heading:${p.fonts.heading.case === "upper" ? "uppercase" : "none"};--s-tracking-heading:${p.fonts.heading.tracking}em;--s-case-btn:${p.shape.buttonCase === "upper" ? "uppercase" : "none"};` +
    `--s-dur:${p.motion.durationMs}ms;--s-ease:${p.motion.easing};--s-shift:${p.motion.reveal === "fade-up" ? "translateY(18px)" : "none"};--s-zoom:${p.motion.hoverZoom ? 1.04 : 1};`;
  const dark = p.colors.dark ?? p.colors.light;
  const light = palette(p.colors.light);
  if (p.colors.scheme === "dark") return `.site{${base}${palette(dark)}color-scheme:dark}`;
  if (p.colors.scheme === "auto" && p.colors.dark) return `.site{${base}${light}}@media (prefers-color-scheme: dark){.site{${palette(dark)}color-scheme:dark}}`;
  return `.site{${base}${light}}`;
}
