"use client";

import { useState } from "react";

import { btn, btnGhost, card, StatusPill, tabItem, tabOff, tabOn, tabTrack } from "@/apiway-kit/design-system";
import { formatPrice, isFree, type Interval, type PlanDef } from "@/lib/app-billing/plans";
import { t } from "@/lib/app-billing/t";

/**
 * The plans inside the cabinet (Account): month / year, the current one marked, a paid one → Stripe
 * Checkout. With a Stripe subscription already running, changes go through Stripe's portal.
 */
export function PlanPicker({
  plans,
  currency,
  locale,
  current,
  hasStripeSubscription,
  trialDays,
}: {
  plans: PlanDef[];
  currency: string;
  locale: string;
  current: string | null;
  hasStripeSubscription: boolean;
  trialDays: number;
}) {
  const [interval, setInterval] = useState<Interval>("month");
  const shown = plans.filter((p) => !p.hidden || p.id === current);
  const hasYear = shown.some((p) => p.price.year > 0);
  return (
    <div className="grid gap-4">
      {hasYear ? (
        <div className={tabTrack + " max-w-[320px]"} role="tablist">
          {(["month", "year"] as const).map((i) => (
            <button key={i} type="button" role="tab" aria-selected={interval === i} onClick={() => setInterval(i)} className={tabItem + (interval === i ? tabOn : tabOff)}>
              {i === "month" ? t("Monthly") : t("Yearly")}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => {
          const amount = p.price[interval];
          const mine = p.id === current;
          return (
            <li key={p.id} className={card + " flex flex-col gap-3" + (p.highlight ? " ring-1 ring-app-foreground" : "")}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-medium">{p.name}</h3>
                {mine ? <StatusPill tone="ok" size="row">{t("Current plan")}</StatusPill> : p.highlight ? <StatusPill tone="info" size="row">{t("Most popular")}</StatusPill> : null}
              </div>
              <p className="text-[24px] font-semibold">
                {isFree(p) ? t("Free") : formatPrice(amount, currency, locale)}
                {!isFree(p) ? <span className="ml-1 text-[13px] font-normal text-app-ink-muted">{interval === "month" ? t("/ month") : t("/ year")}</span> : null}
              </p>
              {p.blurb ? <p className="text-pretty text-[13px] text-app-ink-muted">{p.blurb}</p> : null}
              <ul className="grid gap-1.5 text-[13px]">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span aria-hidden="true" className="text-app-ink-soft">—</span>
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-2">
                {mine || isFree(p) || amount <= 0 ? null : hasStripeSubscription ? (
                  <a href="/billing/portal" className={btnGhost + " w-full"}>{t("Change in billing")}</a>
                ) : (
                  <a href={`/billing/checkout?plan=${encodeURIComponent(p.id)}&interval=${interval}`} className={btn + " w-full"}>
                    {trialDays > 0 ? t("Start {n}-day free trial", { n: trialDays }) : t("Choose {plan}", { plan: p.name })}
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
