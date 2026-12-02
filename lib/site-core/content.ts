/**
 * Content rules of the site core:
 *  - a section without the person's own content is not drawn — nothing is invented (no reviews → no
 *    reviews section, no team → no team section, trust numbers only from the config);
 *  - a `[[…]]` placeholder anywhere blocks publishing;
 *  - generated images only for atmosphere, backgrounds and service illustrations, and marked — never works or people;
 *  - "Own content: N%" with a badge per section: yours / rewritten by AI / written by AI / generated.
 */
import type { Media, Origin, SectionId, SiteConfig } from "./schema";

/** A real price — a number, not a legacy "on request" (rule 12: no data, no field). */
export const hasAmount = (price: { amount?: number; onRequest?: boolean } | undefined): boolean => price?.amount !== undefined && !price.onRequest;

/** The site's questions: a product's own (objections before signing up) when it has them, else the business's. */
export const faqOf = (config: SiteConfig): { q: string; a: string }[] => (config.product?.faq.length ? config.product.faq : config.faq);
/** Where those questions live in the config — the visual editor's address of each one. */
export const faqSlot = (config: SiteConfig): string => (config.product?.faq.length ? "product.faq" : "faq");

/** Does the section have something real to show? */
export function hasContent(config: SiteConfig, id: SectionId): boolean {
  const b = config.business;
  switch (id) {
    case "hero":
    case "cta":
      return true;
    case "services":
      return config.services.length > 0;
    case "prices":
      return config.services.some((s) => hasAmount(s.price));
    case "portfolio":
      return config.portfolio.length > 0;
    case "reviews":
      return config.reviews.length > 0;
    case "steps":
      return config.steps.length > 0;
    case "faq":
      return faqOf(config).length > 0;
    case "contacts":
      return !!(b.phone || b.email || b.address?.street || b.messenger || b.messengers.length);
    case "team":
      return config.team.length > 0;
    case "offer":
      return !!config.offer;
    case "clients":
      return config.clients.length > 0;
    case "stats":
      return b.stats.length > 0 || !!b.rating;
    case "about":
      return !!config.about?.text;
    case "gallery":
      return config.gallery.length > 0;
    case "video":
      return !!config.video;
  }
}

/** The sections of a list that are actually drawn (own sections always are — they are the person's). */
export function visibleSections(config: SiteConfig, ids: readonly string[]): string[] {
  return ids.filter((id) => id === "page" || id.startsWith("custom:") || hasContent(config, id as SectionId));
}

/**
 * The home page's sections. The hero is just another section: the built-in one is put first only when `home`
 * has none of its own — a `home` that names "hero" keeps it where it stands, and a `home` that starts with an
 * own section (`custom:<name>`, the reference's first screen rebuilt) is drawn exactly as written, with no
 * built-in hero above it. Older sites without "hero" in `home` still get it on top, as before.
 */
export function homeSectionIds(home: readonly string[]): string[] {
  return home.includes("hero") || home[0]?.startsWith("custom:") ? [...home] : ["hero", ...home];
}

// Placeholders ----------------------------------------------------------------------------------------------

export type Placeholder = { path: string; text: string };

const PLACEHOLDER = /\[\[[^\]]*\]\]|lorem ipsum/i;

/** Every `[[…]]` (or lorem ipsum) left in the config, with where it is — publishing waits until none. */
export function findPlaceholders(value: unknown, path = ""): Placeholder[] {
  if (typeof value === "string") return PLACEHOLDER.test(value) ? [{ path: path || "(root)", text: value.slice(0, 120) }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findPlaceholders(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => findPlaceholders(v, path ? `${path}.${k}` : k));
  return [];
}

/** A whole field that only stands in for missing data — "on request", "TBD", "N/A", "—" (rule 12: no data, no field). */
const STUB = /^\s*(on request|upon request|price on request|по запросу|цена по запросу|за запитом|auf anfrage|sur demande|a consultar|tbd|tba|n\/a|coming soon|скоро|—|–|-|0)\s*$/i;

export function findStubs(value: unknown, path = ""): Placeholder[] {
  if (typeof value === "string") return STUB.test(value) && value.trim() !== "" ? [{ path: path || "(root)", text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findStubs(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => findStubs(v, path ? `${path}.${k}` : k));
  return [];
}

// Where content came from -------------------------------------------------------------------------------------

type Unit = { origin: Origin; weight: number };

const text = (s: string | undefined, origin: Origin): Unit[] => (s && s.trim() ? [{ origin, weight: 1 }] : []);
const media = (m: Media | undefined): Unit[] => (m ? [{ origin: m.origin, weight: 1 }] : []);

/** The pieces of content of one section, each with its origin (texts and pictures count one each). */
export function sectionUnits(config: SiteConfig, id: SectionId): Unit[] {
  const b = config.business;
  switch (id) {
    case "hero":
      return [...text(config.hero.title || b.name, config.hero.origin), ...text(config.hero.subtitle || b.whatWeDo, config.hero.origin), ...media(config.hero.image)];
    case "services":
    case "prices":
      return config.services.flatMap((s) => [...text(s.name, s.origin), ...text(s.summary, s.origin), ...(id === "services" ? media(s.image) : [])]);
    case "portfolio":
      return config.portfolio.flatMap((p) => [...text(p.title, p.origin), ...text(p.summary, p.origin), ...p.images.slice(0, 1).flatMap((m) => media(m))]);
    case "reviews":
      return config.reviews.flatMap((r) => text(r.text, r.origin));
    case "steps":
      return config.steps.flatMap((s) => text(s.title + s.text, s.origin));
    case "faq":
      return config.faq.flatMap((f) => text(f.a, f.origin));
    case "team":
      return config.team.flatMap((p) => [...text(p.name + p.role, p.origin), ...media(p.photo)]);
    case "offer":
      return config.offer ? text(config.offer.title + config.offer.text, config.offer.origin) : [];
    case "about":
      return config.about ? [...text(config.about.text, config.about.origin), ...media(config.about.image)] : [];
    case "stats":
      return b.stats.flatMap((s) => text(s.value, s.origin));
    case "gallery":
      return config.gallery.flatMap((m) => media(m));
    case "video":
      return config.video ? [{ origin: config.video.origin, weight: 1 }] : [];
    case "clients":
    case "contacts":
    case "cta":
      return [{ origin: "own", weight: 1 }];
  }
}

export type SectionBadge = { id: SectionId; badge: Origin; own: number; total: number };

/**
 * "Own content: N%" — the share of texts and pictures that are the person's (their own, or theirs
 * rewritten by AI) among everything shown on the site, and a badge per section: the origin that
 * outweighs the others ("generated" wins as soon as a section has a generated picture — it must be seen).
 */
export function contentShare(config: SiteConfig, sections: readonly SectionId[] = SECTION_ORDER): { percent: number; sections: SectionBadge[] } {
  let own = 0;
  let total = 0;
  const out: SectionBadge[] = [];
  for (const id of sections) {
    if (!hasContent(config, id)) continue;
    const units = sectionUnits(config, id);
    if (!units.length) continue;
    const by: Record<Origin, number> = { own: 0, rewritten: 0, ai: 0, generated: 0 };
    for (const u of units) by[u.origin] += u.weight;
    const mine = by.own + by.rewritten;
    const sum = mine + by.ai + by.generated;
    own += mine;
    total += sum;
    const badge: Origin = by.generated ? "generated" : by.ai > mine ? "ai" : by.rewritten > by.own ? "rewritten" : "own";
    out.push({ id, badge, own: mine, total: sum });
  }
  return { percent: total ? Math.round((own / total) * 100) : 100, sections: out };
}

const SECTION_ORDER: SectionId[] = ["hero", "services", "prices", "portfolio", "reviews", "steps", "faq", "contacts", "team", "cta", "offer", "clients", "stats", "about", "gallery", "video"];

/**
 * Generated pictures where only real ones belong — works/cases and people (reviews and client logos
 * carry no generated pictures at all) — a blocking mistake. Generated illustrations ARE allowed on
 * service cards and as hero / about / CTA backgrounds (rule 23), always marked.
 */
export function misplacedGenerated(config: SiteConfig): Placeholder[] {
  const out: Placeholder[] = [];
  config.portfolio.forEach((p, i) => p.images.forEach((m, j) => m.origin === "generated" && out.push({ path: `portfolio[${i}].images[${j}]`, text: m.src })));
  config.team.forEach((p, i) => p.photo?.origin === "generated" && out.push({ path: `team[${i}].photo`, text: p.photo.src }));
  return out;
}
