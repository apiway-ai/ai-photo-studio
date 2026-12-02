import { appConfig } from "@/app.config";
import { requireUser } from "@/lib/app-auth/session";
import { apiwayTestPayments } from "@/lib/app-billing/apiway-test";
import { accountOf, activeSubscription, billingMode, isAccountOwner, ownerTesting, plans, subscriptionsOf } from "@/lib/app-billing/billing";
import { featureLines, gates, usageOf } from "@/lib/app-billing/gates";
import { isFree } from "@/lib/app-billing/plans";
import { dateText } from "@/lib/i18n";
import { plansConfig } from "@/plans.config";

import { BillingPlans, type BillingView } from "./BillingPlans";

/**
 * The whole Billing tab of the account page: «You are on the X plan» / when it renews, the plans three in a row
 * (the current one outlined, with its usage and the next renewal inside), one button to change the plan, cancel
 * with a confirmation that names the date. Loads its own data — the page only places `<BillingTab />`.
 *
 * Paying already: «Upgrade» is at once (the difference is charged), «Downgrade» is from the next period. No
 * subscription: the button leads to Stripe Checkout. Payments not connected: on Apiway the button leads to Apiway's
 * test payment page; on a laptop the app's owner switches plans without paying; a customer elsewhere sees that
 * payments are not set up yet.
 */
export async function BillingTab() {
  const user = await requireUser("/app/account");
  const accountId = accountOf(user);
  const [sub, all, list, mode, history, usage, testing, viaApiway] = [
    await activeSubscription(accountId),
    await plans(),
    await gates(),
    await billingMode(),
    await subscriptionsOf(accountId),
    await usageOf(accountId),
    await ownerTesting(),
    await apiwayTestPayments(),
  ];
  const date = (v: string | null) => (v ? dateText(v) : null);
  const main = usage.find((u) => u.main) ?? usage[0] ?? null;
  const view: BillingView = {
    currency: plansConfig.currency,
    locale: appConfig.locale || "en",
    plans: all
      .map((p, rank) => ({ id: p.id, rank, name: p.name, blurb: p.blurb, month: p.price.month, year: p.price.year, hidden: !!p.hidden, free: isFree(p), lines: featureLines(all, list, p.id) }))
      .filter((p) => !p.hidden || p.id === sub?.planId),
    current: sub
      ? {
          planId: sub.planId,
          interval: sub.interval,
          status: sub.status,
          source: sub.source,
          trialEnd: sub.status === "trialing" ? date(sub.trialEnd) : null,
          periodEnd: date(sub.currentPeriodEnd),
          cancels: sub.cancelAtPeriodEnd,
          nextPlanId: sub.nextPlanId,
        }
      : null,
    usage: main ? { label: main.label, used: main.used, limit: main.limit } : null,
    // "stripe" — real buttons; "apiway" — Apiway's test payment page; "test" — the owner switches without paying;
    // "off" — a customer, payments not set up.
    mode: mode.configured ? (!mode.test && !mode.allowLive ? "closed" : "stripe") : viaApiway ? "apiway" : testing ? "test" : "off",
    testCard: mode.configured && mode.test,
    // The trial is for a first subscription only (startCheckout decides the same way).
    trialDays: history.some((s) => s.source === "stripe") ? 0 : plansConfig.trialDays,
    owner: isAccountOwner(user),
    portal: sub?.source === "stripe" || history.some((s) => s.source === "stripe"),
  };
  return <BillingPlans view={view} />;
}
