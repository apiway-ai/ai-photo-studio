/**
 * Subscriptions — plans, the customer's plan, Stripe Checkout / portal, the webhook's work. Server only.
 *
 *   const { user, plan } = await requirePlan("pro");   // in a page, layout or server action
 *
 * RULES (docs/modules/app-billing.md): a plan is found by price id, access is checked by rank — never
 * `plan === "pro"`; charge before doing the paid thing; the webhook is idempotent. What a plan GIVES is asked
 * through gates (`./gates`): `requireFeature("export")`, `checkLimit(accountId, "items", used)`.
 *
 * The plan belongs to the ACCOUNT (app-auth: `user.accountId` — the owner's user id; a person who signed up alone
 * is their own account). Every function here that takes a `userId` means that account id: `accountOf(user)`.
 */
import { redirect } from "next/navigation";
import { cache } from "react";

import { query, one } from "@/lib/db";
import { requireUser } from "@/lib/app-auth/session";
import { authSettings, type AuthUser } from "@/lib/app-auth/store";
import { viewer } from "@/lib/viewer";
import { plansConfig } from "@/plans.config";

import {
  BILLING_TAB,
  freePlanId,
  hasPlan,
  isFree,
  isTestKey,
  mergePlans,
  planChangeKind,
  planIdForPrice,
  statusGivesAccess,
  toMinor,
  type Interval,
  type PlanDef,
  type PlanEdit,
  type PriceRow,
} from "./plans";
import { downgradeParams, keyTail, upgradeParams } from "./rules";
import { stripe, StripeError, stripeSettings } from "./stripe";

/** The account a customer belongs to — what the plan, the limits and the product's data are scoped by. */
export function accountOf(user: AuthUser): string {
  return user.accountId ?? user.id;
}

/** Only the account's owner changes the plan; an invited member sees it. */
export function isAccountOwner(user: AuthUser): boolean {
  return (user.role ?? "owner") === "owner";
}

export type Subscription = {
  id: string;
  userId: string | null;
  source: "stripe" | "manual";
  planId: string;
  status: string;
  interval: Interval | null;
  amount: number;
  currency: string;
  trialEnd: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  livemode: boolean;
  createdAt: string;
  canceledAt: string | null;
  /** A downgrade waiting for the next period: the plan this subscription turns into then. */
  nextPlanId: string | null;
};

type SubRowDb = {
  id: string;
  user_id: string | null;
  source: string;
  plan_id: string;
  status: string;
  interval: string | null;
  amount: number;
  currency: string;
  trial_end: unknown;
  current_period_end: unknown;
  cancel_at_period_end: boolean;
  livemode: boolean;
  created_at: unknown;
  canceled_at: unknown;
  next_plan_id: string | null;
};

const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
const SUB = "select id, user_id::text as user_id, source, plan_id, status, interval, amount, currency, trial_end, current_period_end, cancel_at_period_end, livemode, created_at, canceled_at, next_plan_id from billing_subscriptions";

function toSub(r: SubRowDb): Subscription {
  return {
    id: r.id,
    userId: r.user_id,
    source: r.source === "manual" ? "manual" : "stripe",
    planId: r.plan_id,
    status: r.status,
    interval: r.interval === "year" ? "year" : r.interval === "month" ? "month" : null,
    amount: Number(r.amount) || 0,
    currency: r.currency,
    trialEnd: iso(r.trial_end),
    currentPeriodEnd: iso(r.current_period_end),
    cancelAtPeriodEnd: !!r.cancel_at_period_end,
    livemode: !!r.livemode,
    createdAt: iso(r.created_at) ?? "",
    canceledAt: iso(r.canceled_at),
    nextPlanId: r.next_plan_id ?? null,
  };
}

// Plans ----------------------------------------------------------------------------------------------

export async function planEdits(): Promise<PlanEdit[]> {
  const rows = await query<{ plan_id: string; name: string | null; blurb: string | null; features: unknown; month: unknown; year: unknown; hidden: boolean | null }>(
    "select plan_id, name, blurb, features, month, year, hidden from billing_plan_edits",
  ).catch(() => []);
  return rows.map((r) => ({
    planId: r.plan_id,
    name: r.name,
    blurb: r.blurb,
    features: Array.isArray(r.features) ? (r.features as string[]) : typeof r.features === "string" ? (JSON.parse(r.features) as string[]) : null,
    month: r.month === null || r.month === undefined ? null : Number(r.month),
    year: r.year === null || r.year === undefined ? null : Number(r.year),
    hidden: r.hidden,
  }));
}

/** Read again from the database — for the admin's own actions, which change the plans in the middle of a request. */
export async function freshPlans(): Promise<PlanDef[]> {
  return mergePlans(plansConfig, await planEdits());
}

/** plans.config.ts with the owner's edits from /admin/plans (one read per request). */
export const plans = cache(freshPlans);

export async function savePlanEdit(edit: PlanEdit): Promise<void> {
  await query(
    `insert into billing_plan_edits (plan_id, name, blurb, features, month, year, hidden, updated_at) values ($1, $2, $3, $4::jsonb, $5, $6, $7, now())
     on conflict (plan_id) do update set name = excluded.name, blurb = excluded.blurb, features = excluded.features, month = excluded.month, year = excluded.year, hidden = excluded.hidden, updated_at = now()`,
    [edit.planId, edit.name ?? null, edit.blurb ?? null, edit.features ? JSON.stringify(edit.features) : null, edit.month ?? null, edit.year ?? null, edit.hidden ?? null],
  );
}

// The customer's plan -----------------------------------------------------------------------------------

export async function subscriptionsOf(userId: string): Promise<Subscription[]> {
  return (await query<SubRowDb>(`${SUB} where user_id = $1 order by created_at desc`, [userId])).map(toSub);
}

/** The subscription that gives access now (a manual grant counts), if any. */
export async function activeSubscription(userId: string): Promise<Subscription | null> {
  const now = Date.now();
  return (
    (await subscriptionsOf(userId)).find(
      (s) => statusGivesAccess(s.status) && (s.source === "stripe" || !s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() > now),
    ) ?? null
  );
}

/** The customer's plan id: the active subscription's, else the free plan's, else null. */
export async function planOf(userId: string): Promise<string | null> {
  const sub = await activeSubscription(userId);
  return sub?.planId ?? freePlanId(await plans());
}

/**
 * The signed-in customer on at least `min` (by rank — a higher plan passes). Otherwise to the account
 * page with the plans. Use in a page or layout AND in the server action that does the paid thing.
 */
export async function requirePlan(min: string, next = "/app"): Promise<{ user: AuthUser; plan: string | null }> {
  const user = await requireUser(next);
  const plan = await planOf(accountOf(user));
  if (!hasPlan(await plans(), plan, min)) redirect(`${BILLING_TAB}&upgrade=${encodeURIComponent(min)}`);
  return { user, plan };
}

/** For drawing: does the customer's plan include `min`? (No redirect.) */
export async function canUse(userId: string, min: string): Promise<boolean> {
  return hasPlan(await plans(), await planOf(userId), min);
}

// Mode -----------------------------------------------------------------------------------------------

export type BillingMode = {
  configured: boolean;
  test: boolean;
  allowLive: boolean;
  webhook: boolean;
  /** The key was set outside the admin — it cannot be replaced there. */
  fromEnv: boolean;
  /** The last 4 characters of the key — the only part ever shown. */
  keyTail: string;
  account: string | null;
};

export async function billingMode(): Promise<BillingMode> {
  const s = await stripeSettings();
  return { configured: !!s.key, test: isTestKey(s.key), allowLive: s.allowLive, webhook: s.webhookSecrets.length > 0, fromEnv: s.fromEnv, keyTail: s.key ? keyTail(s.key) : "", account: s.account };
}

export async function setAllowLive(on: boolean): Promise<void> {
  await query("update billing_settings set allow_live = $1 where id = 1", [on]);
}

const livemode = async () => !isTestKey((await stripeSettings()).key);

/**
 * May this viewer switch plans WITHOUT paying? Only while payments are not connected, and only the app's owner or
 * team (signed in through Apiway — the gate passes who they are; a customer never carries those headers). On a
 * laptop (`npm run dev`) there is no gate, so everything is open. It lets the owner click through the scheme of
 * plans before Stripe exists.
 */
export async function ownerTesting(): Promise<boolean> {
  if ((await stripeSettings()).key) return false;
  if (!process.env.APIWAY_ENV) return true;
  const who = await viewer();
  const owner = process.env.APIWAY_OWNER_ID;
  if (!who || !owner) return false;
  return who.id === owner || (await authSettings()).admins.includes(who.email.toLowerCase());
}

// Stripe prices ---------------------------------------------------------------------------------------

export async function priceRows(): Promise<(PriceRow & { productId: string })[]> {
  return (
    await query<{ price_id: string; product_id: string; plan_id: string; interval: string; amount: number; currency: string; livemode: boolean; active: boolean | null }>(
      "select price_id, product_id, plan_id, interval, amount, currency, livemode, active from billing_prices",
    )
  ).map((r) => ({ priceId: r.price_id, productId: r.product_id, planId: r.plan_id, interval: r.interval as Interval, amount: Number(r.amount), currency: r.currency, livemode: !!r.livemode, active: r.active !== false }));
}

/**
 * The Stripe price for a plan at its current amount — created (with its product) the first time it is needed.
 * A price that was archived comes back to life when the owner returns to that amount.
 */
export async function ensurePrice(plan: PlanDef, interval: Interval): Promise<string> {
  const live = await livemode();
  const currency = plansConfig.currency.toLowerCase();
  const amount = toMinor(plan.price[interval], currency);
  const rows = (await priceRows()).filter((p) => p.planId === plan.id && p.livemode === live);
  const same = rows.find((p) => p.interval === interval && p.amount === amount && p.currency === currency);
  if (same) {
    if (!same.active) {
      await stripe("POST", `prices/${same.priceId}`, { active: true });
      await query("update billing_prices set active = true where price_id = $1", [same.priceId]);
    }
    return same.priceId;
  }
  let productId = rows[0]?.productId;
  if (!productId) {
    const product = await stripe<{ id: string }>("POST", "products", { name: plan.name, metadata: { plan_id: plan.id } }, `product-${plan.id}-${live}`);
    productId = product.id;
  }
  const price = await stripe<{ id: string }>(
    "POST",
    "prices",
    { product: productId, currency, unit_amount: amount, recurring: { interval }, metadata: { plan_id: plan.id } },
    `price-${plan.id}-${interval}-${amount}-${currency}-${live}`,
  );
  await query("insert into billing_prices (price_id, product_id, plan_id, interval, amount, currency, livemode) values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing", [
    price.id,
    productId,
    plan.id,
    interval,
    amount,
    currency,
    live,
  ]);
  return price.id;
}

/**
 * A changed price is a NEW price; the old one is archived in Stripe (nobody new can buy it) and stays in
 * `billing_prices`, so those who pay it keep their plan and their price.
 */
async function archiveOtherPrices(planId: string, interval: Interval, keep: string | null): Promise<void> {
  const live = await livemode();
  for (const p of await priceRows()) {
    if (p.planId !== planId || p.interval !== interval || p.livemode !== live || !p.active || p.priceId === keep) continue;
    await stripe("POST", `prices/${p.priceId}`, { active: false });
    await query("update billing_prices set active = false where price_id = $1", [p.priceId]);
  }
}

/**
 * The plans as they are now → Stripe: every offered paid plan has its product (name, line, «what's included») and
 * a price per month and per year at the current amount; prices at older amounts are archived. Runs on "Connect",
 * after every save of a plan and on "Check and repair". `lines` — the plan's «what's included» (./gates).
 */
export async function pushPlansToStripe(lines: (planId: string) => Promise<string[]> = async () => []): Promise<{ products: number; prices: number }> {
  const live = await livemode();
  let products = 0;
  let prices = 0;
  for (const plan of await freshPlans()) {
    if (isFree(plan)) continue;
    for (const interval of ["month", "year"] as const) {
      const offered = !plan.hidden && plan.price[interval] > 0;
      const keep = offered ? await ensurePrice(plan, interval) : null;
      if (keep) prices++;
      await archiveOtherPrices(plan.id, interval, keep);
    }
    const product = await one<{ product_id: string }>("select product_id from billing_prices where plan_id = $1 and livemode = $2 limit 1", [plan.id, live]);
    if (!product) continue;
    const features = (await lines(plan.id)).slice(0, 15).map((name) => ({ name: name.slice(0, 80) }));
    await stripe("POST", `products/${product.product_id}`, { name: plan.name, description: plan.blurb.trim() || undefined, marketing_features: features.length ? features : undefined });
    if (!plan.hidden) products++;
  }
  return { products, prices };
}

/** The older name (apps built before the gates call it): the number of prices in place. */
export async function syncPlansWithStripe(): Promise<number> {
  return (await pushPlansToStripe()).prices;
}

/** How many customers pay each plan now (the admin says it before a price is changed: they stay on their price). */
export async function payersByPlan(): Promise<Record<string, number>> {
  const rows = await query<{ plan_id: string; n: number }>(
    "select plan_id, count(*)::int as n from billing_subscriptions where source = 'stripe' and status in ('active', 'trialing', 'past_due') group by plan_id",
  ).catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.plan_id, Number(r.n)]));
}

// Checkout and portal ---------------------------------------------------------------------------------

async function customerOf(accountId: string): Promise<string | null> {
  return (await one<{ customer_id: string }>("select customer_id from billing_customers where user_id = $1 and livemode = $2", [accountId, await livemode()]))?.customer_id ?? null;
}

async function ensureCustomer(user: AuthUser): Promise<string> {
  const [live, account] = [await livemode(), accountOf(user)];
  const had = await customerOf(account);
  if (had) return had;
  const c = await stripe<{ id: string }>("POST", "customers", { email: user.email, name: user.name || undefined, metadata: { user_id: account } }, `customer-${account}-${live}`);
  await query("insert into billing_customers (user_id, livemode, customer_id) values ($1, $2, $3) on conflict do nothing", [account, live, c.id]);
  return c.id;
}

export type CheckoutResult = { url: string } | { error: "not-configured" | "live-off" | "unknown-plan" | "free" | "has-subscription" };

/** The first payment: Stripe Checkout. Someone who already pays changes the plan with `changePlan` (the Billing tab). */
export async function startCheckout(user: AuthUser, planId: string, interval: Interval, origin: string): Promise<CheckoutResult> {
  const mode = await billingMode();
  if (!mode.configured) return { error: "not-configured" };
  if (!mode.test && !mode.allowLive) return { error: "live-off" };
  const plan = (await plans()).find((p) => p.id === planId && !p.hidden);
  if (!plan) return { error: "unknown-plan" };
  if (isFree(plan) || plan.price[interval] <= 0) return { error: "free" };
  const account = accountOf(user);
  if ((await activeSubscription(account))?.source === "stripe") return { error: "has-subscription" };
  const [price, customer] = [await ensurePrice(plan, interval), await ensureCustomer(user)];
  const hadTrial = (await subscriptionsOf(account)).some((s) => s.source === "stripe");
  const session = await stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    customer,
    client_reference_id: account,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: { user_id: account }, trial_period_days: plansConfig.trialDays > 0 && !hadTrial ? plansConfig.trialDays : undefined },
    allow_promotion_codes: true,
    success_url: `${origin}/billing/checkout?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${BILLING_TAB}`,
  });
  return { url: session.url };
}

/** Stripe's own page for the card and the invoices (with the plans "Connect" allowed there). */
export async function portalUrl(user: AuthUser, origin: string): Promise<string | null> {
  const customer = await customerOf(accountOf(user));
  if (!customer) return null;
  const s = await stripe<{ url: string }>("POST", "billing_portal/sessions", { customer, return_url: `${origin}${BILLING_TAB}`, configuration: (await stripeSettings()).portalConfig || undefined });
  return s.url;
}

// Changing the plan of someone who already pays -----------------------------------------------------------

type RemoteSub = { status: string; schedule: string | { id: string } | null; items: { data: { id: string; price: { id: string } }[] } };
type RemoteSchedule = { id: string; current_phase: { start_date: number; end_date: number } | null; phases: { start_date: number; end_date: number }[] };

const scheduleId = (s: RemoteSub) => (typeof s.schedule === "string" ? s.schedule : (s.schedule?.id ?? null));

/** Lets a subscription go on by itself again: drops a waiting downgrade. */
async function releaseSchedule(remote: RemoteSub, subId: string): Promise<void> {
  const id = scheduleId(remote);
  if (id) await stripe("POST", `subscription_schedules/${encodeURIComponent(id)}/release`);
  await query("update billing_subscriptions set next_plan_id = null where id = $1", [subId]);
}

export type ChangeResult =
  | { ok: true; kind: "upgrade" | "downgrade" | "kept"; until: string | null }
  | { ok: false; error: "no-subscription" | "unknown-plan" | "card" | "failed" };

/**
 * Upgrade — at once, the difference for the rest of the paid period is charged now (Stripe's proration).
 * Downgrade — from the next period: the paid one runs out on the current plan (Stripe's schedule).
 * The same plan again — drops a waiting downgrade. On a trial every change is at once and free.
 */
export async function changePlan(accountId: string, planId: string, interval: Interval): Promise<ChangeResult> {
  const sub = await activeSubscription(accountId);
  if (!sub || sub.source !== "stripe") return { ok: false, error: "no-subscription" };
  const all = await plans();
  const plan = all.find((p) => p.id === planId && (!p.hidden || p.id === sub.planId));
  if (!plan || isFree(plan) || plan.price[interval] <= 0) return { ok: false, error: "unknown-plan" };
  const path = `subscriptions/${encodeURIComponent(sub.id)}`;
  try {
    const remote = await stripe<RemoteSub>("GET", path);
    const item = remote.items.data[0];
    if (!item) return { ok: false, error: "failed" };
    const kind = planChangeKind(all, { planId: sub.planId, interval: sub.interval }, { planId, interval });
    if (kind === "same") {
      await releaseSchedule(remote, sub.id);
      return { ok: true, kind: "kept", until: null };
    }
    const price = await ensurePrice(plan, interval);
    const trialing = remote.status === "trialing";
    if (kind === "upgrade" || trialing) {
      await releaseSchedule(remote, sub.id);
      await stripe("POST", path, upgradeParams(item.id, price, trialing));
      await syncSubscription(sub.id, accountId);
      return { ok: true, kind: "upgrade", until: null };
    }
    if (sub.cancelAtPeriodEnd) await stripe("POST", path, { cancel_at_period_end: false });
    const had = scheduleId(remote);
    const schedule = had
      ? await stripe<RemoteSchedule>("GET", `subscription_schedules/${encodeURIComponent(had)}`)
      : await stripe<RemoteSchedule>("POST", "subscription_schedules", { from_subscription: sub.id });
    const phase = schedule.current_phase ?? schedule.phases[0];
    if (!phase) return { ok: false, error: "failed" };
    await stripe("POST", `subscription_schedules/${encodeURIComponent(schedule.id)}`, downgradeParams(phase, item.price.id, price));
    await query("update billing_subscriptions set next_plan_id = $2, cancel_at_period_end = false, updated_at = now() where id = $1", [sub.id, planId]);
    return { ok: true, kind: "downgrade", until: sub.currentPeriodEnd };
  } catch (e) {
    // 402 = the card was declined: with `error_if_incomplete` Stripe changed nothing.
    if (e instanceof StripeError && e.status === 402) return { ok: false, error: "card" };
    throw e;
  }
}

/** Cancel: the plan stays until the end of what is paid (`until`), then stops. A manual grant stops at once. */
export async function cancelPlan(accountId: string): Promise<{ ok: boolean; until: string | null }> {
  const sub = await activeSubscription(accountId);
  if (!sub) return { ok: false, until: null };
  if (sub.source === "manual") {
    await revokeGrant(accountId);
    return { ok: true, until: null };
  }
  const path = `subscriptions/${encodeURIComponent(sub.id)}`;
  await releaseSchedule(await stripe<RemoteSub>("GET", path), sub.id);
  await stripe("POST", path, { cancel_at_period_end: true });
  await syncSubscription(sub.id, accountId);
  return { ok: true, until: sub.trialEnd && sub.status === "trialing" ? sub.trialEnd : sub.currentPeriodEnd };
}

/** "I changed my mind": a subscription set to stop goes on. */
export async function resumePlan(accountId: string): Promise<boolean> {
  const sub = await activeSubscription(accountId);
  if (!sub || sub.source !== "stripe") return false;
  await stripe("POST", `subscriptions/${encodeURIComponent(sub.id)}`, { cancel_at_period_end: false });
  await syncSubscription(sub.id, accountId);
  return true;
}

// Stripe → database -----------------------------------------------------------------------------------

type StripeSub = {
  id: string;
  customer: string;
  status: string;
  created: number;
  livemode: boolean;
  trial_end: number | null;
  canceled_at: number | null;
  ended_at?: number | null;
  cancel_at_period_end: boolean;
  current_period_end?: number;
  metadata?: Record<string, string>;
  items: { data: { current_period_end?: number; price: { id: string; unit_amount: number | null; currency: string; recurring: { interval: string } | null; metadata?: Record<string, string> } }[] };
};

const ts = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** Always re-reads the subscription from Stripe: events arrive out of order, Stripe's current state does not. */
export async function syncSubscription(id: string, userHint?: string | null): Promise<void> {
  const sub = await stripe<StripeSub>("GET", `subscriptions/${encodeURIComponent(id)}`);
  const item = sub.items.data[0];
  const price = item?.price;
  const planId = planIdForPrice(await priceRows(), price?.id) ?? price?.metadata?.plan_id ?? "unknown";
  const byCustomer = await one<{ user_id: string }>("select user_id::text as user_id from billing_customers where customer_id = $1", [sub.customer]);
  const userId = sub.metadata?.user_id ?? userHint ?? byCustomer?.user_id ?? null;
  await query(
    `insert into billing_subscriptions (id, user_id, source, customer_id, price_id, plan_id, status, interval, amount, currency, trial_end, current_period_end, cancel_at_period_end, livemode, created_at, canceled_at, updated_at)
     values ($1, (select id from auth_users where id::text = $2), 'stripe', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, now())
     on conflict (id) do update set
       user_id = coalesce(excluded.user_id, billing_subscriptions.user_id), price_id = excluded.price_id, plan_id = excluded.plan_id,
       status = excluded.status, interval = excluded.interval, amount = excluded.amount, currency = excluded.currency,
       trial_end = excluded.trial_end, current_period_end = excluded.current_period_end,
       cancel_at_period_end = excluded.cancel_at_period_end, canceled_at = excluded.canceled_at, updated_at = now(),
       next_plan_id = case when excluded.plan_id = billing_subscriptions.next_plan_id or excluded.status = 'canceled' then null else billing_subscriptions.next_plan_id end`,
    [
      sub.id,
      userId,
      sub.customer,
      price?.id ?? null,
      planId,
      sub.status,
      price?.recurring?.interval ?? null,
      price?.unit_amount ?? 0,
      price?.currency ?? plansConfig.currency.toLowerCase(),
      ts(sub.trial_end),
      ts(sub.current_period_end ?? item?.current_period_end),
      sub.cancel_at_period_end,
      sub.livemode,
      ts(sub.created) ?? new Date().toISOString(),
      ts(sub.ended_at ?? (sub.status === "canceled" ? sub.canceled_at : null)),
    ],
  );
  if (planId === "unknown") throw new Error(`Stripe price ${price?.id} is not one of this app's plans.`);
}

/** What each Stripe event means here. Everything else is acknowledged and ignored. */
export async function handleStripeEvent(event: { type: string; data: { object: Record<string, unknown> } }): Promise<void> {
  const o = event.data.object;
  if (event.type === "checkout.session.completed" && o.mode === "subscription" && typeof o.subscription === "string") {
    return syncSubscription(o.subscription, typeof o.client_reference_id === "string" ? o.client_reference_id : null);
  }
  if (event.type.startsWith("customer.subscription.") && typeof o.id === "string") return syncSubscription(o.id);
  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    // Newer Stripe API versions moved the subscription under `parent.subscription_details`.
    const parent = (o.parent as { subscription_details?: { subscription?: unknown } } | null | undefined)?.subscription_details?.subscription;
    const id = typeof o.subscription === "string" ? o.subscription : typeof parent === "string" ? parent : null;
    if (id) return syncSubscription(id);
  }
}

/** The event ledger in the database (see processEventOnce). */
export const eventLedger = {
  async begin(id: string, type: string): Promise<"new" | "done"> {
    const r = await one<{ processed_at: unknown }>(
      "insert into billing_events (id, type) values ($1, $2) on conflict (id) do update set received_at = billing_events.received_at returning processed_at",
      [id, type],
    );
    return r?.processed_at ? "done" : "new";
  },
  async done(id: string): Promise<void> {
    await query("update billing_events set processed_at = now(), error = null where id = $1", [id]);
  },
  async failed(id: string, error: string): Promise<void> {
    await query("update billing_events set error = $2 where id = $1", [id, error.slice(0, 500)]);
  },
};

/** Before an account is deleted: stop charging it. (`userId` = the account: a member who leaves has no subscription of their own.) */
export async function cancelSubscriptionsOf(userId: string): Promise<void> {
  for (const s of await subscriptionsOf(userId)) {
    if (s.source === "manual") await query("update billing_subscriptions set status = 'canceled', canceled_at = now(), updated_at = now() where id = $1", [s.id]);
    else if (statusGivesAccess(s.status) || s.status === "incomplete") {
      await stripe("DELETE", `subscriptions/${encodeURIComponent(s.id)}`);
      await syncSubscription(s.id, userId);
    }
  }
}

// Manual access (/admin/users → "Give access") ----------------------------------------------------------

export async function grantPlan(userId: string, planId: string, until: string | null): Promise<void> {
  await query(
    `insert into billing_subscriptions (id, user_id, source, plan_id, status, current_period_end) values ($1, $2, 'manual', $3, 'active', $4)
     on conflict (id) do update set plan_id = excluded.plan_id, status = 'active', current_period_end = excluded.current_period_end, canceled_at = null, updated_at = now()`,
    [`manual:${userId}`, userId, planId, until],
  );
}

export async function revokeGrant(userId: string): Promise<void> {
  await query("update billing_subscriptions set status = 'canceled', canceled_at = now(), updated_at = now() where id = $1", [`manual:${userId}`]);
}

export async function allSubscriptions(): Promise<Subscription[]> {
  return (await query<SubRowDb>(`${SUB} order by created_at desc limit 2000`)).map(toSub);
}
