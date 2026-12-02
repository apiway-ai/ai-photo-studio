/**
 * "Connect" — one key from the owner, everything else is done here: the key is checked, the plans get their
 * products and prices, the webhook is created with the events the app needs (its signing secret is kept), and the
 * customer portal is set up so customers can switch between these plans and cancel. After it a test card works
 * without a single step in Stripe. "Check and repair" runs the same again. Server only; the admin's actions call it
 * after `requireAdmin()`.
 */
import { APP_NAME } from "@/lib/app";
import { appUrl, publishedUrl } from "@/lib/app-url";
import { query } from "@/lib/db";

import { freshPlans, priceRows, pushPlansToStripe } from "./billing";
import { featureLines, freshGates } from "./gates";
import { BILLING_TAB, isTestKey } from "./plans";
import { keyProblem, portalParams, reachableByStripe, webhookCovers, webhookParams } from "./rules";
import { stripe, StripeError, stripeSettings } from "./stripe";

/** One line of the report. `why`: "local" — Stripe cannot reach this address yet; "error" — `detail` is Stripe's own words. */
export type StepReport = { ok: boolean; count?: number; why?: "local" | "error"; detail?: string };
export type StripeReport = { at: string; test: boolean; products: StepReport; prices: StepReport; webhook: StepReport; portal: StepReport };

const failed = (e: unknown): StepReport => ({ ok: false, why: "error", detail: (e instanceof Error ? e.message : String(e)).slice(0, 300) });

export type ConnectResult = { ok: true; report: StripeReport } | { ok: false; error: "empty" | "publishable" | "shape" | "rejected" | "network" | "managed"; detail?: string };

/** Checks the key with Stripe, keeps it, then sets everything up. A wrong key is refused before anything is saved. */
export async function connectStripe(rawKey: string): Promise<ConnectResult> {
  const key = rawKey.trim();
  const problem = keyProblem(key);
  if (problem) return { ok: false, error: problem };
  if ((await stripeSettings()).fromEnv) return { ok: false, error: "managed" };
  let account: { id: string; email?: string | null; business_profile?: { name?: string | null } | null; settings?: { dashboard?: { display_name?: string | null } | null } | null };
  try {
    account = await stripe("GET", "account", {}, undefined, key);
  } catch (e) {
    if (e instanceof StripeError) return { ok: false, error: "rejected", detail: e.status === 401 ? undefined : e.message };
    return { ok: false, error: "network" };
  }
  const name = account.settings?.dashboard?.display_name || account.business_profile?.name || account.email || account.id;
  const before = await stripeSettings();
  if (before.accountId && before.accountId !== account.id) {
    // ponytail: ANOTHER Stripe account — its products, prices and customers are not there, so they are made anew.
    // Subscriptions paid in the old account stay as rows but no longer update; move them by hand if that ever happens.
    const live = !isTestKey(key);
    await query("delete from billing_prices where livemode = $1", [live]);
    await query("delete from billing_customers where livemode = $1", [live]);
  }
  // What was created under the previous key (webhook, portal) is looked up again under this one.
  await query(
    "update billing_settings set stripe_secret_key = $1, stripe_account = $2, stripe_account_id = $3, stripe_webhook_id = null, stripe_webhook_url = null, stripe_webhook_secret = null, stripe_portal_config = null, stripe_report = null where id = 1",
    [key, name, account.id],
  );
  return { ok: true, report: await repairStripe() };
}

/** Forgets the key (Stripe itself is not touched: products, customers and subscriptions stay there). */
export async function disconnectStripe(): Promise<void> {
  const s = await stripeSettings();
  if (s.webhookId && !s.fromEnv) await stripe("DELETE", `webhook_endpoints/${encodeURIComponent(s.webhookId)}`).catch(() => undefined);
  await query(
    "update billing_settings set stripe_secret_key = null, stripe_account = null, stripe_account_id = null, stripe_webhook_id = null, stripe_webhook_url = null, stripe_webhook_secret = null, stripe_portal_config = null, stripe_report = null, allow_live = false where id = 1",
  );
}

/** Products and prices → webhook → customer portal. Each step reports for itself; one failing does not stop the rest. */
export async function repairStripe(): Promise<StripeReport> {
  const s = await stripeSettings();
  const report: StripeReport = { at: new Date().toISOString(), test: isTestKey(s.key), products: { ok: false }, prices: { ok: false }, webhook: { ok: false }, portal: { ok: false } };
  try {
    const [all, list] = [await freshPlans(), await freshGates()];
    const n = await pushPlansToStripe(async (planId) => featureLines(all, list, planId));
    report.products = { ok: true, count: n.products };
    report.prices = { ok: true, count: n.prices };
  } catch (e) {
    report.products = report.prices = failed(e);
  }
  report.webhook = await ensureWebhook().catch(failed);
  report.portal = await ensurePortal().catch(failed);
  await query("update billing_settings set stripe_report = $1::jsonb where id = 1", [JSON.stringify(report)]);
  return report;
}

/** The address Stripe sends events to — always the PUBLISHED app's (the preview shares its database). */
export function webhookUrl(): string {
  return `${publishedUrl()}/webhooks/stripe`;
}

type Endpoint = { id: string; url: string; status: string; enabled_events: string[]; secret?: string };

async function ensureWebhook(): Promise<StepReport> {
  const url = webhookUrl();
  if (!reachableByStripe(url)) return { ok: false, why: "local" };
  const s = await stripeSettings();
  const envSecret = !!process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const mine = (await stripe<{ data: Endpoint[] }>("GET", "webhook_endpoints", { limit: 100 })).data;
  // The app moved (its own domain was connected): the endpoint at the old address goes.
  if (s.webhookId && s.webhookUrl !== url) await stripe("DELETE", `webhook_endpoints/${encodeURIComponent(s.webhookId)}`).catch(() => undefined);
  const here = mine.filter((e) => e.url === url);
  // Ours — we hold its signing secret; or one made by hand whose secret sits in the environment.
  const keep = here.find((e) => e.id === s.webhookId && s.webhookUrl === url) ?? (envSecret ? here[0] : undefined);
  if (keep) {
    if (!webhookCovers(keep.enabled_events) || keep.status !== "enabled") {
      await stripe("POST", `webhook_endpoints/${encodeURIComponent(keep.id)}`, { enabled_events: webhookParams(url, APP_NAME).enabled_events, disabled: false });
    }
    return { ok: true };
  }
  // An endpoint at our address whose secret nobody has cannot be verified — replaced (Stripe shows a secret once, on creation).
  for (const e of here) await stripe("DELETE", `webhook_endpoints/${encodeURIComponent(e.id)}`).catch(() => undefined);
  const made = await stripe<Endpoint>("POST", "webhook_endpoints", webhookParams(url, APP_NAME));
  await query("update billing_settings set stripe_webhook_id = $1, stripe_webhook_url = $2, stripe_webhook_secret = $3 where id = 1", [made.id, url, made.secret ?? null]);
  return { ok: true };
}

async function ensurePortal(): Promise<StepReport> {
  const s = await stripeSettings();
  const live = !isTestKey(s.key);
  const offered = new Set((await freshPlans()).filter((p) => !p.hidden).map((p) => p.id));
  const byProduct = new Map<string, string[]>();
  for (const p of await priceRows()) {
    if (p.livemode !== live || !p.active || !offered.has(p.planId)) continue;
    byProduct.set(p.productId, [...(byProduct.get(p.productId) ?? []), p.priceId]);
  }
  const origin = publishedUrl() || appUrl();
  const params = portalParams({ headline: APP_NAME, returnUrl: origin ? `${origin}${BILLING_TAB}` : "", products: [...byProduct].map(([product, prices]) => ({ product, prices })) });
  if (!origin) delete params.default_return_url;
  if (s.portalConfig) {
    try {
      await stripe("POST", `billing_portal/configurations/${encodeURIComponent(s.portalConfig)}`, params);
      return { ok: true };
    } catch (e) {
      // Deleted in Stripe by hand — made again below; anything else is a real problem.
      if (!(e instanceof StripeError) || e.status !== 404) throw e;
    }
  }
  const made = await stripe<{ id: string }>("POST", "billing_portal/configurations", params);
  await query("update billing_settings set stripe_portal_config = $1 where id = 1", [made.id]);
  return { ok: true };
}
