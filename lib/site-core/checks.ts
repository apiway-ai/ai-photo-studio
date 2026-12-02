/**
 * The one check Apiway (and the admin page) calls before publishing a site:
 *   blocking — placeholders and stub values ("on request", "TBD"…), sample content, generated pictures
 *   in place of real works or people, a lead form without an email field (rule 3 needs it);
 *   warnings — what the legal pack is missing (Russia: requisites), a site without any way to reach you.
 * Pure: pass the PARSED config (`SiteConfig.parse(input)`).
 */
import { contentShare, findPlaceholders, findStubs, misplacedGenerated } from "./content";
import { legalWarnings, type Issue } from "./legal";
import { SiteConfig, type SiteConfigInput } from "./schema";

export type { Issue } from "./legal";
export type PublishCheck = { ok: boolean; blocking: Issue[]; warnings: Issue[]; ownContentPercent: number };

export function publishChecks(input: SiteConfigInput | SiteConfig): PublishCheck {
  const parsed = SiteConfig.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      blocking: parsed.error.issues.map((i) => ({ code: "config.invalid", message: i.message, path: i.path.join(".") })),
      warnings: [],
      ownContentPercent: 0,
    };
  }
  const config = parsed.data;
  const blocking: Issue[] = [];
  if (config.example) blocking.push({ code: "content.example", message: "The site still shows the sample content — replace it with the business's own.", path: "example" });
  for (const p of findPlaceholders(config)) blocking.push({ code: "content.placeholder", message: `Placeholder left: ${p.text}`, path: p.path });
  // Only what the visitor reads: services, portfolio facts, texts — not ids, paths or settings.
  const shown = { business: { whatWeDo: config.business.whatWeDo, stats: config.business.stats }, hero: config.hero, offer: config.offer, services: config.services, portfolio: config.portfolio, faq: config.faq, steps: config.steps };
  for (const p of findStubs(shown)) blocking.push({ code: "content.stub", message: `A stand-in instead of real data: "${p.text}" — show nothing there instead.`, path: p.path });
  if (!config.leads.fields.includes("email")) blocking.push({ code: "leads.no-email", message: "The request form has no email field — requests cannot reach email marketing.", path: "leads.fields" });
  for (const p of misplacedGenerated(config)) blocking.push({ code: "content.generated-misplaced", message: "A generated picture stands in for a real work, person or service — only atmosphere and backgrounds may be generated.", path: p.path });
  const warnings = legalWarnings(config);
  const b = config.business;
  if (!b.phone && !b.email && !b.messenger && !b.messengers.length) warnings.push({ code: "contacts.none", message: "No phone, email or messenger — visitors can only use the form.", path: "business.phone" });
  // A made-up address (support@name.example) answers nobody: better none than a stand-in.
  if (b.email && /[@.]example(\.[a-z]+)?$/i.test(b.email.trim())) warnings.push({ code: "contacts.stand-in-email", message: `"${b.email}" is a stand-in address — put the real support address or leave it empty.`, path: "business.email" });
  return { ok: blocking.length === 0, blocking, warnings, ownContentPercent: contentShare(config).percent };
}
