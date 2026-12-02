/**
 * Test payments through Apiway — while the owner has not connected Stripe and the app runs on Apiway (preview or
 * published). The plan buttons lead to Apiway's test payment page: the customer sees the plan and the price, presses
 * Pay — no card is charged, no money moves — and comes back to /billing/checkout?apiway_test=<id>; the payment is
 * read back from Apiway and the plan switches on for one period («Test payment — no money moved»). Plans, limits and
 * gates work exactly as they will with Stripe. Connecting Stripe in the admin ends this mode by itself.
 */
import { apiway } from "@/apiway-kit/sdk";
import type { AuthUser } from "@/lib/app-auth/store";
import { plansConfig } from "@/plans.config";

import { accountOf, grantPlan, plans, type CheckoutResult } from "./billing";
import { isFree, type Interval } from "./plans";
import { stripeSettings } from "./stripe";

export async function apiwayTestPayments(): Promise<boolean> {
  if ((await stripeSettings()).key) return false;
  return !!process.env.APIWAY_APP_TOKEN && !!process.env.APIWAY_API_URL;
}

export async function startApiwayTestCheckout(user: AuthUser, planId: string, interval: Interval, origin: string): Promise<CheckoutResult> {
  const plan = (await plans()).find((p) => p.id === planId && !p.hidden);
  if (!plan) return { error: "unknown-plan" };
  if (isFree(plan) || plan.price[interval] <= 0) return { error: "free" };
  const r = await apiway.billing.testCheckout({
    accountId: accountOf(user),
    planId: plan.id,
    planName: plan.name,
    amount: plan.price[interval],
    currency: plansConfig.currency,
    interval,
    returnUrl: `${origin}/billing/checkout`,
  });
  return { url: r.url };
}

/** Back from Apiway's page: the payment is read from Apiway, never taken from the address bar. */
export async function finishApiwayTestCheckout(user: AuthUser, id: string): Promise<boolean> {
  const p = await apiway.billing.testPayment(id);
  if (p.status !== "paid" || p.accountId !== accountOf(user)) return false;
  const until = new Date();
  if (p.interval === "year") until.setFullYear(until.getFullYear() + 1);
  else until.setMonth(until.getMonth() + 1);
  await grantPlan(accountOf(user), p.planId, until.toISOString());
  return true;
}
