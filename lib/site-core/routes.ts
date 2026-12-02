/**
 * The site map from the config: home, a page per service, portfolio + a page per case, prices (only
 * with real amounts; FAQ stays a section), contacts, the legal documents. A page exists only when it has content. Paths are
 * readable in the site's language (/uslugi/dizajn-proekt-kvartiry, /services/kitchen-design); a
 * second language will live under /<lang>/ — the default one has no prefix.
 */
import { hasAmount } from "./content";
import { legalDocs } from "./legal";
import { siteLocale } from "./locale";
import type { SiteConfig } from "./schema";
import { uniqueSlugs } from "./slug";
import { makeSiteT } from "./t";

export type PageKind = "home" | "services" | "service" | "portfolio" | "case" | "prices" | "contacts" | "legal" | "feature" | "pricing";

export type SitePage = {
  key: string;
  kind: PageKind;
  path: string;
  /** The page's name — menu, breadcrumbs, the base of its h1. */
  name: string;
  crumbs: { name: string; path: string }[];
  serviceId?: string;
  projectId?: string;
  legalId?: string;
  /** Sections on the page, in order; "page" = the page's own block (a service, a case, a document). */
  sections: string[];
};

const SEGMENTS: Record<string, Record<"services" | "portfolio" | "prices" | "contacts", string>> = {
  ru: { services: "uslugi", portfolio: "portfolio", prices: "ceny", contacts: "kontakty" },
  uk: { services: "poslugy", portfolio: "portfolio", prices: "cini", contacts: "kontakty" },
  de: { services: "leistungen", portfolio: "projekte", prices: "preise", contacts: "kontakt" },
  en: { services: "services", portfolio: "portfolio", prices: "prices", contacts: "contacts" },
};

export function buildRoutes(config: SiteConfig, lang = siteLocale(config).lang): SitePage[] {
  const t = makeSiteT(lang);
  const seg = SEGMENTS[lang] ?? SEGMENTS.en;
  const prefix = lang === siteLocale(config).lang ? "" : `/${lang}`;
  const home = { name: t("Home"), path: prefix || "/" };
  const pages: SitePage[] = [{ key: "home", kind: "home", path: home.path, name: config.business.name, crumbs: [], sections: config.home }];

  if (config.services.length) {
    const base = `${prefix}/${seg.services}`;
    const list = { name: t("Services"), path: base };
    pages.push({ key: "services", kind: "services", path: base, name: list.name, crumbs: [home, list], sections: ["services", "prices", "cta"] });
    const slugs = uniqueSlugs(config.services);
    config.services.forEach((s, i) => {
      const path = `${base}/${slugs[i]}`;
      pages.push({ key: `service:${s.id}`, kind: "service", path, name: s.name, crumbs: [home, list, { name: s.name, path }], serviceId: s.id, sections: ["page", "portfolio", "faq", "cta"] });
    });
  }
  if (config.portfolio.length) {
    const base = `${prefix}/${seg.portfolio}`;
    const list = { name: t("Portfolio"), path: base };
    pages.push({ key: "portfolio", kind: "portfolio", path: base, name: list.name, crumbs: [home, list], sections: ["portfolio", "reviews", "cta"] });
    const slugs = uniqueSlugs(config.portfolio.map((p) => ({ slug: p.slug, name: p.title })));
    config.portfolio.forEach((p, i) => {
      const path = `${base}/${slugs[i]}`;
      pages.push({ key: `case:${p.id}`, kind: "case", path, name: p.title, crumbs: [home, list, { name: p.title, path }], projectId: p.id, sections: ["page", "cta"] });
    });
  }
  // Rule 9/12: a prices page (and menu item) only with at least one real amount; FAQ is a section, never a page of its own.
  if (config.services.some((s) => hasAmount(s.price))) {
    const path = `${prefix}/${seg.prices}`;
    const name = t("Prices");
    pages.push({ key: "prices", kind: "prices", path, name, crumbs: [home, { name, path }], sections: ["prices", "faq", "cta"] });
  }
  // A product's site (the Web App kit): a page per feature and the plans page. The pages themselves are the kit's
  // (`app/product/[slug]`, `app/pricing`); listed here so the sitemap, the social picture, breadcrumbs and SEO know them.
  if (config.product) {
    for (const f of config.product.features) {
      const path = `${prefix}/product/${f.slug}`;
      pages.push({ key: `feature:${f.slug}`, kind: "feature", path, name: f.menu, crumbs: [home, { name: f.menu, path }], sections: [] });
    }
    const path = `${prefix}/pricing`;
    const name = t("Pricing");
    pages.push({ key: "pricing", kind: "pricing", path, name, crumbs: [home, { name, path }], sections: [] });
  }
  {
    // A product's contacts page is the kit's own `app/contacts` — the same address in every language.
    const path = `${prefix}/${config.product ? "contacts" : seg.contacts}`;
    const name = t("Contacts");
    pages.push({ key: "contacts", kind: "contacts", path, name, crumbs: [home, { name, path }], sections: ["contacts", "cta"] });
  }
  for (const doc of legalDocs(config)) {
    const path = `${prefix}/${doc.slug}`;
    pages.push({ key: `legal:${doc.id}`, kind: "legal", path, name: doc.title, crumbs: [home, { name: doc.title, path }], legalId: doc.id, sections: ["page"] });
  }
  return pages;
}

export function findPage(config: SiteConfig, path: string): SitePage | null {
  const clean = "/" + path.split(/[?#]/)[0].split("/").filter(Boolean).join("/");
  return buildRoutes(config).find((p) => p.path === clean) ?? null;
}

/** The main menu: the list pages that exist (a product's site: its plans; contacts live in its footer — nav.ts). */
export function menu(config: SiteConfig): { name: string; path: string }[] {
  return buildRoutes(config)
    .filter((p) => p.kind === "services" || p.kind === "portfolio" || p.kind === "prices" || p.kind === "pricing" || (p.kind === "contacts" && !config.product))
    .map((p) => ({ name: p.name, path: p.path }));
}

export function pathOf(config: SiteConfig, key: string): string | null {
  return buildRoutes(config).find((p) => p.key === key)?.path ?? null;
}
