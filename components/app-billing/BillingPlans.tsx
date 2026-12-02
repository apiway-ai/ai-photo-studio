"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { btn, btnDangerGhost, btnGhost, card, ConfirmDialog, Notice, panelTitle, StatusPill, tabItem, tabOff, tabOn, tabTrack, useToast } from "@/apiway-kit/design-system";
import { cancelMyPlan, changeMyPlan, resumeMyPlan, type PlanActionResult } from "@/lib/app-billing/actions";
import { formatPrice, type Interval } from "@/lib/app-billing/plans";
import { t } from "@/lib/app-billing/t";

import { UsageBar } from "./UsageBar";

export type BillingView = {
  currency: string;
  locale: string;
  plans: { id: string; rank: number; name: string; blurb: string; month: number; year: number; hidden: boolean; free: boolean; lines: string[] }[];
  /** Dates come formatted from the server (one language, no mismatch between server and browser). */
  current: { planId: string; interval: Interval | null; status: string; source: "stripe" | "manual"; trialEnd: string | null; periodEnd: string | null; cancels: boolean; nextPlanId: string | null } | null;
  usage: { label: string; used: number; limit: number | null } | null;
  mode: "stripe" | "apiway" | "test" | "off" | "closed";
  testCard: boolean;
  trialDays: number;
  owner: boolean;
  portal: boolean;
};

const btnCancel = btnDangerGhost + " w-full";

const FAIL: Record<string, string> = {
  card: "The card was declined — update it in «Payment and invoices» and try again.",
  "not-owner": "Only the account's owner changes the plan.",
  "signed-out": "Sign in again to change the plan.",
  "not-configured": "Payments are not set up yet",
  "live-off": "Payments are not open yet",
};

type Ask = { kind: "upgrade" | "downgrade"; planId: string; name: string } | { kind: "cancel" } | null;

export function BillingPlans({ view }: { view: BillingView }) {
  const { current, plans, mode } = view;
  const query = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [interval, setInterval] = useState<Interval>(current?.interval ?? "month");
  const [ask, setAsk] = useState<Ask>(null);

  const mine = plans.find((p) => p.id === current?.planId) ?? null;
  const next = plans.find((p) => p.id === current?.nextPlanId) ?? null;
  const wanted = plans.find((p) => p.id === query.get("upgrade")) ?? null;
  const hasYear = plans.some((p) => p.year > 0);
  const paying = mode === "stripe" && current?.source === "stripe";
  const testGrant = (mode === "test" || mode === "apiway") && current?.source === "manual";
  const until = current?.trialEnd ?? current?.periodEnd ?? null;
  const canAct = view.owner && (mode === "stripe" || mode === "apiway" || mode === "test");

  const run = (action: () => Promise<PlanActionResult>) =>
    start(async () => {
      const r = await action();
      if (!r.ok) return toast(t(FAIL[r.error] ?? "Could not change the plan — try again in a minute."), "error");
      if (r.kind === "checkout") return void (window.location.href = r.url);
      if (r.kind === "downgrade") toast(r.until ? t("The plan will change on {date}.", { date: new Date(r.until).toLocaleDateString(view.locale, { dateStyle: "medium" }) }) : t("The plan is changed."));
      else if (r.kind === "canceled") toast(until && !testGrant ? t("The subscription is cancelled. Access stays until {date}.", { date: until }) : t("The subscription is cancelled."));
      else if (r.kind === "resumed") toast(t("The subscription goes on."));
      else if (r.kind === "kept") toast(t("Your plan stays as it is."));
      else toast(t("The plan is changed."));
      router.refresh();
    });

  /** One press: paying → ask first (money moves), otherwise straight away. */
  const choose = (p: BillingView["plans"][number], kind: "upgrade" | "downgrade") => (paying ? setAsk({ kind, planId: p.id, name: p.name }) : run(() => changeMyPlan(p.id, interval)));

  let second: string;
  if (!current) second = view.trialDays > 0 && mode === "stripe" ? t("The first {n} days are free — nothing is charged until the trial ends.", { n: view.trialDays }) : t("Choose a plan below to start.");
  else if (testGrant) second = mode === "apiway" ? t("Test payment — no money moved") : t("Test switch — no payment");
  else if (current.source === "manual") second = current.periodEnd ? t("Given by the team until {date}", { date: current.periodEnd }) : t("Given by the team — no payment");
  else if (current.cancels && until) second = t("Ends on {date} — it will not renew", { date: until });
  else if (current.trialEnd) second = t("Trial until {date}", { date: current.trialEnd });
  else second = current.periodEnd ? t("Renews on {date}", { date: current.periodEnd }) : "";
  if (next && current?.periodEnd) second += ` · ${t("From {date}: the {plan} plan", { date: current.periodEnd, plan: next.name })}`;

  return (
    <div className="grid gap-4">
      {query.get("checkout") === "done" && !current ? <Notice tone="ok" title={t("Payment received")}>{t("Your plan turns on in a few seconds.")}</Notice> : null}
      {query.get("billing") === "failed" || query.get("billing") === "no-customer" || query.get("billing") === "unknown-plan" ? (
        <Notice tone="danger" title={t("Could not open payment")}>{t("Try again in a minute.")}</Notice>
      ) : null}
      {wanted && wanted.id !== mine?.id ? <Notice tone="info" title={t("Available on the {plan} plan", { plan: wanted.name })} /> : null}
      {current?.status === "past_due" ? (
        <Notice tone="danger" title={t("Payment failed — update the card")} action={<a href="/billing/portal" className={btn}>{t("Update the card")}</a>}>
          {t("The plan stays on while the bank retries. Update the card so it does not stop.")}
        </Notice>
      ) : null}
      {mode === "test" ? (
        <Notice tone="info" title={t("Payments are not connected — you are testing")}>
          {t("The buttons switch your plan without paying, so you can click through what each plan gives. Customers will pay once Stripe is connected in the admin.")}
        </Notice>
      ) : null}
      {mode === "apiway" ? (
        <Notice tone="info" title={t("Test payments")}>
          {t("Payments run in Apiway's test mode: the payment page takes no money. Real payments start once Stripe is connected in the admin.")}
        </Notice>
      ) : null}
      {mode === "off" ? <Notice tone="warn" title={t("Payments are not set up yet")}>{t("The plans can be seen, but paying is not possible yet. Come back a little later.")}</Notice> : null}
      {mode === "closed" ? <Notice tone="warn" title={t("Payments are not open yet")}>{t("The owner has not turned on real payments yet.")}</Notice> : null}
      {view.testCard ? <Notice tone="info" title={t("Test mode")}>{t("No money is charged: pay with the test card 4242 4242 4242 4242, any future date, any CVC.")}</Notice> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-pretty text-[16px] font-medium text-app-foreground">{mine ? t("You are on the {plan} plan", { plan: mine.name }) : t("You have not chosen a plan yet")}</p>
          {second ? <p className="mt-1 text-pretty text-[13px] text-app-ink-muted">{second}</p> : null}
        </div>
        {hasYear ? (
          <div className="w-[260px] max-w-full">
          <div className={tabTrack + " bg-app-edge"} role="tablist">
            {(["month", "year"] as const).map((i) => (
              <button key={i} type="button" role="tab" aria-selected={interval === i} onClick={() => setInterval(i)} className={tabItem + (interval === i ? tabOn : tabOff)}>
                {i === "month" ? t("Monthly") : t("Yearly")}
              </button>
            ))}
          </div>
          </div>
        ) : null}
      </div>

      <ul className={"grid grid-cols-1 gap-4 " + (plans.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 xl:grid-cols-3")}>
        {plans.map((p) => {
          const amount = interval === "year" && p.year > 0 ? p.year : p.month;
          const per = interval === "year" && p.year > 0 ? t("/ year") : t("/ month");
          const isMine = p.id === mine?.id;
          const otherInterval = isMine && paying && current?.interval && current.interval !== interval && p[interval] > 0;
          const kind = mine ? (p.rank > mine.rank ? "upgrade" : "downgrade") : "upgrade";
          const buyable = !p.hidden && !p.free && p[interval] > 0;
          return (
            <li key={p.id} className={card + " flex flex-col gap-3" + (isMine ? " ring-2 ring-app-foreground" : "")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className={panelTitle}>{p.name}</h3>
                {isMine ? <StatusPill tone={current?.trialEnd ? "info" : "neutral"} size="row">{current?.trialEnd ? t("Trial") : t("Current plan")}</StatusPill> : null}
              </div>
              <p className="text-[26px] font-semibold leading-none text-app-foreground">
                {p.free ? t("Free") : formatPrice(amount, view.currency, view.locale)}
                {p.free ? null : <span className="ml-1 whitespace-nowrap text-[13px] font-normal text-app-ink-muted">{per}</span>}
              </p>
              {p.blurb ? <p className="text-pretty text-[13px] text-app-ink-muted">{p.blurb}</p> : null}
              <ul className="grid gap-1.5 text-[13px] text-app-foreground">
                {p.lines.map((line) => (
                  <li key={line} className="flex gap-2">
                    <svg className="mt-[3px] shrink-0 text-app-ink-soft" width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 10l4 4 8-8" />
                    </svg>
                    <span className="min-w-0 text-pretty">{line}</span>
                  </li>
                ))}
              </ul>

              {isMine ? (
                <div className="grid gap-2 rounded-app-xl bg-app-plane px-3.5 py-3">
                  {view.usage ? <UsageBar label={view.usage.label} used={view.usage.used} limit={view.usage.limit} locale={view.locale} /> : null}
                  {until && current?.source === "stripe" ? (
                    <p className="text-[12px] text-app-ink-muted">
                      {current.cancels ? t("Access until {date}", { date: until }) : current.trialEnd ? t("Trial ends: {date}", { date: until }) : t("Next renewal: {date}", { date: until })}
                    </p>
                  ) : null}
                  {testGrant ? <p className="text-[12px] text-app-ink-muted">{t("Test switch — no payment")}</p> : null}
                </div>
              ) : null}

              <div className="mt-auto grid gap-2 pt-1">
                {!view.owner ? null : isMine ? (
                  <>
                    {otherInterval ? (
                      <button type="button" className={btn + " w-full"} disabled={pending} onClick={() => choose(p, interval === "year" ? "upgrade" : "downgrade")}>
                        {interval === "year" ? t("Switch to yearly") : t("Switch to monthly")}
                      </button>
                    ) : null}
                    {next && paying ? (
                      <button type="button" className={btn + " w-full"} disabled={pending} onClick={() => run(() => changeMyPlan(p.id, current?.interval ?? "month"))}>
                        {t("Keep the {plan} plan", { plan: p.name })}
                      </button>
                    ) : null}
                    {paying && current?.cancels ? (
                      <button type="button" className={btn + " w-full"} disabled={pending} onClick={() => run(resumeMyPlan)}>
                        {t("Keep my plan")}
                      </button>
                    ) : paying ? (
                      <button type="button" className={btnCancel} disabled={pending} onClick={() => setAsk({ kind: "cancel" })}>
                        {t("Cancel subscription")}
                      </button>
                    ) : testGrant ? (
                      <button type="button" className={btnCancel} disabled={pending} onClick={() => run(cancelMyPlan)}>
                        {t("Switch off")}
                      </button>
                    ) : null}
                  </>
                ) : !buyable ? null : next?.id === p.id && current?.periodEnd ? (
                  <button type="button" className={btnGhost + " w-full"} disabled>
                    {t("From {date}", { date: current.periodEnd })}
                  </button>
                ) : mode === "stripe" && !paying ? (
                  // The first payment is a real link to Stripe Checkout (opens in a new tab on Cmd-click like any link).
                  <a href={`/billing/checkout?plan=${encodeURIComponent(p.id)}&interval=${interval}`} className={btn + " w-full"}>
                    {!mine && view.trialDays > 0 ? t("Start {n}-day free trial", { n: view.trialDays }) : mine ? (kind === "upgrade" ? t("Upgrade") : t("Downgrade")) : t("Choose {plan}", { plan: p.name })}
                  </a>
                ) : (
                  <button type="button" className={btn + " w-full"} disabled={pending || !canAct} onClick={() => choose(p, kind)}>
                    {mine ? (kind === "upgrade" ? t("Upgrade") : t("Downgrade")) : t("Choose {plan}", { plan: p.name })}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {!view.owner ? <p className="text-[13px] text-app-ink-muted">{t("Only the account's owner changes the plan.")}</p> : null}

      {view.portal && view.owner && mode !== "off" && mode !== "test" ? (
        <section className={card + " flex flex-wrap items-center justify-between gap-3"}>
          <div className="min-w-0">
            <h3 className="text-[14px] font-medium text-app-foreground">{t("Payment and invoices")}</h3>
            <p className="mt-0.5 text-pretty text-[13px] text-app-ink-muted">{t("Card, invoices and receipts — on Stripe's secure page.")}</p>
          </div>
          <a href="/billing/portal" className={btnGhost}>{t("Manage billing")}</a>
        </section>
      ) : null}

      <ConfirmDialog
        open={ask?.kind === "upgrade" || ask?.kind === "downgrade"}
        danger={false}
        title={ask && ask.kind !== "cancel" ? t("Switch to the {plan} plan?", { plan: ask.name }) : ""}
        description={
          current?.trialEnd
            ? t("The new plan starts now. Your trial goes on — nothing is charged until it ends.")
            : ask?.kind === "downgrade" && mine && current?.periodEnd
              ? t("You stay on the {plan} plan until {date}; the lower plan starts after that. Nothing is charged now.", { plan: mine.name, date: current.periodEnd })
              : t("The new plan starts now. The difference for the rest of the paid period is charged to your card at once.")
        }
        confirmLabel={t("Switch")}
        cancelLabel={t("Cancel")}
        onClose={() => setAsk(null)}
        onConfirm={() => {
          if (ask && ask.kind !== "cancel") {
            const planId = ask.planId;
            run(() => changeMyPlan(planId, interval));
          }
        }}
      />
      <ConfirmDialog
        open={ask?.kind === "cancel"}
        title={t("Cancel the subscription?")}
        description={until ? t("Access stays until {date}. After that the plan stops and nothing more is charged.", { date: until }) : t("The plan stops and nothing more is charged.")}
        confirmLabel={t("Yes, cancel")}
        cancelLabel={t("No, keep it")}
        onClose={() => setAsk(null)}
        onConfirm={() => run(cancelMyPlan)}
      />
    </div>
  );
}
