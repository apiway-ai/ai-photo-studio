/**
 * Pictures the site draws itself with next/og: the social picture of every page (1200×630, in the
 * site's colours and heading font, with the logo, the page title, the price "from" and a photo of the
 * page — three layouts, the passport picks one) and the icon set (a logo mark, or a monogram in the
 * brand colour when there is no logo or it is mostly text). Server only.
 *
 * Fonts: the heading font is fetched from Google Fonts as TTF (only the letters of this picture) —
 * satori cannot read woff2; offline, the bundled Liberation Sans (OFL, has Cyrillic) is used, so
 * Cyrillic never turns into boxes.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { resolveFont } from "./fonts-table";
import type { PageMeta } from "./seo";
import { site } from "./site";

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" };

const cache = (globalThis as unknown as { __ogCache?: Map<string, ArrayBuffer | null> }).__ogCache ?? new Map<string, ArrayBuffer | null>();
(globalThis as unknown as { __ogCache?: Map<string, ArrayBuffer | null> }).__ogCache = cache;

async function fetchWithTimeout(url: string, ms: number, init?: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}:${text}`;
  if (cache.has(key)) return cache.get(key)!;
  let data: ArrayBuffer | null = null;
  try {
    const css = await (await fetchWithTimeout(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}`, 3000)).text();
    const url = /src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/.exec(css)?.[1];
    if (url) data = await (await fetchWithTimeout(url, 3000)).arrayBuffer();
  } catch {
    data = null;
  }
  if (cache.size > 200) cache.clear();
  cache.set(key, data);
  return data;
}

async function bundledFont(bold: boolean): Promise<ArrayBuffer> {
  const file = path.join(process.cwd(), "public", "site-fonts", bold ? "LiberationSans-Bold.ttf" : "LiberationSans-Regular.ttf");
  const buf = await readFile(file);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

async function ogFonts(text: string): Promise<OgFont[]> {
  const { passport, loc } = site();
  const family = resolveFont(passport.fonts.heading.family, loc.lang).family;
  const [bold, regular] = await Promise.all([googleFont(family, 700, text), googleFont(family, 400, text)]);
  if (bold && regular) return [{ name: "Heading", data: bold, weight: 700, style: "normal" }, { name: "Heading", data: regular, weight: 400, style: "normal" }];
  return [
    { name: "Heading", data: await bundledFont(true), weight: 700, style: "normal" },
    { name: "Heading", data: await bundledFont(false), weight: 400, style: "normal" },
  ];
}

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif" };

/** A picture as a data URI satori can draw: a file of the site read from public/, or a fetched URL. WebP and AVIF are skipped. */
export async function imageData(src: string | null | undefined): Promise<string | null> {
  if (!src) return null;
  try {
    if (src.startsWith("/")) {
      const ext = path.extname(src.split("?")[0]).toLowerCase();
      if (!MIME[ext]) return null;
      const file = path.join(process.cwd(), "public", path.normalize(src).replace(/^(\.\.[/\\])+/, ""));
      if (!file.startsWith(path.join(process.cwd(), "public"))) return null;
      return `data:${MIME[ext]};base64,${(await readFile(file)).toString("base64")}`;
    }
    if (!/^https:\/\//.test(src)) return null;
    const res = await fetchWithTimeout(src, 4000);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(png|jpeg|svg\+xml|gif)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 6_000_000 ? null : `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/** The page's social picture. */
export async function ogImage(meta: PageMeta, heading: string): Promise<ImageResponse> {
  const { config, passport } = site();
  const c = passport.colors.scheme === "dark" && passport.colors.dark ? passport.colors.dark : passport.colors.light;
  const [photo, logo] = await Promise.all([imageData(meta.image), config.business.logo ? imageData(config.business.logo.src) : Promise.resolve(null)]);
  const layout = photo ? passport.og.layout : "type";
  const name = config.business.name;
  const text = heading + name + meta.priceFrom + "0123456789 ";
  const fonts = await ogFonts(text);
  const size = heading.length > 60 ? 52 : heading.length > 36 ? 62 : 74;

  const brand = logo ? <img src={logo} height={56} style={{ objectFit: "contain", maxWidth: 320 }} /> : <div style={{ fontSize: 30, fontWeight: 700 }}>{name}</div>;
  const price = meta.priceFrom ? <div style={{ fontSize: 34, fontWeight: 400, marginTop: 24, opacity: 0.85 }}>{meta.priceFrom}</div> : null;

  let body;
  if (layout === "split" && photo) {
    body = (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", color: "#ffffff" }}>
        <img src={photo} width={1200} height={630} style={{ position: "absolute", inset: 0, objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(0deg, rgba(0,0,0,.78) 0%, rgba(0,0,0,.25) 70%)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, width: "100%", height: "100%", position: "relative" }}>
          <div style={{ display: "flex" }}>{logo ? brand : <div style={{ fontSize: 30, fontWeight: 700 }}>{name}</div>}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.05, maxWidth: 1000 }}>{heading}</div>
            {price}
          </div>
        </div>
      </div>
    );
  } else if (layout === "photo" && photo) {
    body = (
      <div style={{ display: "flex", width: "100%", height: "100%", background: c.bg, color: c.text }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, width: 680 }}>
          <div style={{ display: "flex" }}>{brand}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: Math.min(size, 64), fontWeight: 700, lineHeight: 1.05 }}>{heading}</div>
            {price}
          </div>
        </div>
        <img src={photo} width={520} height={630} style={{ objectFit: "cover" }} />
      </div>
    );
  } else {
    body = (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 72, background: c.primary, color: c.primaryText }}>
        <div style={{ display: "flex" }}>{logo ? brand : <div style={{ fontSize: 30, fontWeight: 700 }}>{name}</div>}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: size + 6, fontWeight: 700, lineHeight: 1.04, maxWidth: 1040 }}>{heading}</div>
          {price}
        </div>
      </div>
    );
  }
  return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Heading" }}>{body}</div>, {
    width: 1200,
    height: 630,
    fonts,
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}

// Icons -----------------------------------------------------------------------------------------------------------

/** "Студия Линия" → "СЛ", "Nord" → "N". */
export function monogram(name: string): string {
  const words = name.replace(/[«»"“”„]/g, "").split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "A")[0];
  return letters.toUpperCase();
}

function iconColors(): { bg: string; fg: string } {
  const { passport } = site();
  const c = passport.colors.light;
  return { bg: c.primary, fg: c.primaryText };
}

/** An icon of `size` px: the logo mark on a light tile, else the monogram on the brand colour. `maskable` keeps a safe zone. */
export async function iconImage(size: number, opts: { maskable?: boolean; rounded?: boolean } = {}): Promise<ImageResponse> {
  const { config } = site();
  const logo = config.business.logo?.kind === "mark" ? await imageData(config.business.logo.src) : null;
  const { bg, fg } = iconColors();
  const letters = monogram(config.business.name);
  const pad = opts.maskable ? size * 0.2 : size * 0.12;
  const radius = opts.maskable ? 0 : opts.rounded ? size * 0.22 : 0;
  const fonts = [{ name: "Heading", data: await bundledFont(true), weight: 700 as const, style: "normal" as const }];
  return new ImageResponse(
    logo ? (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: "#ffffff", borderRadius: radius }}>
        <img src={logo} width={size - pad * 2} height={size - pad * 2} style={{ objectFit: "contain" }} />
      </div>
    ) : (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: bg, color: fg, borderRadius: radius, fontFamily: "Heading", fontWeight: 700, fontSize: (size - pad * 2) * (letters.length > 1 ? 0.62 : 0.8) }}>
        {letters}
      </div>
    ),
    { width: size, height: size, fonts },
  );
}

/** The same icon as SVG text (the monogram; a mark logo is embedded as an image). */
export function iconSvg(): string {
  const { config } = site();
  const { bg, fg } = iconColors();
  const logo = config.business.logo?.kind === "mark" ? config.business.logo.src : null;
  const esc = (s: string) => s.replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[ch]!);
  if (logo) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#fff"/><image href="${esc(logo)}" x="6" y="6" width="52" height="52"/></svg>`;
  const letters = monogram(config.business.name);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="system-ui,-apple-system,Segoe UI,Arial,sans-serif" font-weight="700" font-size="${letters.length > 1 ? 28 : 36}" fill="${fg}">${esc(letters)}</text></svg>`;
}

/** favicon.ico: one 48 px PNG inside an ICO container (every browser reads PNG-in-ICO). */
export async function faviconIco(): Promise<Buffer> {
  const png = Buffer.from(await (await iconImage(48, { rounded: true })).arrayBuffer());
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt8(48, 6);
  head.writeUInt8(48, 7);
  head.writeUInt8(0, 8);
  head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}
