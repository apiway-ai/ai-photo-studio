/**
 * Stripe webhook rules, server only (node:crypto), tested on their own (lib/code-apps/saas-kit.test.ts):
 *   - a webhook event is handled once, and a failed one is retried (`processEventOnce`);
 *   - the webhook body is trusted only with a valid Stripe signature (`verifyStripeSignature`);
 *   - what "Connect" asks Stripe for is built here as plain data (the webhook, the customer portal, an upgrade,
 *     a downgrade from the next period), so it is checked without a Stripe account (saas-gates.test.ts).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

// Webhooks -------------------------------------------------------------------------------------------

/** Stripe's `Stripe-Signature: t=…,v1=…` over `${t}.${body}`, within 5 minutes. */
export function verifyStripeSignature(body: string, header: string | null, secret: string | undefined, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const ts = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex"));
  return parts.some(([k, v]) => {
    if (k !== "v1" || !v) return false;
    const got = Buffer.from(v);
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

/** Where events are remembered. `begin` → "new" the first time, "done" once handled. */
export type EventLedger = {
  begin: (id: string, type: string) => Promise<"new" | "done">;
  done: (id: string) => Promise<void>;
  failed: (id: string, error: string) => Promise<void>;
};

/**
 * Stripe delivers an event at least once — often twice. Handle it once; a handler that throws leaves the
 * event unfinished so Stripe's retry runs it again (answer 500). Handlers are upserts as well, so two
 * deliveries racing each other still land in the same state.
 */
export async function processEventOnce(ledger: EventLedger, event: { id: string; type: string }, handle: () => Promise<void>): Promise<"handled" | "duplicate"> {
  if ((await ledger.begin(event.id, event.type)) === "done") return "duplicate";
  try {
    await handle();
  } catch (e) {
    await ledger.failed(event.id, e instanceof Error ? e.message : String(e));
    throw e;
  }
  await ledger.done(event.id);
  return "handled";
}

/** Form-encodes Stripe's nested params: { line_items: [{ price: "x" }] } → line_items[0][price]=x. */
export function stripeForm(params: Record<string, unknown>): URLSearchParams {
  const out = new URLSearchParams();
  const add = (key: string, v: unknown) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => add(`${key}[${i}]`, x));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v)) add(`${key}[${k}]`, x);
    else out.append(key, String(v));
  };
  for (const [k, v] of Object.entries(params)) add(k, v);
  return out;
}

// Connecting Stripe — what we ask it for -----------------------------------------------------------------

/** Why a pasted key cannot be a Stripe secret key, before Stripe is asked at all. */
export function keyProblem(key: string): "empty" | "publishable" | "shape" | null {
  const k = key.trim();
  if (!k) return "empty";
  if (/^pk_/.test(k)) return "publishable";
  return /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,}$/.test(k) ? null : "shape";
}

/** Stripe calls the webhook from the internet: an https address that is not this laptop. */
export function reachableByStripe(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(u.host) && !/\.(local|test|localhost)$/.test(u.hostname);
  } catch {
    return false;
  }
}

/** The events the app lives on — nothing else is sent to it. */
export const WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
] as const;

export function webhookParams(url: string, appName: string): Record<string, unknown> {
  return { url, enabled_events: [...WEBHOOK_EVENTS], description: `${appName} — subscriptions`.slice(0, 200), metadata: { made_by: "apiway-app" } };
}

/** Does an endpoint Stripe already has send everything the app needs? */
export function webhookCovers(enabled: string[] | undefined): boolean {
  const have = new Set(enabled ?? []);
  return have.has("*") || WEBHOOK_EVENTS.every((e) => have.has(e));
}

/**
 * The customer portal: card, invoices, cancel at the end of the paid period, and switching between THESE plans'
 * prices (Stripe prorates by itself). Without products there is nothing to switch between.
 */
export function portalParams(input: { headline: string; returnUrl: string; products: { product: string; prices: string[] }[] }): Record<string, unknown> {
  const products = input.products.filter((p) => p.prices.length);
  return {
    business_profile: { headline: input.headline.slice(0, 60) },
    default_return_url: input.returnUrl,
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: products.length ? { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products } : { enabled: false },
    },
  };
}

/** Upgrade now: the new price replaces the old one and the difference for the rest of the period is charged at once. On a trial nothing is charged. */
export function upgradeParams(itemId: string, priceId: string, trialing: boolean): Record<string, unknown> {
  // `error_if_incomplete`: a declined card changes nothing (402), instead of leaving the new plan unpaid.
  return { items: [{ id: itemId, price: priceId }], cancel_at_period_end: false, ...(trialing ? { proration_behavior: "none" } : { proration_behavior: "always_invoice", payment_behavior: "error_if_incomplete" }) };
}

/** Downgrade from the next period: the paid period runs out on the current price, then the new one starts (Stripe's schedule). */
export function downgradeParams(phase: { start_date: number; end_date: number }, currentPrice: string, nextPrice: string): Record<string, unknown> {
  return {
    end_behavior: "release",
    phases: [
      { items: [{ price: currentPrice, quantity: 1 }], start_date: phase.start_date, end_date: phase.end_date },
      { items: [{ price: nextPrice, quantity: 1 }], iterations: 1 },
    ],
  };
}

/** "sk_test_…abcd" → "abcd": the only part of a key that is ever shown again. */
export function keyTail(key: string): string {
  return key.trim().slice(-4);
}
