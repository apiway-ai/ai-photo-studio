/**
 * The DATA SHAPE of a website: `site.config.ts` (what the site says — filled by Apiway from the brief
 * and the brand before the agent runs) and `style.json` (the style passport — how it looks).
 *
 * This file imports nothing but `zod`, so Apiway itself can import it as a plain data contract
 * (`@/app-kit/modules/site-core/lib/site-core/schema`) to build, validate and render a config —
 * without pulling in any of the site's runtime code.
 *
 * Content origin: every text or picture that came from somewhere carries `origin` — "own" (the
 * person's), "rewritten" (theirs, polished by AI), "ai" (written by AI), "generated" (an AI image,
 * only for atmosphere and backgrounds). Missing = "own". A string with `[[…]]` is a placeholder —
 * it blocks publishing (see checks.ts).
 */
import { z } from "zod";

export const ORIGINS = ["own", "rewritten", "ai", "generated"] as const;
export const Origin = z.enum(ORIGINS);
export type Origin = z.infer<typeof Origin>;

export const Media = z.object({
  src: z.string().min(1),
  alt: z.string().default(""),
  origin: Origin.default("own"),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  /** Focal point in % (the visual editor's "focus"): what stays in frame when the picture is cropped by its box. */
  focus: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
  /** Shown whole, never cropped by its box (a product shot on a plain ground, a drawing, a scheme). */
  whole: z.boolean().optional(),
  /** With `whole`: the picture's own plain ground (a hex colour) — the tile it stands in takes it. White when not given; "none" — no tile at all (a sample, a photograph with its own edges: whole, bare). */
  ground: z.union([z.string().regex(/^#[0-9a-fA-F]{3,8}$/), z.literal("none")]).optional(),
});
export type Media = z.infer<typeof Media>;

export const Price = z.object({
  amount: z.number().nonnegative().optional(),
  /** "from 12 000 ₽" */
  from: z.boolean().default(false),
  /** Said after the price as is: "за м²", "per hour". */
  unit: z.string().optional(),
  /** Legacy "on request" flag: the site shows NO price for it (no placeholders — rule 12). */
  onRequest: z.boolean().default(false),
});
export type Price = z.infer<typeof Price>;

/** Per-page SEO the brief approved: one main query and a few supporting ones, no overlaps between pages. */
export const PageSeo = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  /** The page's main search query — goes into the h1 (with the city). */
  query: z.string().optional(),
  extraQueries: z.array(z.string()).default([]),
});
export type PageSeo = z.infer<typeof PageSeo>;

export const Service = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Own slug; otherwise made from the name (transliterated for Cyrillic). */
  slug: z.string().optional(),
  summary: z.string().default(""),
  description: z.string().default(""),
  price: Price.optional(),
  /** What is included — short lines. */
  includes: z.array(z.string()).default([]),
  image: Media.optional(),
  seo: PageSeo.optional(),
  origin: Origin.default("own"),
});
export type Service = z.infer<typeof Service>;

export const Project = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().optional(),
  summary: z.string().default(""),
  description: z.string().default(""),
  images: z.array(Media).default([]),
  /** Services this work shows — links both ways between the service and the case. */
  serviceIds: z.array(z.string()).default([]),
  facts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  seo: PageSeo.optional(),
  origin: Origin.default("own"),
});
export type Project = z.infer<typeof Project>;

export const Review = z.object({
  author: z.string().min(1),
  text: z.string().min(1),
  rating: z.number().min(1).max(5).optional(),
  date: z.string().optional(),
  /** Where it was left: "yandex-maps", "google", "2gis", "site"… */
  source: z.string().optional(),
  url: z.string().optional(),
  origin: Origin.default("own"),
});

export const Person = z.object({
  name: z.string().min(1),
  role: z.string().default(""),
  photo: Media.optional(),
  bio: z.string().default(""),
  origin: Origin.default("own"),
});

export const Video = z.object({
  kind: z.enum(["file", "youtube", "rutube", "vk", "vimeo"]),
  /** A file URL, or the video's page / embed URL on the platform. */
  src: z.string().min(1),
  poster: z.string().optional(),
  title: z.string().default(""),
  origin: Origin.default("own"),
});

export const Requisites = z.object({
  /** "ИП", "ООО", "GmbH", "LLC"… */
  form: z.string().default(""),
  name: z.string().default(""),
  /** RU: ИНН. */
  inn: z.string().default(""),
  /** RU: ОГРН / ОГРНИП. */
  ogrn: z.string().default(""),
  address: z.string().default(""),
  /** EU: VAT id; DE: Handelsregister line; the person responsible (Impressum). */
  vat: z.string().default(""),
  register: z.string().default(""),
  representative: z.string().default(""),
});
export type Requisites = z.infer<typeof Requisites>;

export const LEAD_FIELDS = ["name", "phone", "email", "message"] as const;
export const MESSENGER_KINDS = ["whatsapp", "telegram", "viber"] as const;

/** Section ids. `custom:<name>` renders an own section from app/custom/sections.tsx. */
export const SECTION_IDS = [
  "hero",
  "services",
  "prices",
  "portfolio",
  "reviews",
  "steps",
  "faq",
  "contacts",
  "team",
  "cta",
  "offer",
  "clients",
  "stats",
  "about",
  "gallery",
  "video",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];
/** `custom:<name>`, or `custom:<name>@<n>` — a second copy of an own section (the visual editor's "Duplicate"), with its own slots. */
const SectionRef = z.union([z.enum(SECTION_IDS), z.string().regex(/^custom:[a-z][a-z0-9-]*(@[0-9]{1,3})?$/)]);

/**
 * What an own section says, addressable by the visual editor (lib/site-core/slots.ts): per section
 * (`custom:<name>` → `slots["<name>"]`), per key — a text, a picture (Media), a button `{ label, href }`
 * or a list of such records (cards). The component reads it with the Slot* helpers. A section's own switch or
 * number is a value too (the deck's `save: false`, a slide's `suggested: true`) — Apiway's editor checks a save
 * against THIS schema, so what a section may read must be written here.
 */
const SlotLeaf = z.union([z.string(), Media, z.object({ label: z.string(), href: z.string() }), z.boolean(), z.number()]);
/** A card of a list may hold a list of its own — a deck slide's `items`, a table's `rows` (rows of cells), a chart's `bars`. */
type SlotField = z.infer<typeof SlotLeaf> | SlotField[] | { [key: string]: SlotField };
const SlotField: z.ZodType<SlotField> = z.lazy(() => z.union([SlotLeaf, z.array(SlotField), z.record(z.string(), SlotField)]));
export const SlotValue = z.union([SlotLeaf, z.array(z.record(z.string(), SlotField))]);
export type SlotValue = z.infer<typeof SlotValue>;

/** The legal documents a site can have (legal.ts). */
export const LEGAL_IDS = ["privacy", "consent", "terms", "cookies", "offer", "returns", "impressum"] as const;

/**
 * One element's change made by hand in the visual editor, for one screen width (owner, 2026-10-01: «каждый элемент
 * двигать по канвасу, тянуть за ручки, и всё подстраивалось»). CSS px; absent = as the design draws it. It lies over
 * the design (lib/site-core/tweaks.ts → a style sheet), so a rebuild of the sections never loses it.
 */
export const Tweak = z.object({
  /** Margins: the element moved down / right — its neighbours make room (never an overlay). */
  mt: z.number().min(-2000).max(2000).optional(),
  ml: z.number().min(-2000).max(2000).optional(),
  /** The far margins — for an element held to the bottom / right of its box, where the near ones do not move it. */
  mb: z.number().min(-2000).max(2000).optional(),
  mr: z.number().min(-2000).max(2000).optional(),
  w: z.number().min(8).max(4000).optional(),
  h: z.number().min(8).max(4000).optional(),
  /** `h` is the box's exact height and a picture inside fills it (pictures); else a minimum height. */
  fit: z.boolean().optional(),
  fs: z.number().min(6).max(400).optional(),
  /** A block's children in this many equal columns (a form's fields in one column, cards in three…). */
  cols: z.number().int().min(1).max(6).optional(),
  /** An inline element (a link, a word) made inline-block so its margins and size apply. */
  ib: z.boolean().optional(),
  /** Not shown at this width. */
  hidden: z.boolean().optional(),
  /** A row's shares, left to right (its grid columns / its flex children) — a side of a block in a row was pulled
   *  and the neighbours took the rest. Wide screens only (from 1024 px): narrower rows stack as designed. */
  split: z.array(z.number().min(1).max(10000)).min(2).max(12).optional(),
  /** The look set in the editor's panels (capability `style`, slots.ts): heavier / slanted text, its colour, the
   *  background, the corner radius in px, a picture shown whole (not cropped by its box). */
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  ink: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  fill: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  round: z.number().min(0).max(200).optional(),
  whole: z.boolean().optional(),
});
export type Tweak = z.infer<typeof Tweak>;
export const TWEAK_DEVICES = ["desktop", "phone"] as const;
export type TweakDevice = (typeof TWEAK_DEVICES)[number];
const TweakMap = z.record(z.string().max(200), Tweak);

/**
 * A PRODUCT's site (the Web App kit): what the «Product ▾» menu, the home page and the page of each feature say.
 * Written by the spec's marketer pass and pasted here by the builder. A feature may arrive unwritten (empty
 * headline / text / bullets) — the site then shows its menu name and line, never an empty box.
 */
export const ProductFeature = z.object({
  /** /product/<slug> */
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  /** A lucide icon's component name ("CalendarCheck"); an unknown one draws a spark. */
  icon: z.string().default("Sparkles"),
  /** 2–3 words for the «Product ▾» menu. */
  menu: z.string().min(1),
  /** One line under it in the dropdown. */
  line: z.string().default(""),
  /** The outcome for the customer — not the screen's name. */
  headline: z.string().default(""),
  /** The pain → what changes. */
  text: z.string().default(""),
  bullets: z.array(z.string()).max(6).default([]),
  /** «was → now», only as a pair. */
  before: z.string().optional(),
  after: z.string().optional(),
  /** "/shots/<slug>.png" — a real screenshot of that screen of the cabinet; until the file exists a drawn window stands in. */
  shot: z.string().default(""),
  shotCaption: z.string().default(""),
  /** A key of plans.config.ts → gates: «on the {plan} plan» is derived from it, never typed. */
  gate: z.string().optional(),
});
export type ProductFeature = z.infer<typeof ProductFeature>;

export const Product = z.object({
  /** The home page's promise (its h1 when `hero.title` is empty). */
  slogan: z.string().default(""),
  /** Who it is for and how it differs. */
  sub: z.string().default(""),
  features: z.array(ProductFeature).max(12).default([]),
  /** Objections: price, moving data, difficulty, safety. */
  faq: z.array(z.object({ q: z.string().min(1), a: z.string().min(1) })).default([]),
  /** The final call to action — a title, a line, a button. No form. */
  cta: z.object({ title: z.string().default(""), text: z.string().default(""), button: z.string().default("") }).default({ title: "", text: "", button: "" }),
  /** One or two atmosphere photos of the niche — free-licence URLs or files of the site; never another product's screenshots. */
  photos: z.array(z.string().min(1)).max(4).default([]),
});
export type Product = z.infer<typeof Product>;

export const SiteConfig = z.object({
  /** True while the site shows sample content (the fictional studio) — never published like that. */
  example: z.boolean().default(false),
  business: z.object({
    name: z.string().min(1),
    /** The person's own phrase — the site says it under the name. */
    whatWeDo: z.string().min(1),
    logo: z
      .object({
        src: z.string().min(1),
        /** mark = a sign that works as a favicon; wordmark / text-heavy → the favicon is a monogram. */
        kind: z.enum(["mark", "wordmark", "text-heavy"]).default("wordmark"),
        /** light = a white / pale logo: on a light site the header gives it a dark backing to be seen. */
        tone: z.enum(["light", "dark"]).optional(),
      })
      .nullable()
      .default(null),
    city: z.string().default(""),
    /** The city as a phrase for headings: "в Казани", "in Leeds". */
    cityPhrase: z.string().default(""),
    serviceArea: z.string().default(""),
    address: z
      .object({
        street: z.string().default(""),
        city: z.string().default(""),
        region: z.string().default(""),
        postalCode: z.string().default(""),
      })
      .optional(),
    geo: z.object({ lat: z.number(), lng: z.number() }).optional(),
    phone: z.string().default(""),
    email: z.string().default(""),
    /** "Пн–Пт" / "10:00–20:00" pairs. */
    hours: z.array(z.object({ days: z.string(), time: z.string() })).default([]),
    /** Legacy single messenger — read together with `messengers` (links.ts `messengersOf`). */
    messenger: z
      .object({ kind: z.enum(MESSENGER_KINDS), value: z.string().min(1) })
      .nullable()
      .default(null),
    /** Where clients can write: icon links by the phone (header, footer, contacts); the first is the floating button on phones. */
    messengers: z.array(z.object({ kind: z.enum(MESSENGER_KINDS), value: z.string().min(1) })).max(3).default([]),
    /** Where the business is — ids like the Apiway platform catalogue (telegram, vk, instagram, yandex-maps…). */
    platforms: z.array(z.object({ id: z.string(), url: z.string() })).default([]),
    requisites: Requisites.optional(),
    /** "4.9 ★ · 127 reviews on Yandex Maps" — only real numbers from the brand. */
    rating: z
      .object({ source: z.string(), value: z.number().min(0).max(5), count: z.number().int().nonnegative(), url: z.string().optional() })
      .optional(),
    /** Trust numbers — ONLY from the brand ("12 years", "340 projects"). */
    stats: z.array(z.object({ value: z.string(), label: z.string(), origin: Origin.default("own") })).default([]),
    foundedYear: z.number().int().optional(),
  }),
  locale: z.object({
    /** ISO 3166-1 alpha-2: "RU", "DE", "US". Picks legal pack, maps, formats. */
    country: z.string().length(2),
    /**
     * A person confirmed the company's country (the brief's contacts step: "Company country: Ukraine — right?").
     * Only then do the legal pages name that country's laws; otherwise they are neutral (legal.ts). The
     * country is never taken from the site's language.
     */
    countryConfirmed: z.boolean().default(false),
    /** First = the site's language. More = later (URLs are ready: /en/…). */
    languages: z.array(z.string().min(2)).min(1),
    currency: z.string().length(3),
  }),
  /** A custom domain ("www.studio.ru") — canonical, sitemap and OG switch to it. */
  domain: z.string().nullable().default(null),
  analytics: z
    .object({ yandexMetrika: z.string().optional(), googleAnalytics: z.string().optional() })
    .default({}),
  verification: z.object({ yandex: z.string().optional(), google: z.string().optional() }).default({}),
  leads: z
    .object({
      /** Where a request goes besides the admin: Telegram (apiway.notify), email, the owner's other apps (event site.request). */
      to: z.array(z.enum(["telegram", "email", "app"])).default(["telegram", "email"]),
      email: z.string().default(""),
      /** Up to four, in this order on the form; the message is an optional textarea. Every request with an email also lands in the owner's email marketing. */
      fields: z.array(z.enum(LEAD_FIELDS)).min(1).max(4).default([...LEAD_FIELDS]),
      cta: z.string().default(""),
    })
    .default({ to: ["telegram", "email"], email: "", fields: [...LEAD_FIELDS], cta: "" }),
  legal: z
    .object({
      /** "2026-10-01" — the "Last updated" line of the templates. */
      updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      /** The original site's own legal pages (content import found them): shown VERBATIM instead of the templates. */
      imported: z
        .array(z.object({ id: z.enum(LEGAL_IDS), title: z.string().min(1), slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).optional(), text: z.string().min(1), from: z.string().optional() }))
        .default([]),
    })
    .default({ imported: [] }),
  /** A shop: the RU pack adds an offer and a returns page. */
  shop: z.boolean().default(false),
  hero: z
    .object({ title: z.string().default(""), subtitle: z.string().default(""), image: Media.optional(), origin: Origin.default("own") })
    .default({ title: "", subtitle: "", origin: "own" }),
  about: z.object({ title: z.string().default(""), text: z.string().min(1), image: Media.optional(), origin: Origin.default("own") }).optional(),
  offer: z.object({ title: z.string().min(1), text: z.string().default(""), cta: z.string().default(""), origin: Origin.default("own") }).optional(),
  services: z.array(Service).default([]),
  portfolio: z.array(Project).default([]),
  reviews: z.array(Review).default([]),
  team: z.array(Person).default([]),
  faq: z.array(z.object({ q: z.string().min(1), a: z.string().min(1), origin: Origin.default("own") })).default([]),
  steps: z.array(z.object({ title: z.string().min(1), text: z.string().default(""), origin: Origin.default("own") })).default([]),
  clients: z.array(z.object({ name: z.string().min(1), logo: z.string().optional() })).default([]),
  gallery: z.array(Media).default([]),
  video: Video.optional(),
  /** Content of own sections (`custom:<name>`), by section and key — see `SlotValue`. */
  slots: z.record(z.string().regex(/^[a-z][a-z0-9-]*(@[0-9]{1,3})?$/), z.record(z.string().regex(/^[a-z][a-z0-9-]*$/), SlotValue)).default({}),
  /** Home sections switched off in the visual editor: kept in `home` (and in the preview, hidden), not drawn on the site. */
  hidden: z.array(SectionRef).default([]),
  /** Home page: sections in order. Other pages have fixed sets (routes.ts). */
  home: z.array(SectionRef).default(["hero", "services", "portfolio", "stats", "steps", "reviews", "faq", "cta"]),
  /** Own section titles over the defaults. */
  titles: z.record(z.string(), z.string()).default({}),
  /** SEO per page key: "home", "services", "portfolio", "prices", "contacts" (services and cases carry their own). */
  seo: z.record(z.string(), PageSeo).default({}),
  /** Hand-made changes per element (slot) and screen width: phone = up to 767 px, desktop = wider. */
  tweaks: z.object({ desktop: TweakMap.default({}), phone: TweakMap.default({}) }).default({ desktop: {}, phone: {} }),
  /**
   * Set = the site of a product people sign up for (the Web App kit): the header becomes «Product ▾ · Pricing ·
   * Sign in · Start free», each feature gets a page, the home page has no request form. Absent on ordinary sites.
   */
  product: Product.optional(),
  /** Old site's addresses → the new ones (the brief's update path): the site answers 301 (proxy.ts). */
  redirects: z.array(z.object({ from: z.string().regex(/^\//), to: z.string().regex(/^\//) })).max(300).default([]),
});
export type SiteConfig = z.infer<typeof SiteConfig>;
export type SiteConfigInput = z.input<typeof SiteConfig>;

// Style passport ------------------------------------------------------------------------------------

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const Palette = z.object({
  bg: Hex,
  text: Hex,
  muted: Hex,
  primary: Hex,
  /** Text on a primary button. */
  primaryText: Hex,
  accent: Hex,
  /** A secondary surface — cards, bands. */
  surface: Hex,
  border: Hex,
});
export type Palette = z.infer<typeof Palette>;

/** Section variants the library has. The first is the default. */
export const VARIANTS = {
  hero: ["photo-full", "split", "text"],
  services: ["cards", "list"],
  prices: ["table", "cards"],
  portfolio: ["grid", "large"],
  reviews: ["cards", "quote"],
  steps: ["numbered", "line"],
  faq: ["accordion", "two-column"],
  contacts: ["map-side", "map-below"],
  team: ["grid", "row"],
  cta: ["band", "card"],
  offer: ["band", "card"],
  clients: ["row", "grid"],
  stats: ["row", "cards"],
  about: ["split", "text"],
  gallery: ["grid", "strip"],
  video: ["wide", "split"],
  footer: ["full", "compact"],
} as const satisfies Record<SectionId | "footer", readonly string[]>;

const variant = <K extends keyof typeof VARIANTS>(k: K) => z.enum(VARIANTS[k]).default(VARIANTS[k][0] as (typeof VARIANTS)[K][number]);

export const StylePassport = z.object({
  name: z.string().default("Basic minimalism"),
  /** default = Basic minimalism · own = from the person's site or logo · reference = like another site (nothing but tokens taken). */
  source: z.object({ kind: z.enum(["default", "own", "reference"]), url: z.string().optional() }).default({ kind: "default" }),
  mood: z.array(z.string()).default([]),
  colors: z.object({ scheme: z.enum(["light", "dark", "auto"]).default("light"), light: Palette, dark: Palette.optional() }),
  fonts: z.object({
    /** A Google Fonts family; checked against the site language (fonts-table.ts), replaced when it lacks the glyphs. */
    heading: z.object({
      family: z.string(),
      weight: z.number().int().default(600),
      /** "upper" — headings in capitals, as the reference sets them (cgikite.com). */
      case: z.enum(["none", "upper"]).default("none"),
      /** Letter spacing in em (capitals are usually opened up, e.g. 0.04). */
      tracking: z.number().min(-0.08).max(0.3).default(-0.015),
    }),
    body: z.object({ family: z.string(), weight: z.number().int().default(400) }),
    /** A heading level set in a family of its own (the style panel's H1 / H2 / H3); absent — the headings' family. */
    h1: z.object({ family: z.string() }).optional(),
    h2: z.object({ family: z.string() }).optional(),
    h3: z.object({ family: z.string() }).optional(),
  }),
  shape: z
    .object({
      radius: z.number().min(0).max(40).default(12),
      button: z.enum(["pill", "rounded", "square"]).default("pill"),
      buttonStyle: z.enum(["solid", "outline"]).default("solid"),
      /** Button label in capitals. */
      buttonCase: z.enum(["none", "upper"]).default("none"),
      shadow: z.enum(["none", "soft", "strong"]).default("none"),
      border: z.enum(["none", "hairline", "strong"]).default("hairline"),
    })
    .default({ radius: 12, button: "pill", buttonStyle: "solid", buttonCase: "none", shadow: "none", border: "hairline" }),
  rhythm: z
    .object({
      density: z.enum(["airy", "regular", "compact"]).default("regular"),
      contentWidth: z.number().min(880).max(1600).default(1200),
      sectionSpacing: z.enum(["s", "m", "l"]).default("m"),
    })
    .default({ density: "regular", contentWidth: 1200, sectionSpacing: "m" }),
  sections: z
    .object({
      hero: variant("hero"),
      services: variant("services"),
      prices: variant("prices"),
      portfolio: variant("portfolio"),
      reviews: variant("reviews"),
      steps: variant("steps"),
      faq: variant("faq"),
      contacts: variant("contacts"),
      team: variant("team"),
      cta: variant("cta"),
      offer: variant("offer"),
      clients: variant("clients"),
      stats: variant("stats"),
      about: variant("about"),
      gallery: variant("gallery"),
      video: variant("video"),
      footer: variant("footer"),
    })
    .partial()
    .default({}),
  images: z
    .object({
      ratio: z.enum(["4:3", "3:2", "1:1", "16:9", "4:5"]).default("4:3"),
      radius: z.number().min(0).max(40).default(12),
      treatment: z.enum(["none", "grayscale", "soft", "contrast"]).default("none"),
    })
    .default({ ratio: "4:3", radius: 12, treatment: "none" }),
  /** Motion presets (site-core's own, no libraries): reveal on scroll, picture zoom on card hover. prefers-reduced-motion always wins. */
  motion: z
    .object({
      reveal: z.enum(["none", "fade", "fade-up"]).default("fade-up"),
      hoverZoom: z.boolean().default(true),
      durationMs: z.number().int().min(150).max(900).default(400),
      easing: z.string().regex(/^[a-z0-9(),.\s-]{1,60}$/i).default("cubic-bezier(.2,.7,.2,1)"),
    })
    .default({ reveal: "fade-up", hoverZoom: true, durationMs: 400, easing: "cubic-bezier(.2,.7,.2,1)" }),
  /** The social picture's layout. */
  og: z.object({ layout: z.enum(["photo", "split", "type"]).default("photo") }).default({ layout: "photo" }),
});
export type StylePassport = z.infer<typeof StylePassport>;
export type StylePassportInput = z.input<typeof StylePassport>;

/** The chosen variant of a section (the passport's, else the library default). */
export function variantOf<K extends keyof typeof VARIANTS>(p: StylePassport, k: K): (typeof VARIANTS)[K][number] {
  return ((p.sections as Record<string, string | undefined>)[k] ?? VARIANTS[k][0]) as (typeof VARIANTS)[K][number];
}

/** The "Basic minimalism" passport — black on white, one grotesque, hairlines, pill buttons. */
export const BASIC_MINIMALISM: StylePassportInput = {
  name: "Basic minimalism",
  source: { kind: "default" },
  mood: ["calm", "clean", "confident"],
  colors: {
    scheme: "light",
    light: { bg: "#ffffff", text: "#0a0a0a", muted: "#5c5c5c", primary: "#0a0a0a", primaryText: "#ffffff", accent: "#0a0a0a", surface: "#f4f4f4", border: "#e4e4e4" },
    dark: { bg: "#0b0b0b", text: "#f5f5f5", muted: "#a3a3a3", primary: "#f5f5f5", primaryText: "#0b0b0b", accent: "#f5f5f5", surface: "#171717", border: "#2a2a2a" },
  },
  fonts: { heading: { family: "Manrope", weight: 600 }, body: { family: "Manrope", weight: 400 } },
  shape: { radius: 14, button: "pill", buttonStyle: "solid", shadow: "none", border: "hairline" },
  rhythm: { density: "regular", contentWidth: 1200, sectionSpacing: "m" },
  sections: { hero: "split" },
  images: { ratio: "4:3", radius: 14, treatment: "none" },
  og: { layout: "photo" },
};

/** The source of `site.config.ts` for a config — what Apiway writes into the app. */
export function renderSiteConfigSource(config: SiteConfigInput): string {
  return (
    `// Filled by Apiway from the brief and the brand. The site's core (lib/site-core) reads it — change\n` +
    `// what the site SAYS here; how it LOOKS is style.json. Approved by the person: change only on request.\n` +
    `import type { SiteConfigInput } from "@/lib/site-core/schema";\n\n` +
    `export const siteConfig: SiteConfigInput = ${JSON.stringify(config, null, 2)};\n`
  );
}
