/**
 * The site's locale: `locale {country, languages, currency}` from site.config → typography, prices,
 * dates, addresses and the services a site uses in that country (maps, analytics, webmaster tools,
 * messengers, reviews). Pure functions — no config import, so Apiway can use them too.
 */
import type { Price, SiteConfig } from "./schema";

export type Loc = { lang: string; country: string; currency: string };

export function siteLocale(config: Pick<SiteConfig, "locale">): Loc {
  return { lang: config.locale.languages[0].toLowerCase().split("-")[0], country: config.locale.country.toUpperCase(), currency: config.locale.currency.toUpperCase() };
}

/** "ru-RU" — for Intl and og:locale ("ru_RU"). */
export function bcp47(loc: Loc): string {
  return `${loc.lang}-${loc.country}`;
}

// Typography -----------------------------------------------------------------------------------------

const NBSP = " ";
const RU_SHORT = "(?:[А-ЯЁа-яё]{1,2}|без|для|над|под|при|про|или|что|как|всё|все)";
/** Words where the е→ё is never ambiguous. */
const YO: [string, string][] = [
  ["еще", "ещё"], ["объем", "объём"], ["расчет", "расчёт"], ["отчет", "отчёт"], ["учет", "учёт"], ["счет", "счёт"],
  ["подъем", "подъём"], ["черный", "чёрный"], ["легкий", "лёгкий"], ["зеленый", "зелёный"], ["четкий", "чёткий"],
];
const RU_UNITS = "(?:₽|руб\\.?|%|м²|м2|м|км|кг|г|шт\\.?|см|мм|мин|ч|дн\\.?|лет|года?|р\\.)";

/** English words that never end a line: articles, short prepositions and conjunctions. */
const EN_SHORT = "(?:a|an|the|of|to|in|on|at|by|for|and|or|vs|is|as|if|no)";
const CAP = "[A-ZА-ЯЁ]";
const WORD = "[A-Za-zА-Яа-яЁё]";

/**
 * Line breaks with manners, for every language (owner, 2026-11-02: «имя и фамилия в одну строку… культура орфографии
 * переносов»): a first name stays with the surname («Антон Виборный», «A. Smith»), a number with its unit or word
 * («1 ноября», «10 days», «$2 / $10»), a dash, a slash or a middle dot never starts a line, and an English article or
 * short preposition never ends one. A name is two capitalised words standing alone — a run of three and more (a title
 * in Title Case) is left to break, or it would make one unbreakable line. Idempotent.
 */
export function keepTogether(text: string, lang: string): string {
  let s = text;
  // initials: «А. Виборный», «J. R. Tolkien»
  s = s.replace(new RegExp(`(^|[^A-Za-zА-Яа-яЁё])(${CAP}\\.)[ ](?=${CAP})`, "g"), `$1$2${NBSP}`);
  // a first name and a surname: exactly two capitalised words in a row, not part of a longer capitalised run
  const name = new RegExp(`^${CAP}${WORD}+(?:-${CAP}${WORD}+)?[,.:;!?»”)]*$`);
  const parts = s.split(" ");
  const cap = parts.map((w) => name.test(w));
  for (let i = 0; i + 1 < parts.length; i++) {
    const clean = !/[,.:;!?»”)]$/.test(parts[i]); // «Москва, Россия» is two places, not a name
    if (cap[i] && cap[i + 1] && clean && !cap[i - 1] && !cap[i + 2] && parts[i].length + parts[i + 1].length <= 26) {
      parts[i] = `${parts[i]}${NBSP}${parts[i + 1]}`;
      parts.splice(i + 1, 1);
      cap.splice(i + 1, 1);
    }
  }
  s = parts.join(" ");
  // a separator never opens a line: «… · Апивей», «$2 / $10»
  s = s.replace(/[ ]([/·|])/g, `${NBSP}$1`);
  // a number stays with what it counts or measures, in any language: «10 days», «24 октября», «$5 млн»
  s = s.replace(/(\d)[ ](?=[%$€₽£]|[A-Za-zА-Яа-яЁё])/g, `$1${NBSP}`);
  if (lang.toLowerCase().startsWith("en")) {
    const short = new RegExp(`(^|[\\s(“${NBSP}])(${EN_SHORT})[ ](?=\\S)`, "gi");
    s = s.replace(short, `$1$2${NBSP}`).replace(short, `$1$2${NBSP}`);
  }
  return s;
}

function quotes(text: string, open: string, close: string): string {
  return text.replace(/"([^"\n]*)"/g, `${open}$1${close}`);
}

/**
 * Makes a text right for its language: ru — «ёлочки», an em dash with a no-break space before it,
 * no-break spaces after short words and before units and ₽, ё in words where it is certain;
 * en — “curly quotes”, ’ apostrophes and a closed em dash. Idempotent; other languages get only the
 * ellipsis and dashes.
 */
export function typograph(text: string, lang: string): string {
  if (!text) return text;
  let s = keepTogether(text.replace(/\.\.\./g, "…"), lang);
  const l = lang.toLowerCase().split("-")[0];
  if (l === "ru" || l === "uk" || l === "be") {
    s = quotes(s, "«", "»");
    s = s.replace(/[  ]+[-–—][  ]+/g, `${NBSP}— `);
    s = s.replace(/(\d)[  ]*[-–][  ]*(\d)/g, "$1–$2");
    s = s.replace(new RegExp(`(\\d)[ ](?=${RU_UNITS}(?![А-Яа-яЁё]))`, "g"), `$1${NBSP}`);
    // a number stays with the word it counts: "6 недель", "12 лет"
    s = s.replace(/(\d)[ ](?=[А-Яа-яЁё])/g, `$1${NBSP}`);
    // twice: "и в дом" has two short words in a row
    const short = new RegExp(`(^|[\\s(«„${NBSP}])(${RU_SHORT})[ ](?=\\S)`, "g");
    s = s.replace(short, `$1$2${NBSP}`).replace(short, `$1$2${NBSP}`);
    for (const [from, to] of YO) {
      s = s.replace(new RegExp(`(^|[^А-Яа-яЁё])(${from})(?=[^А-Яа-яЁё]|$)`, "g"), (_, pre: string) => pre + to);
      const cap = from[0].toUpperCase() + from.slice(1);
      s = s.replace(new RegExp(`(^|[^А-Яа-яЁё])(${cap})(?=[^А-Яа-яЁё]|$)`, "g"), (_, pre: string) => pre + to[0].toUpperCase() + to.slice(1));
    }
    return s;
  }
  if (l === "en") {
    s = quotes(s, "“", "”");
    s = s.replace(/(\w)'(\w)/g, "$1’$2");
    s = s.replace(/[  ]+(?:--|[-–—])[  ]+/g, "—");
    return s;
  }
  if (l === "de") return quotes(s, "„", "“").replace(/[ ]+[-–][ ]+/g, " – ");
  if (l === "fr") return quotes(s, `«${NBSP}`, `${NBSP}»`);
  return s.replace(/[ ]+--[ ]+/g, " — ");
}

// Numbers, prices, dates -------------------------------------------------------------------------------

const PRICE_WORDS: Record<string, { from: string }> = {
  ru: { from: "от" },
  uk: { from: "від" },
  de: { from: "ab" },
  fr: { from: "à partir de" },
  es: { from: "desde" },
  en: { from: "from" },
};

export function formatMoney(amount: number, loc: Loc): string {
  try {
    return new Intl.NumberFormat(bcp47(loc), { style: "currency", currency: loc.currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${loc.currency}`;
  }
}

/** "от 12 000 ₽ за м²", "from $1,200 per room". Empty when there is no number — "on request" is a placeholder (rule 12). */
export function formatPrice(price: Price | undefined, loc: Loc): string {
  if (!price || price.onRequest || price.amount === undefined) return "";
  const w = PRICE_WORDS[loc.lang] ?? PRICE_WORDS.en;
  const money = formatMoney(price.amount, loc);
  // Intl already keeps "12 000 ₽" together; the Russian "от" must not be left alone at a line end either.
  const sep = loc.lang === "ru" || loc.lang === "uk" ? NBSP : " ";
  return [price.from ? w.from + sep + money : money, price.unit].filter(Boolean).join(" ");
}

export function formatDate(value: string | Date, loc: Loc, style: "long" | "short" = "long"): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(bcp47(loc), style === "long" ? { day: "numeric", month: "long", year: "numeric" } : { dateStyle: "short" }).format(d);
}

export function formatNumber(n: number, loc: Loc): string {
  return new Intl.NumberFormat(bcp47(loc)).format(n);
}

/** "85 м²" / "85 m²" — the site's square metre, spelled its way. */
export function formatArea(m2: number, loc: Loc): string {
  return `${formatNumber(m2, loc)}${NBSP}${loc.lang === "ru" || loc.lang === "uk" ? "м²" : "m²"}`;
}

// Addresses ------------------------------------------------------------------------------------------------

type Address = NonNullable<SiteConfig["business"]["address"]>;

/** The address in the order people of that country write it. */
export function formatAddress(a: Address | undefined, loc: Loc): string {
  if (!a) return "";
  const parts =
    loc.country === "RU" || loc.country === "BY" || loc.country === "KZ" || loc.country === "UA"
      ? [a.city, a.street]
      : loc.country === "US" || loc.country === "CA" || loc.country === "AU"
        ? [a.street, a.city, [a.region, a.postalCode].filter(Boolean).join(" ")]
        : [a.street, [a.postalCode, a.city].filter(Boolean).join(" ")];
  return parts.filter(Boolean).join(", ");
}

// Services by country (`markets`, like the platform catalogue) ---------------------------------------------------

export type MarketService = {
  id: string;
  kind: "map" | "analytics" | "webmaster" | "messenger" | "reviews";
  name: string;
  /** Lower-case country codes, or "*" for everywhere else. */
  markets: string[];
};

const RU_MARKET = ["ru", "by", "kz", "uz", "kg", "am"];

export const MARKET_SERVICES: MarketService[] = [
  { id: "yandex-maps", kind: "map", name: "Яндекс Карты", markets: RU_MARKET },
  { id: "google-maps", kind: "map", name: "Google Maps", markets: ["*"] },
  { id: "yandex-metrika", kind: "analytics", name: "Яндекс Метрика", markets: RU_MARKET },
  { id: "google-analytics", kind: "analytics", name: "Google Analytics", markets: ["*"] },
  { id: "yandex-webmaster", kind: "webmaster", name: "Яндекс Вебмастер", markets: RU_MARKET },
  { id: "google-search-console", kind: "webmaster", name: "Google Search Console", markets: ["*"] },
  { id: "telegram", kind: "messenger", name: "Telegram", markets: [...RU_MARKET, "ua"] },
  { id: "whatsapp", kind: "messenger", name: "WhatsApp", markets: ["*"] },
  { id: "yandex-maps", kind: "reviews", name: "Яндекс Карты", markets: RU_MARKET },
  { id: "2gis", kind: "reviews", name: "2ГИС", markets: ["ru", "kz"] },
  { id: "google", kind: "reviews", name: "Google", markets: ["*"] },
];

/** The first service of each kind for the country: its own market first, "*" otherwise. */
export function servicesFor(country: string): Record<MarketService["kind"], MarketService> {
  const c = country.toLowerCase();
  const out = {} as Record<MarketService["kind"], MarketService>;
  for (const kind of ["map", "analytics", "webmaster", "messenger", "reviews"] as const) {
    const list = MARKET_SERVICES.filter((s) => s.kind === kind);
    out[kind] = list.find((s) => s.markets.includes(c)) ?? list.find((s) => s.markets.includes("*"))!;
  }
  return out;
}

/** The map for the contacts section: an embed that needs no key, and a link to open it. */
export function mapLinks(query: string, country: string, geo?: { lat: number; lng: number }): { provider: string; embed: string; open: string } {
  const q = encodeURIComponent(query);
  if (servicesFor(country).map.id === "yandex-maps") {
    const ll = geo ? `&ll=${geo.lng},${geo.lat}&pt=${geo.lng},${geo.lat},pm2rdm` : "";
    return { provider: "yandex-maps", embed: `https://yandex.ru/map-widget/v1/?text=${q}&z=16${ll}`, open: `https://yandex.ru/maps/?text=${q}` };
  }
  const where = geo ? `${geo.lat},${geo.lng}` : q;
  return { provider: "google-maps", embed: `https://www.google.com/maps?q=${where}&output=embed`, open: `https://www.google.com/maps/search/?api=1&query=${where}` };
}

/** The review source as people say it: "Yandex Maps" → "Яндекс Картах" on a ru site. */
export function reviewSourceName(source: string, lang: string): string {
  const ru: Record<string, string> = { "yandex-maps": "Яндекс Картах", "2gis": "2ГИС", google: "Google", "google-maps": "Google Картах", avito: "Авито", "profi-ru": "Профи.ру" };
  const en: Record<string, string> = { "yandex-maps": "Yandex Maps", "2gis": "2GIS", google: "Google", "google-maps": "Google Maps", trustpilot: "Trustpilot", yelp: "Yelp" };
  return (lang === "ru" ? ru : en)[source] ?? source;
}
