/**
 * Stripe's REST API with the OWNER's key — plain fetch, no SDK to keep in step. Money goes to the owner's Stripe
 * account, never through Apiway. Server only.
 *
 * Where the key lives: the owner pastes it in the admin (Plans → Payments → Connect) and it is kept in the app's
 * own database (`billing_settings`), read only here. `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` in the
 * environment, when set, win. The key is never returned to a browser — only its last 4 characters.
 */
import { one } from "@/lib/db";

import { stripeForm } from "./rules";

export class StripeError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export type StripeSettings = {
  /** The secret key in use ("" = not connected). */
  key: string;
  /** The key comes from the environment — the admin cannot replace it. */
  fromEnv: boolean;
  account: string | null;
  accountId: string | null;
  allowLive: boolean;
  webhookId: string | null;
  webhookUrl: string | null;
  /** Every secret a webhook may be signed with: the environment's first, then the one "Connect" got from Stripe. */
  webhookSecrets: string[];
  portalConfig: string | null;
  report: unknown;
};

type Row = {
  allow_live: boolean;
  stripe_secret_key: string | null;
  stripe_account: string | null;
  stripe_account_id: string | null;
  stripe_webhook_id: string | null;
  stripe_webhook_url: string | null;
  stripe_webhook_secret: string | null;
  stripe_portal_config: string | null;
  stripe_report: unknown;
};

/** One read of the single settings row. Not cached: "Connect" changes it in the middle of a request. */
export async function stripeSettings(): Promise<StripeSettings> {
  const r = await one<Row>(
    "select allow_live, stripe_secret_key, stripe_account, stripe_account_id, stripe_webhook_id, stripe_webhook_url, stripe_webhook_secret, stripe_portal_config, stripe_report from billing_settings where id = 1",
  ).catch(() => null);
  const env = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  const envHook = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  return {
    key: env || r?.stripe_secret_key?.trim() || "",
    fromEnv: !!env,
    account: r?.stripe_account ?? null,
    accountId: r?.stripe_account_id ?? null,
    allowLive: !!r?.allow_live,
    webhookId: r?.stripe_webhook_id ?? null,
    webhookUrl: r?.stripe_webhook_url ?? null,
    webhookSecrets: [envHook, r?.stripe_webhook_secret?.trim() ?? ""].filter(Boolean),
    portalConfig: r?.stripe_portal_config ?? null,
    report: typeof r?.stripe_report === "string" ? JSON.parse(r.stripe_report) : (r?.stripe_report ?? null),
  };
}

export async function stripeConfigured(): Promise<boolean> {
  return !!(await stripeSettings()).key;
}

/** `key` — only for "Connect", which checks a key before it is saved. */
export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST" | "DELETE", path: string, params: Record<string, unknown> = {}, idempotencyKey?: string, key?: string): Promise<T> {
  const secret = key ?? (await stripeSettings()).key;
  if (!secret) throw new StripeError("Stripe is not connected.", 0);
  const body = stripeForm(params);
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && body.size ? `?${body}` : ""}`;
  const r = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${secret}`,
      ...(method === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
  });
  const json = (await r.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!r.ok) throw new StripeError(json.error?.message ?? `Stripe answered ${r.status}`, r.status);
  return json as T;
}
