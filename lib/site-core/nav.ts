/**
 * What the header and the footer link to. One list for both, so the footer repeats the header's menu in full.
 *
 * An ordinary site: its list pages (services, portfolio, prices, contacts), the button leads to the page's form.
 * A product's site (`config.product`, the Web App kit): «Product ▾» with a line per feature, «Pricing», «Sign in»
 * and the button «Start free» — sign-up is its one action; contacts and the blog live in the footer only.
 * An item with `children` is drawn as a dropdown by the frame. Pure.
 */
import { siteLocale } from "./locale";
import { buildRoutes, menu } from "./routes";
import type { SiteConfig } from "./schema";
import { makeSiteT } from "./t";

export type NavLink = { name: string; path: string; line?: string; icon?: string };
export type NavItem = NavLink & { children?: NavLink[] };
export type NavColumn = { key: string; title: string; links: NavLink[] };
export type SiteNav = {
  items: NavItem[];
  /** A product's «Sign in». */
  signIn: NavLink | null;
  /** The header's button. `href: null` — the page's own form (bits.tsx `leadHref`). */
  cta: { label: string; href: string | null };
  /** The footer's link columns, left to right (the documents' column is the frame's own). */
  columns: NavColumn[];
};

// ponytail: the product's sign-in, plans and blog addresses are the Web App kit's own pages (app/login, app/pricing,
// app/blog) — fixed here; make them data when a second product kit with other addresses appears.
const SIGN_IN = "/login";
const SIGN_UP = "/login?mode=signup&next=/app";
const BLOG = "/blog";
/** The id of the page's one form (sections-more.tsx `Cta`). */
const LEAD_ANCHOR = "lead";

export function siteNav(config: SiteConfig): SiteNav {
  const t = makeSiteT(siteLocale(config).lang);
  const routes = buildRoutes(config);
  const product = config.product;
  if (product) {
    const features: NavLink[] = product.features.map((f) => ({ name: f.menu, path: `/product/${f.slug}`, line: f.line, icon: f.icon }));
    const pricing = routes.find((p) => p.kind === "pricing")!;
    const contacts = routes.find((p) => p.kind === "contacts")!;
    return {
      items: [...(features.length ? [{ name: t("Product"), path: features[0].path, children: features }] : []), { name: pricing.name, path: pricing.path }],
      signIn: { name: t("Sign in"), path: SIGN_IN },
      cta: { label: t("Start free"), href: SIGN_UP },
      columns: [
        ...(features.length ? [{ key: "product", title: t("Product"), links: features.map(({ name, path }) => ({ name, path })) }] : []),
        { key: "company", title: t("Company"), links: [{ name: pricing.name, path: pricing.path }, { name: t("Blog"), path: BLOG }, { name: contacts.name, path: contacts.path }] },
      ],
    };
  }
  // A one-page site (a landing: no services, portfolio or prices pages): «Contacts» scrolls to this page's own form —
  // never a second page (owner, 2026-10-05). The contacts page stays an address for a button on a page without a form.
  const pages = menu(config);
  // (`menu` always ends with the contacts page: alone, it is the only one.)
  const onePage = pages.length === 1 && config.home.includes("cta") && !config.hidden.includes("cta");
  const items = onePage ? [{ ...pages[0], path: `/#${LEAD_ANCHOR}` }] : pages;
  const services = routes.filter((p) => p.kind === "service").slice(0, 8);
  return {
    items,
    signIn: null,
    cta: { label: config.leads.cta || t("Leave a request"), href: null },
    columns: [
      ...(items.length ? [{ key: "menu", title: t("Menu"), links: items }] : []),
      // The header's «Services» opened up: a line per service page.
      ...(services.length > 1 ? [{ key: "services", title: t("Services"), links: services.map((p) => ({ name: p.name, path: p.path })) }] : []),
    ],
  };
}
