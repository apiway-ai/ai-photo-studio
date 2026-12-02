/**
 * Google Fonts families the site uses beyond fonts-table.ts — self-hosted by next/font like the table's
 * (downloaded at build). Apiway writes this file at assembly from style.json; empty = the table only.
 * Pattern for one family (next/font wants literal options in every call):
 *   import { Open_Sans } from "next/font/google";
 *   const f0 = Open_Sans({ subsets: ["latin", "cyrillic"], display: "swap", preload: false });
 *   export const EXTRA_FONTS: ExtraFont[] = [{ family: "Open Sans", kind: "sans", cyrillic: true, style: f0.style }];
 */
import type { ExtraFont } from "./fonts-table";

export const EXTRA_FONTS: ExtraFont[] = [];
