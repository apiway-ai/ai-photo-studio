/**
 * What the admin says about the landing, in the owner's words: sections by their human names (never `hero`,
 * `cta`), and the «before publishing» notes translated — site-core's checks speak English and name places in
 * the config, which is the builder's language.
 */
import { query } from "@/lib/db";
import { publishChecks, type Issue } from "@/lib/site-core/checks";
import { contentShare } from "@/lib/site-core/content";
import { buildRoutes } from "@/lib/site-core/routes";
import { site } from "@/lib/site-core/site";

import { t } from "./t";

const SECTION: Record<string, string> = {
  hero: "First screen",
  services: "Services",
  prices: "Prices",
  portfolio: "Works",
  reviews: "Reviews",
  steps: "How it works",
  faq: "Questions and answers",
  contacts: "Contacts",
  team: "Team",
  cta: "Contact form",
  offer: "Offer",
  clients: "Clients",
  stats: "Numbers",
  about: "About",
  gallery: "Gallery",
  video: "Video",
  business: "About the company",
  leads: "Contact form",
};

export const sectionName = (id: string): string => (SECTION[id] ? t(SECTION[id]) : "");

/** One sentence per kind of problem; `{text}` — the piece of the site's own text it is about. */
const ISSUE: Record<string, string> = {
  "config.invalid": "Something in the landing's settings is filled in wrong — ask the builder to check it.",
  "content.example": "The landing still shows the sample texts — replace them with your own.",
  "content.placeholder": "A blank is left in the text: «{text}».",
  "content.stub": "«{text}» stands in for a real value — put the real one or remove the line.",
  "leads.no-email": "The contact form has no email field — messages cannot reach your mailing list.",
  "content.generated-misplaced": "A generated picture stands where only a real photo belongs — a work or a person.",
  "contacts.none": "The site shows no phone, email or messenger — visitors can only use the form.",
  "legal.email": "There is no email for questions about personal data.",
  "legal.country": "The company's country is not confirmed — the legal pages use neutral wording, without naming laws.",
  "legal.requisites.name": "Company details: the seller's name is missing.",
  "legal.requisites.inn": "Company details: the tax number (ИНН) is missing.",
  "legal.requisites.ogrn": "Company details: the registration number (ОГРН / ОГРНИП) is missing.",
  "legal.requisites.address": "Company details: the legal address is missing.",
  "legal.address": "The company's address is missing — the privacy policy needs it.",
  "legal.impressum.representative": "The legal notice names no responsible person.",
};

/** The quoted piece of the site's text inside a check's message ("Placeholder left: …", `…: "…" — …`). */
function quoted(message: string): string {
  return (message.match(/"([^"]*)"/)?.[1] ?? message.replace(/^[^:]*:\s*/, "")).slice(0, 80);
}

export type LandingNote = { text: string; where: string };

function note(i: Issue): LandingNote {
  const known = ISSUE[i.code];
  return {
    // An unknown kind keeps site-core's own sentence — better English than nothing.
    text: known ? t(known, { text: quoted(i.message) }) : i.message,
    where: sectionName(i.path.split(/[.[]/)[0]),
  };
}

export type LandingState = {
  ready: boolean;
  blocking: LandingNote[];
  warnings: LandingNote[];
  ownPercent: number;
  /** `title` — the heading the site itself gives the section, when it has its own. */
  sections: { name: string; title: string; badge: "own" | "rewritten" | "ai" | "generated" }[];
};

export function landingState(): LandingState {
  const { config } = site();
  const check = publishChecks(config);
  const share = contentShare(config);
  return {
    ready: check.ok,
    blocking: check.blocking.map(note),
    warnings: check.warnings.map(note),
    ownPercent: share.percent,
    sections: share.sections.map((s) => ({ name: sectionName(s.id) || s.id, title: config.titles[s.id] ?? "", badge: s.badge })),
  };
}

/**
 * Is there anything to read under «Messages from the site»? Only when some page of the site shows the contact
 * form (the section that carries it, not switched off on the home page) — or a real message already came.
 */
export async function hasSiteMessages(): Promise<boolean> {
  const { config } = site();
  const hidden = new Set<string>(config.hidden);
  if (buildRoutes(config).some((p) => p.sections.some((id) => id === "cta" && !(p.kind === "home" && hidden.has(id))))) return true;
  const rows = await query<{ id: string }>("select id::text as id from site_requests where not is_example limit 1").catch(() => []);
  return rows.length > 0;
}
