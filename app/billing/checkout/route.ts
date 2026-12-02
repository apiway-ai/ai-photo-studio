/**
 * /billing/checkout?plan=pro&interval=month — the pricing buttons lead here: not signed in → /login and
 * back; signed in → Stripe Checkout. Stripe returns to /billing/checkout?session_id=… — the subscription
 * is read right away, so the plan is on before the webhook arrives. Someone who already pays lands on the
 * Billing tab with that plan marked: there one button upgrades or downgrades (never a second checkout). Without
 * Stripe, on Apiway: Apiway's test payment page instead, back here with ?apiway_test=… (lib/app-billing/apiway-test.ts).
 */
import { NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { originOf } from "@/lib/app-auth/google";
import { currentUser } from "@/lib/app-auth/session";
import { apiwayTestPayments, finishApiwayTestCheckout, startApiwayTestCheckout } from "@/lib/app-billing/apiway-test";
import { accountOf, startCheckout, syncSubscription } from "@/lib/app-billing/billing";
import { BILLING_TAB } from "@/lib/app-billing/plans";
import { stripe } from "@/lib/app-billing/stripe";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = originOf(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${origin}/login?mode=signup&next=${encodeURIComponent(url.pathname + url.search)}`);
  const tab = `${origin}${BILLING_TAB}`;

  // Back from Apiway's test payment page (lib/app-billing/apiway-test.ts).
  const testId = url.searchParams.get("apiway_test");
  if (testId) {
    const ok = await finishApiwayTestCheckout(user, testId).catch(async (e) => {
      await apiway.reportError(e, { path: "/billing/checkout" });
      return false;
    });
    return NextResponse.redirect(`${tab}&${ok ? "checkout=done" : "billing=failed"}`, 303);
  }

  const sessionId = url.searchParams.get("session_id");
  if (sessionId) {
    try {
      const s = await stripe<{ subscription: string | null; client_reference_id: string | null }>("GET", `checkout/sessions/${encodeURIComponent(sessionId)}`);
      if (s.subscription && s.client_reference_id === accountOf(user)) await syncSubscription(s.subscription, accountOf(user));
    } catch (e) {
      await apiway.reportError(e, { path: "/billing/checkout" }); // the webhook still brings it
    }
    return NextResponse.redirect(`${tab}&checkout=done`, 303);
  }

  const plan = url.searchParams.get("plan") ?? "";
  const interval = url.searchParams.get("interval") === "year" ? "year" : "month";
  try {
    const r = (await apiwayTestPayments()) ? await startApiwayTestCheckout(user, plan, interval, origin) : await startCheckout(user, plan, interval, origin);
    if ("url" in r) return NextResponse.redirect(r.url, 303);
    if (r.error === "free") return NextResponse.redirect(`${origin}/app`, 303);
    if (r.error === "has-subscription") return NextResponse.redirect(`${tab}&upgrade=${encodeURIComponent(plan)}`, 303);
    return NextResponse.redirect(`${tab}&billing=${r.error}`, 303);
  } catch (e) {
    await apiway.reportError(e, { path: "/billing/checkout" });
    return NextResponse.redirect(`${tab}&billing=failed`, 303);
  }
}
