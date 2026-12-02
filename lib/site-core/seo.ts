/**
 * SEO of a page: title, description, one h1 with the page's main query and the city, and schema.org
 * JSON-LD (LocalBusiness with AggregateRating, Service with its price, FAQPage, BreadcrumbList).
 * Pure: the site's address comes in as `base` (lib/site-core/site.ts reads it from env / config).
 */
import { faqOf } from "./content";
import { formatPrice, siteLocale, typograph } from "./locale";
import type { SitePage } from "./routes";
import { buildRoutes } from "./routes";
import type { SiteConfig } from "./schema";

export type PageMeta = { title: string; description: string; h1: string; image: string | null; priceFrom: string };

function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
}

/** The h1: the main query (or the page name) and the city — "Дизайн интерьера в Казани", "Kitchen design in Leeds". */
export function headingFor(config: SiteConfig, name: string, query?: string): string {
  const { lang } = siteLocale(config);
  const b = config.business;
  let q = (query || name).trim();
  // A search query is written lowercase with the city as typed ("кухни на заказ москва"): the heading gets the
  // city's phrase or its proper spelling back, and a capital letter.
  const at = b.city ? q.toLowerCase().indexOf(b.city.toLowerCase()) : -1;
  if (at >= 0) q = `${q.slice(0, at)}${b.cityPhrase || b.city}${q.slice(at + b.city.length)}`.replace(/\s+/g, " ").trim();
  q = q.charAt(0).toUpperCase() + q.slice(1);
  // The city is already in (swapped in above, or in another case form: «Київ» → «у Києві»): never twice.
  if (at >= 0 || !b.city || q.toLowerCase().includes(b.city.toLowerCase().slice(0, 4)) || (b.cityPhrase && q.toLowerCase().includes(b.cityPhrase.toLowerCase()))) return q;
  if (b.cityPhrase) return `${q} ${b.cityPhrase}`;
  return lang === "ru" ? `${q} — ${b.city}` : `${q} in ${b.city}`;
}

/** A query that names the company ("da design ua контакти") — someone looking for the brand, not a heading. */
export function brandQuery(query: string | undefined, brand: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const b = norm(brand);
  return !!query && b.length >= 3 && norm(query).includes(b);
}

/** Letters in the heading's longest word — the hero sizes its h1 so that word fits its column whole. */
export function longestWord(text: string): number {
  return Math.max(4, ...text.split(/\s+/).map((w) => [...w].length));
}

export function pageMeta(config: SiteConfig, page: SitePage): PageMeta {
  const loc = siteLocale(config);
  const b = config.business;
  const service = page.serviceId ? config.services.find((s) => s.id === page.serviceId) : undefined;
  const project = page.projectId ? config.portfolio.find((p) => p.id === page.projectId) : undefined;
  const feature = page.kind === "feature" ? config.product?.features.find((f) => `feature:${f.slug}` === page.key) : undefined;
  const seo = service?.seo ?? project?.seo ?? config.seo[page.key] ?? {};
  // The h1 is a heading a person reads: never a navigational query that names the brand ("da design ua контакти
  // у києві"), and on contacts / documents the page's own name in the site's language ("Контакти"). The query
  // still goes into the meta title.
  const query = brandQuery(seo.query, b.name) ? undefined : seo.query;
  const h1 =
    page.kind === "home"
      ? // The first screen's own title (approved on the mock-up, written with the query's words) is the h1 — the
        // site shows what the person saw; without one, the query with the city.
        // A product's home says its slogan.
        config.hero.title.trim() || config.product?.slogan.trim() || headingFor(config, b.whatWeDo, query)
      : page.kind === "legal" || page.kind === "contacts" || page.kind === "pricing"
        ? page.name
        : feature
          ? feature.headline.trim() || feature.menu
          : headingFor(config, page.name, query);
  const baseDescription =
    service?.summary ||
    project?.summary ||
    feature?.text ||
    feature?.line ||
    (page.kind === "home" ? config.hero.subtitle || config.product?.sub || b.whatWeDo : `${page.name}. ${b.whatWeDo}`);
  const titleHead = page.kind === "contacts" && seo.query ? headingFor(config, page.name, seo.query) : h1;
  const title = seo.title || (page.kind === "home" ? `${h1} — ${b.name}` : `${titleHead} | ${b.name}`);
  const cheapest = config.services.filter((s) => s.price?.amount !== undefined).sort((a, z) => (a.price!.amount ?? 0) - (z.price!.amount ?? 0))[0];
  const priceFrom = service?.price ? formatPrice(service.price, loc) : page.kind === "home" || page.kind === "services" || page.kind === "prices" ? (cheapest ? formatPrice({ ...cheapest.price!, from: true }, loc) : "") : "";
  // A product's pages show the product: the feature's own screenshot, else the first one (a missing file is skipped by the picture's code).
  const image = service?.image?.src ?? project?.images[0]?.src ?? config.hero.image?.src ?? (feature?.shot || config.product?.features[0]?.shot || null);
  return {
    title: typograph(clip(title, 70), loc.lang),
    description: typograph(clip(seo.description || baseDescription, 160), loc.lang),
    h1: typograph(h1, loc.lang),
    image,
    priceFrom,
  };
}

// JSON-LD ------------------------------------------------------------------------------------------------------------

function abs(base: string, src: string): string {
  return /^https?:\/\//.test(src) ? src : `${base}${src.startsWith("/") ? "" : "/"}${src}`;
}

export function localBusinessLd(config: SiteConfig, base: string): Record<string, unknown> {
  const b = config.business;
  const loc = siteLocale(config);
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    // A product people sign up for is an organisation, not a place with a counter.
    "@type": config.product ? "Organization" : "LocalBusiness",
    "@id": `${base}/#business`,
    name: b.name,
    description: b.whatWeDo,
    url: base + "/",
  };
  if (b.logo) ld.logo = abs(base, b.logo.src);
  const image = config.hero.image?.src ?? config.portfolio[0]?.images[0]?.src;
  if (image) ld.image = abs(base, image);
  if (b.phone) ld.telephone = b.phone;
  if (b.email) ld.email = b.email;
  if (b.address?.street || b.city) {
    ld.address = {
      "@type": "PostalAddress",
      streetAddress: b.address?.street || undefined,
      addressLocality: b.address?.city || b.city || undefined,
      addressRegion: b.address?.region || undefined,
      postalCode: b.address?.postalCode || undefined,
      addressCountry: loc.country,
    };
  }
  if (b.geo) ld.geo = { "@type": "GeoCoordinates", latitude: b.geo.lat, longitude: b.geo.lng };
  if (b.serviceArea) ld.areaServed = b.serviceArea;
  if (b.hours.length) ld.openingHours = b.hours.map((h) => `${h.days} ${h.time}`);
  const sameAs = b.platforms.map((p) => p.url).filter((u) => /^https?:\/\//.test(u));
  if (sameAs.length) ld.sameAs = sameAs;
  if (b.rating && b.rating.count > 0) ld.aggregateRating = { "@type": "AggregateRating", ratingValue: b.rating.value, reviewCount: b.rating.count, bestRating: 5 };
  const priced = config.services.filter((s) => s.price?.amount !== undefined);
  if (priced.length) {
    const amounts = priced.map((s) => s.price!.amount!);
    ld.priceRange = `${Math.min(...amounts)}–${Math.max(...amounts)} ${loc.currency}`;
  }
  return ld;
}

export function serviceLd(config: SiteConfig, serviceId: string, base: string, path: string): Record<string, unknown> | null {
  const s = config.services.find((x) => x.id === serviceId);
  if (!s) return null;
  const loc = siteLocale(config);
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.name,
    description: s.summary || s.description || undefined,
    url: base + path,
    provider: { "@id": `${base}/#business` },
    areaServed: config.business.serviceArea || config.business.city || undefined,
  };
  if (s.image) ld.image = abs(base, s.image.src);
  if (s.price?.amount !== undefined) {
    ld.offers = {
      "@type": "Offer",
      priceCurrency: loc.currency,
      ...(s.price.from
        ? { priceSpecification: { "@type": "PriceSpecification", minPrice: s.price.amount, priceCurrency: loc.currency } }
        : { price: s.price.amount }),
      url: base + path,
    };
  }
  return ld;
}

export function faqLd(config: SiteConfig): Record<string, unknown> | null {
  const faq = faqOf(config);
  if (!faq.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function breadcrumbLd(page: SitePage, base: string): Record<string, unknown> | null {
  if (page.crumbs.length < 2) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: page.crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: base + (c.path === "/" ? "/" : c.path) })),
  };
}

/** Everything a page carries: the business everywhere, plus what the page is about. */
export function pageJsonLd(config: SiteConfig, page: SitePage, base: string): Record<string, unknown>[] {
  const out: (Record<string, unknown> | null)[] = [localBusinessLd(config, base), breadcrumbLd(page, base)];
  if (page.serviceId) out.push(serviceLd(config, page.serviceId, base, page.path));
  if (page.sections.includes("faq") && (page.kind === "prices" || page.kind === "home" || page.kind === "service") && faqOf(config).length) {
    // FAQPage once per site in Google's eyes — on the prices & questions page when it exists, else home.
    const faqHome = !buildRoutes(config).some((p) => p.kind === "prices");
    if (page.kind === "prices" || (page.kind === "home" && faqHome)) out.push(faqLd(config));
  }
  return out.filter((x): x is Record<string, unknown> => !!x);
}
