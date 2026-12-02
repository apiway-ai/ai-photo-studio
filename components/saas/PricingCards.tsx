"use client";

import { useState } from "react";

import { formatPrice, isFree, type Interval, type PlanDef } from "@/lib/app-billing/plans";
import { t } from "@/lib/saas/site-t";

/**
 * The site's plan cards in the site's own style (style.json): the month / year switch with the yearly saving, one
 * button per plan. `lines` — «what's included» of each plan, derived from the plan matrix (`planFeatureLines`), so a
 * card never promises what the plan does not give. A button leads to `/billing/checkout`: a visitor signs up first
 * and comes back to pay for the chosen plan; a customer who already pays lands on the Billing tab with it marked.
 */
export function PricingCards({ plans, lines, currency, locale, trialDays }: { plans: PlanDef[]; lines?: Record<string, string[]>; currency: string; locale: string; trialDays: number }) {
  const [interval, setInterval] = useState<Interval>("month");
  const hasYear = plans.some((p) => p.price.year > 0);
  // The best yearly saving among the plans, in whole percent: «Yearly · save 17%».
  const saving = Math.max(0, ...plans.filter((p) => p.price.year > 0 && p.price.month > 0).map((p) => Math.round((1 - p.price.year / (p.price.month * 12)) * 100)));
  return (
    <>
      {hasYear ? (
        <div className="inline-flex rounded-full border border-[var(--s-border)] p-1" role="tablist">
          {(["month", "year"] as const).map((i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={interval === i}
              onClick={() => setInterval(i)}
              className={"whitespace-nowrap rounded-full px-4 py-2 text-[14px] " + (interval === i ? "bg-[var(--s-primary)] text-[var(--s-primary-text)]" : "")}
            >
              {i === "month" ? t("Monthly") : t("Yearly")}
              {i === "year" && saving > 0 ? <span className="opacity-70"> · {t("save {n}%", { n: saving })}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => {
          const free = isFree(p);
          const yearly = interval === "year" && p.price.year > 0;
          const amount = yearly ? p.price.year : p.price.month;
          const href = free || amount <= 0 ? "/login?mode=signup&next=/app" : `/billing/checkout?plan=${encodeURIComponent(p.id)}&interval=${yearly ? "year" : "month"}`;
          return (
            <li key={p.id} className={"s-card flex flex-col gap-4 p-6 md:p-7" + (p.highlight ? " outline outline-2 outline-[var(--s-primary)]" : "")}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="s-h3">{p.name}</h3>
                {p.highlight ? <span className="whitespace-nowrap rounded-full bg-[var(--s-primary)] px-3 py-1 text-[12px] text-[var(--s-primary-text)]">{t("Most popular")}</span> : null}
              </div>
              <p className="whitespace-nowrap text-[36px] font-semibold leading-none">
                {free ? t("Free") : formatPrice(amount, currency, locale)}
                {!free ? <span className="s-muted ml-1.5 text-[15px] font-normal">{yearly ? t("/ year") : t("/ month")}</span> : null}
              </p>
              {p.blurb ? <p className="s-muted text-pretty text-[15px]">{p.blurb}</p> : null}
              <a href={href} className={(p.highlight ? "s-btn" : "s-btn s-btn-ghost") + " justify-center text-center [text-wrap:balance]"}>
                {free ? t("Start free") : trialDays > 0 ? t("Start {n}-day free trial", { n: trialDays }) : t("Choose {plan}", { plan: p.name })}
              </a>
              <ul className="grid gap-2.5 border-t border-[var(--s-border)] pt-5 text-[15px]">
                {(lines?.[p.id] ?? p.features).map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <svg className="mt-1 shrink-0" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 10l4 4 8-8" />
                    </svg>
                    <span className="text-pretty">{f}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </>
  );
}
