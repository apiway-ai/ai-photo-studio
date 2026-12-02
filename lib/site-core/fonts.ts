/**
 * The families of fonts-table.ts, self-hosted by next/font (downloaded at build, served by the site —
 * the visitor's browser never asks Google). Only the family a page uses is downloaded by the browser.
 * Any other Google Fonts family the passport names is in fonts-extra.ts (Apiway writes it at assembly;
 * to add one by hand, copy its pattern — next/font checks the name against the Google Fonts list at build).
 */
import {
  Cormorant_Garamond,
  DM_Sans,
  Golos_Text,
  IBM_Plex_Sans,
  Instrument_Serif,
  Inter,
  Jost,
  Lora,
  Manrope,
  Montserrat,
  Onest,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Poppins,
  PT_Serif,
  Rubik,
  Space_Grotesk,
  Unbounded,
} from "next/font/google";

import { EXTRA_FONTS } from "./fonts-extra";
import { resolveFont } from "./fonts-table";

// next/font wants literal options in every call — no shared object.
const manrope = Manrope({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const inter = Inter({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const montserrat = Montserrat({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const rubik = Rubik({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const onest = Onest({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const golos = Golos_Text({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const jost = Jost({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin", "cyrillic"], display: "swap", preload: false, weight: ["400", "500", "600", "700"] });
const ptSerif = PT_Serif({ subsets: ["latin", "cyrillic"], display: "swap", preload: false, weight: ["400", "700"] });
const lora = Lora({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const cormorant = Cormorant_Garamond({ subsets: ["latin", "cyrillic"], display: "swap", preload: false, weight: ["400", "500", "600", "700"] });
const unbounded = Unbounded({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin"], display: "swap", preload: false, weight: ["400", "500", "600", "700"] });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false });
const instrumentSerif = Instrument_Serif({ subsets: ["latin"], display: "swap", preload: false, weight: "400" });
const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", preload: false });

const LOADED: Record<string, { style: { fontFamily: string } }> = {
  Manrope: manrope,
  Inter: inter,
  Montserrat: montserrat,
  Rubik: rubik,
  Onest: onest,
  "Golos Text": golos,
  Jost: jost,
  "IBM Plex Sans": plex,
  "PT Serif": ptSerif,
  Lora: lora,
  "Playfair Display": playfair,
  "Cormorant Garamond": cormorant,
  Unbounded: unbounded,
  "DM Sans": dmSans,
  Poppins: poppins,
  "Space Grotesk": spaceGrotesk,
  "Instrument Serif": instrumentSerif,
  "Plus Jakarta Sans": plusJakarta,
};

/** The CSS font-family stack for a passport font in the site's language. */
export function fontStack(family: string, lang: string): { family: string; css: string } {
  const f = resolveFont(family, lang, (name) => EXTRA_FONTS.find((x) => x.family.toLowerCase() === name.toLowerCase()));
  const loaded = LOADED[f.family] ?? EXTRA_FONTS.find((x) => x.family === f.family) ?? manrope;
  const tail = f.kind === "serif" ? "Georgia, serif" : "system-ui, sans-serif";
  return { family: f.family, css: `${loaded.style.fontFamily}, ${tail}` };
}

/**
 * Every family the site has loaded → its CSS stack in the site's language. Only for the owner's preview: the visual
 * editor switches the site's fonts live by name (editor.ts "theme") — the faces are in the page's CSS already.
 */
export function fontStacks(lang: string): Record<string, string> {
  return Object.fromEntries([...Object.keys(LOADED), ...EXTRA_FONTS.map((f) => f.family)].map((family) => [family, fontStack(family, lang).css]));
}
