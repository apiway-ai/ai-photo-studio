/**
 * The running site: `site.config.ts` and `style.json` parsed once (defaults filled in), and the
 * site's own address. Server side.
 *
 * The address is read ONLY from settings, never written in code:
 *   1. APIWAY_APP_DOMAIN — set by Apiway in both copies once the person's own domain is active (the
 *      published copy's APP_URL then is that domain too; APIWAY_CUSTOM_DOMAIN is an old alias);
 *   2. `domain` in site.config.ts;
 *   3. the published app's address (APP_URL, the preview's `--preview` dropped).
 * So a custom domain switches canonical, sitemap and social pictures by itself. While a custom domain
 * is set, the same site opened on its Apiway address says `noindex` (Apiway redirects it with a 301).
 */
import { headers } from "next/headers";

import { publishedUrl } from "@/lib/app-url";
import { siteConfig } from "@/site.config";
import passportJson from "@/style.json";

import { siteLocale, typograph, type Loc } from "./locale";
import { SiteConfig, StylePassport } from "./schema";
import { makeSiteT } from "./t";

type Site = { config: SiteConfig; passport: StylePassport; loc: Loc; t: (k: string) => string; ty: (s: string) => string };

const g = globalThis as unknown as { __site?: Site };

export function site(): Site {
  if (g.__site && process.env.NODE_ENV === "production") return g.__site;
  const config = SiteConfig.parse(siteConfig);
  const passport = StylePassport.parse(passportJson);
  const loc = siteLocale(config);
  g.__site = { config, passport, loc, t: makeSiteT(loc.lang), ty: (s) => typograph(s, loc.lang) };
  return g.__site;
}

const clean = (d: string | null | undefined) => (d ?? "").trim().replace(/^https?:\/\//, "").replace(/[/:].*$/, "");

/** The platform's domain (env) — its scheme and port come from APP_URL (local `.test` domains run on http:8088). */
const platformDomain = () => clean(process.env.APIWAY_APP_DOMAIN || process.env.APIWAY_CUSTOM_DOMAIN);

function customDomain(): string | null {
  return platformDomain() || clean(site().config.domain) || null;
}

/** The site's address for the outside world — canonical, sitemap, og:url. No trailing slash. */
export function siteUrl(): string {
  const env = platformDomain();
  if (env) {
    const pub = publishedUrl();
    if (pub && new URL(pub).hostname === env) return pub;
    return `https://${env}`;
  }
  const domain = customDomain();
  if (domain) return `https://${domain}`;
  return publishedUrl() || "http://localhost:3000";
}

/** Absolute address of a path on the site. */
export function absolute(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * May search engines index what is being served right now? Not the preview, not the sample content,
 * and not the Apiway address of a site that has its own domain.
 */
export async function indexable(): Promise<boolean> {
  if (process.env.APIWAY_SLOT === "preview") return false;
  if (site().config.example) return false;
  const domain = customDomain();
  if (!domain) return true;
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().split(":")[0].toLowerCase();
  return !host || host === domain.toLowerCase();
}
