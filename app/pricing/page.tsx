import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StartCta } from "@/app/custom/sections";
import { ComparisonTable } from "@/components/app-billing/ComparisonTable";
import { JsonLd, Section } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { PricingCards } from "@/components/saas/PricingCards";
import { plans } from "@/lib/app-billing/billing";
import { planFeatureLines } from "@/lib/app-billing/gates";
import { metadataFor } from "@/lib/site-core/metadata";
import { pageCtx } from "@/lib/saas/product";
import { t } from "@/lib/saas/site-t";
import { plansConfig } from "@/plans.config";

/** The line under the title — also the page's description for search, unless site.config.ts → seo.pricing gives its own. */
function lead(): string {
  const n = plansConfig.trialDays;
  return n > 0 ? t("Every plan starts with {n} free days. Change or cancel at any time.", { n }) : t("Simple plans. Change or cancel at any time.");
}

export async function generateMetadata(): Promise<Metadata> {
  const ctx = pageCtx("pricing");
  if (!ctx) return { robots: { index: false } };
  const meta = await metadataFor(ctx.page);
  return ctx.config.seo.pricing?.description ? meta : { ...meta, description: `${ctx.config.business.name}: ${lead()}` };
}

/** The questions people ask before they pay — the same for every product; the trial's length comes from the plans. */
function paymentFaq(): { q: string; a: string }[] {
  const n = plansConfig.trialDays;
  return [
    ...(n > 0 ? [{ q: t("Is there a free trial?"), a: t("Yes — every plan starts with {n} free days. You pay only if you stay.", { n }) }] : []),
    { q: t("How do I pay?"), a: t("By card. Payments are handled by Stripe — we never see or store your card number.") },
    { q: t("Can I cancel at any time?"), a: t("Yes — in your account, on the Billing tab. You keep access until the end of the paid period.") },
    { q: t("Can I change the plan later?"), a: t("Yes, at any time on the Billing tab. A higher plan starts at once, a lower one — from the next period.") },
    { q: t("What if I was charged by mistake?"), a: t("Write to us — the address is on the contacts page — and we will sort it out.") },
  ];
}

/**
 * The plans page: the cards with the month / year switch, the feature × plan table, the questions about payment and
 * the way in. Names, prices and «what's included» are the same data the cabinet and the admin show — an edit of a
 * plan in the admin changes this page too.
 */
export default async function PricingPage() {
  const ctx = pageCtx("pricing");
  if (!ctx) notFound();
  const shown = (await plans()).filter((p) => !p.hidden);
  const lines = Object.fromEntries(await Promise.all(shown.map(async (p) => [p.id, await planFeatureLines(p.id)] as const)));
  const faq = paymentFaq();
  const n = plansConfig.trialDays;
  return (
    <SiteFrame ctx={ctx}>
      <section className="s-wrap pb-[var(--s-space)] pt-8 md:pt-12">
        <div className="text-center">
          <h1 className="s-h1">{ctx.ty(ctx.config.titles["pricing-page"] ?? t("Plans and prices"))}</h1>
          <p className="s-lead mx-auto mt-5 mb-8 max-w-[52ch]">
            {lead()}
          </p>
          {/* The switch sits in the middle of the page; the cards read from the left inside. */}
          <div className="[&>ul]:text-start">
            <PricingCards plans={shown} lines={lines} currency={plansConfig.currency} locale={ctx.loc.lang} trialDays={n} />
          </div>
        </div>
      </section>
      <Section className="!pt-0">
        <h2 className="s-h2">{t("Compare the plans")}</h2>
        <ComparisonTable />
      </Section>
      <Section className="!pt-0">
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="s-h2">{t("Questions about payment")}</h2>
          <div className="s-faq s-line">
            {faq.map((f) => (
              <details key={f.q} className="border-b border-[var(--s-border)]">
                <summary className="flex min-h-[64px] items-center justify-between gap-6 py-4 text-[18px] font-medium">
                  <span>{ctx.ty(f.q)}</span>
                  <span className="s-faq-plus text-[26px] font-light leading-none" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="max-w-[70ch] pb-6 s-muted">{ctx.ty(f.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>
      <div className="[&>section]:!pt-0">
        <StartCta ctx={ctx} />
      </div>
      <JsonLd data={[{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }]} />
    </SiteFrame>
  );
}
