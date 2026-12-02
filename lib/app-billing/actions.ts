"use server";

/**
 * The customer's own plan buttons (the Billing tab). Every action checks who is calling — an action is a public
 * endpoint. Only the account's owner changes the plan.
 */
import { revalidatePath } from "next/cache";

import { apiway } from "@/apiway-kit/sdk";
import { currentUser } from "@/lib/app-auth/session";

import { apiwayTestPayments } from "./apiway-test";
import { accountOf, activeSubscription, billingMode, cancelPlan, changePlan, grantPlan, isAccountOwner, ownerTesting, plans, resumePlan } from "./billing";
import type { Interval } from "./plans";

export type PlanActionResult =
  | { ok: true; kind: "upgrade" | "downgrade" | "kept" | "test" | "canceled" | "resumed"; until?: string | null }
  | { ok: true; kind: "checkout"; url: string }
  | { ok: false; error: "signed-out" | "not-owner" | "not-configured" | "live-off" | "unknown-plan" | "card" | "failed" };

async function owner(): Promise<{ accountId: string } | { error: "signed-out" | "not-owner" }> {
  const user = await currentUser();
  if (!user) return { error: "signed-out" };
  if (!isAccountOwner(user)) return { error: "not-owner" };
  return { accountId: accountOf(user) };
}

/**
 * One button — the plan changes. Paying already: upgrade at once (the difference is charged), downgrade from the
 * next period. No subscription yet: Stripe Checkout. Payments not connected: on Apiway — Apiway's test payment page;
 * on a laptop the app's owner switches without paying (a manual grant); a customer is told payments are not set up.
 */
export async function changeMyPlan(planId: string, interval: Interval): Promise<PlanActionResult> {
  const who = await owner();
  if ("error" in who) return { ok: false, error: who.error };
  const plan = (await plans()).find((p) => p.id === planId);
  if (!plan) return { ok: false, error: "unknown-plan" };
  const month = interval === "year" ? "year" : "month";
  try {
    const mode = await billingMode();
    if (!mode.configured) {
      // On Apiway without Stripe: Apiway's test payment page — the full path a customer takes, no money moves.
      if (await apiwayTestPayments()) return { ok: true, kind: "checkout", url: `/billing/checkout?plan=${encodeURIComponent(plan.id)}&interval=${month}` };
      if (!(await ownerTesting())) return { ok: false, error: "not-configured" };
      await grantPlan(who.accountId, plan.id, null);
      revalidatePath("/app", "layout");
      return { ok: true, kind: "test" };
    }
    if (!mode.test && !mode.allowLive) return { ok: false, error: "live-off" };
    if ((await activeSubscription(who.accountId))?.source !== "stripe") {
      return { ok: true, kind: "checkout", url: `/billing/checkout?plan=${encodeURIComponent(plan.id)}&interval=${month}` };
    }
    const r = await changePlan(who.accountId, plan.id, month);
    revalidatePath("/app", "layout");
    return r.ok ? r : { ok: false, error: r.error === "no-subscription" ? "failed" : r.error };
  } catch (e) {
    await apiway.reportError(e, { path: "changeMyPlan" });
    return { ok: false, error: "failed" };
  }
}

/** Cancel: access stays until the end of the paid period (`until`). */
export async function cancelMyPlan(): Promise<PlanActionResult> {
  const who = await owner();
  if ("error" in who) return { ok: false, error: who.error };
  try {
    const r = await cancelPlan(who.accountId);
    revalidatePath("/app", "layout");
    return r.ok ? { ok: true, kind: "canceled", until: r.until } : { ok: false, error: "failed" };
  } catch (e) {
    await apiway.reportError(e, { path: "cancelMyPlan" });
    return { ok: false, error: "failed" };
  }
}

/** "Keep my plan" after a cancel. */
export async function resumeMyPlan(): Promise<PlanActionResult> {
  const who = await owner();
  if ("error" in who) return { ok: false, error: who.error };
  try {
    const ok = await resumePlan(who.accountId);
    revalidatePath("/app", "layout");
    return ok ? { ok: true, kind: "resumed" } : { ok: false, error: "failed" };
  } catch (e) {
    await apiway.reportError(e, { path: "resumeMyPlan" });
    return { ok: false, error: "failed" };
  }
}
