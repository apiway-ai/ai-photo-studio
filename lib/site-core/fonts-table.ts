/**
 * The Google Fonts families the site can load (lib/site-core/fonts.ts self-hosts exactly these — no
 * request to Google from the visitor's browser, which matters under GDPR). Each is marked with the
 * scripts it has. A passport font outside the table, or one without the site language's letters, is
 * replaced by the nearest family of the same kind that has them.
 */
export type FontKind = "sans" | "serif" | "display";
/** `companion` — for a Latin-only family: the table family that stands in for it on a Cyrillic site (else the kind's fallback). */
export type FontInfo = { family: string; kind: FontKind; cyrillic: boolean; companion?: string };

export const FONT_TABLE: FontInfo[] = [
  { family: "Manrope", kind: "sans", cyrillic: true },
  { family: "Inter", kind: "sans", cyrillic: true },
  { family: "Montserrat", kind: "sans", cyrillic: true },
  { family: "Rubik", kind: "sans", cyrillic: true },
  { family: "Onest", kind: "sans", cyrillic: true },
  { family: "Golos Text", kind: "sans", cyrillic: true },
  { family: "Jost", kind: "sans", cyrillic: true },
  { family: "IBM Plex Sans", kind: "sans", cyrillic: true },
  { family: "PT Serif", kind: "serif", cyrillic: true },
  { family: "Lora", kind: "serif", cyrillic: true },
  { family: "Playfair Display", kind: "serif", cyrillic: true },
  { family: "Cormorant Garamond", kind: "serif", cyrillic: true },
  { family: "Unbounded", kind: "display", cyrillic: true },
  { family: "DM Sans", kind: "sans", cyrillic: false },
  { family: "Poppins", kind: "sans", cyrillic: false },
  { family: "Space Grotesk", kind: "sans", cyrillic: false },
  // The ready styles' own families (kits/website/styles): Latin only — a Cyrillic site gets the nearest family that has the
  // letters. The same pairs as the inside themes (design-system/themes): Instrument Serif → Playfair Display, Plus Jakarta Sans → Manrope.
  { family: "Instrument Serif", kind: "serif", cyrillic: false, companion: "Playfair Display" },
  { family: "Plus Jakarta Sans", kind: "sans", cyrillic: false },
];

/** Families people name that are not on Google Fonts (or not in the table) → their kind. */
const KIND_HINTS: [RegExp, FontKind][] = [
  [/serif|garamond|times|georgia|baskerville|didot|bodoni|merriweather|cormorant|playfair|lora|newsreader|literata/i, "serif"],
  [/display|unbounded|bebas|anton|oswald/i, "display"],
];

const FALLBACK: Record<FontKind, string> = { sans: "Manrope", serif: "PT Serif", display: "Unbounded" };

const CYRILLIC_LANGS = new Set(["ru", "uk", "be", "bg", "sr", "mk", "kk", "ky", "tg", "mn"]);

export function needsCyrillic(lang: string): boolean {
  return CYRILLIC_LANGS.has(lang.toLowerCase().split("-")[0]);
}

/** Paid families a reference loads through @font-face → the free look-alike in the table (Futura PT → Jost). */
const ANALOGS: [RegExp, string][] = [
  [/helvetica|arial|sf ?pro|system-ui|-apple-system|segoe|graphik|gt ?america|suisse|neue ?haas|akzidenz|aktiv ?grotesk/i, "Inter"],
  [/futura|century ?gothic|twentieth ?century|spartan/i, "Jost"],
  [/gotham|proxima/i, "Montserrat"],
  [/canela|didot|bodoni|ogg\b|gt ?super/i, "Playfair Display"],
  [/garamond|caslon|sabon/i, "Cormorant Garamond"],
  [/tiempos|freight|chronicle/i, "Lora"],
];

/**
 * Any other Google Fonts family the site can self-host (lib/site-core/fonts-extra.ts, written by Apiway at
 * assembly): a lookup by exact name. Apiway passes the Google Fonts list; the site passes its own extras.
 */
export type FontLookup = (family: string) => FontInfo | undefined;
/** A family of fonts-extra.ts: its info and next/font's style. */
export type ExtraFont = FontInfo & { style: { fontFamily: string } };

/** The table's family for a name — exact, a Google Fonts family (`google`), a site's own build of a table family ("NotionInter", "Inter Variable"), or a paid family's analog. */
export function knownFont(wanted: string, google?: FontLookup): FontInfo | undefined {
  const flat = (x: string) => x.toLowerCase().replace(/[\s_-]+/g, "");
  const analog = ANALOGS.find(([re]) => re.test(wanted))?.[1];
  return (
    FONT_TABLE.find((f) => f.family.toLowerCase() === wanted.trim().toLowerCase()) ??
    google?.(wanted.trim()) ??
    FONT_TABLE.find((f) => flat(wanted).includes(flat(f.family))) ??
    (analog ? FONT_TABLE.find((f) => f.family === analog) : undefined)
  );
}

/**
 * The family the site actually uses for `wanted` in language `lang`: a table family, or — with `google` —
 * the free Google family itself (T1: the reference's Open Sans became Manrope because it was not in the table).
 */
export function resolveFont(wanted: string, lang: string, google?: FontLookup): FontInfo {
  const cyr = needsCyrillic(lang);
  const hit = knownFont(wanted, google);
  if (hit && (!cyr || hit.cyrillic)) return hit;
  const kind = hit?.kind ?? KIND_HINTS.find(([re]) => re.test(wanted))?.[1] ?? "sans";
  return FONT_TABLE.find((f) => f.family === (hit?.companion ?? FALLBACK[kind]))!;
}

/** A family's kind by its name, for a family outside the table ("Noto Serif" → serif). Pure. */
export function kindByName(family: string): FontKind {
  if (/sans/i.test(family)) return "sans";
  return KIND_HINTS.find(([re]) => re.test(family))?.[1] ?? "sans";
}
