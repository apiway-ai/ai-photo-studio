/**
 * /webhooks/stripe — events from the owner's Stripe account. Open to the internet, so nothing is read
 * before the signature checks out: against the signing secret "Connect" got from Stripe when it created the
 * endpoint, or STRIPE_WEBHOOK_SECRET when it is set. Each event is handled once; a failed one answers 500 so
 * Stripe retries it.
 */
import { NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { eventLedger, handleStripeEvent } from "@/lib/app-billing/billing";
import { processEventOnce, verifyStripeSignature } from "@/lib/app-billing/rules";
import { stripeSettings } from "@/lib/app-billing/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.text();
  const header = request.headers.get("stripe-signature");
  if (!(await stripeSettings()).webhookSecrets.some((secret) => verifyStripeSignature(body, header, secret))) {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  const event = JSON.parse(body) as { id: string; type: string; data: { object: Record<string, unknown> } };
  try {
    const r = await processEventOnce(eventLedger, event, () => handleStripeEvent(event));
    return NextResponse.json({ ok: true, [r]: true });
  } catch (e) {
    await apiway.reportError(e, { path: "/webhooks/stripe" });
    return NextResponse.json({ error: "Not handled yet" }, { status: 500 });
  }
}
