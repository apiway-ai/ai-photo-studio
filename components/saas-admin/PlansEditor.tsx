"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btnCard, card, dialogLabel, input, panelTitle, StatusPill, Switch, textarea, useToast } from "@/apiway-kit/design-system";
import { savePlan } from "@/app/admin/plans/actions";
import { t } from "@/lib/app-billing/t";

export type EditablePlan = { id: string; name: string; blurb: string; month: number; year: number; hidden: boolean; extra: string[]; derived: string[]; payers: number };

/** The plans, one card each: name, short line, price per month and per year, extra lines, hidden. Saving sends the change to Stripe. */
export function PlansEditor({ plans, currency }: { plans: EditablePlan[]; currency: string }) {
  return (
    <div className={"grid grid-cols-1 gap-4 " + (plans.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2 xl:grid-cols-3")}>
      {plans.map((p) => (
        <PlanForm key={p.id} plan={p} currency={currency} />
      ))}
    </div>
  );
}

function PlanForm({ plan, currency }: { plan: EditablePlan; currency: string }) {
  const start0 = { name: plan.name, blurb: plan.blurb, month: String(plan.month), year: String(plan.year), extra: plan.extra.join("\n"), hidden: plan.hidden };
  const [saved, setSaved] = useState(start0);
  const [v, setV] = useState(start0);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const priceChanged = v.month !== saved.month || v.year !== saved.year;
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }));
  const id = (f: string) => `plan-${plan.id}-${f}`;
  return (
    <form
      className={card + " flex flex-col gap-3"}
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await savePlan({ planId: plan.id, ...v });
          if (!r.ok) return toast(t("Could not save — try again."), "error");
          setSaved(v);
          if (r.stripe === "failed") toast(t("Saved, but Stripe did not take it: {detail}", { detail: r.detail ?? "" }), "error");
          else toast(r.stripe === "sent" ? t("Saved and sent to Stripe.") : t("Saved"));
          router.refresh();
        });
      }}
    >
      <div className="flex min-h-[22px] items-center justify-between gap-2">
        <h3 className={panelTitle + " min-w-0 [overflow-wrap:anywhere]"}>{v.name || plan.name}</h3>
        {v.hidden ? <StatusPill tone="neutral" size="row">{t("Hidden from new customers")}</StatusPill> : null}
      </div>
      <div>
        <label className={dialogLabel} htmlFor={id("name")}>{t("Name")}</label>
        <input id={id("name")} value={v.name} onChange={(e) => set("name", e.target.value)} className={input + " max-sm:text-[16px]"} maxLength={60} />
      </div>
      <div>
        <label className={dialogLabel} htmlFor={id("blurb")}>{t("Short line")}</label>
        <input id={id("blurb")} value={v.blurb} onChange={(e) => set("blurb", e.target.value)} className={input + " max-sm:text-[16px]"} maxLength={200} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={dialogLabel + " whitespace-nowrap"} htmlFor={id("month")}>{t("Per month")}, {currency}</label>
          <input id={id("month")} inputMode="decimal" value={v.month} onChange={(e) => set("month", e.target.value)} className={input + " max-sm:text-[16px]"} />
        </div>
        <div>
          <label className={dialogLabel + " whitespace-nowrap"} htmlFor={id("year")}>{t("Per year")}, {currency}</label>
          <input id={id("year")} inputMode="decimal" value={v.year} onChange={(e) => set("year", e.target.value)} className={input + " max-sm:text-[16px]"} />
        </div>
      </div>
      {plan.payers > 0 ? (
        <p className={"text-pretty text-[12px] " + (priceChanged ? "rounded-app-xl bg-app-notice-warn px-3 py-2 text-app-foreground" : "text-app-ink-muted")}>
          {t("{n} customers pay this plan now. A new price is for new customers — those who pay keep their price.", { n: plan.payers })}
        </p>
      ) : null}
      <div>
        <span className={dialogLabel}>{t("What is included")}</span>
        {plan.derived.length ? (
          <ul className="mb-2 grid gap-1 text-[13px] text-app-foreground">
            {plan.derived.map((line) => (
              <li key={line} className="flex gap-2">
                <svg className="mt-[3px] shrink-0 text-app-ink-soft" width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 10l4 4 8-8" />
                </svg>
                <span className="min-w-0 text-pretty">{line}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <label className="mb-1.5 block text-[12px] text-app-ink-muted" htmlFor={id("extra")}>{t("Extra lines, one per line")}</label>
        <textarea id={id("extra")} value={v.extra} onChange={(e) => set("extra", e.target.value)} className={textarea + " min-h-16 max-sm:text-[16px]"} />
      </div>
      <div className="flex items-start gap-3">
        <Switch on={v.hidden} onToggle={(on) => set("hidden", on)} ariaLabel={t("Hidden from new customers")} />
        <span className="text-[13px]">
          {t("Hidden from new customers")}
          <span className="block text-[12px] text-app-ink-muted">{t("Those who already pay keep it.")}</span>
        </span>
      </div>
      <div className="mt-auto pt-1">
        <button type="submit" className={btnCard} disabled={!dirty || pending}>
          {pending ? t("Saving…") : t("Save")}
        </button>
      </div>
    </form>
  );
}
