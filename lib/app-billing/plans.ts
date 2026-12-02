/**
 * Plans' rules with no database, no Stripe and no framework — safe in the browser too, tested on their own
 * (lib/code-apps/saas-kit.test.ts and saas-gates.test.ts in Apiway). The lessons Apiway paid for, as code:
 *   - a plan is found by the Stripe PRICE id the customer pays, never by its name — names change, a
 *     price id is what Stripe sends back (`planIdForPrice`);
 *   - code asks "is this plan at least X" by rank (`hasPlan`), never `plan === "pro"`;
 *   - what a plan GIVES is data (`gates`), not code: a feature opens from some plan up, a limit has a number per
 *     plan. The owner moves a feature to another plan in the admin; the pricing texts are derived from the same
 *     list, so they cannot promise what the code does not give.
 */
export type Interval = "month" | "year";

/** Where the cabinet shows the plans — every "upgrade" link and every return from Stripe lands here. */
export const BILLING_TAB = "/app/account?tab=billing";

/** One plan in plans.config.ts. Order = rank: later plans include everything earlier ones do. */
export type PlanDef = {
  /** Stable id used in code (`requirePlan("pro")`). Never rename an id customers already pay for. */
  id: string;
  name: string;
  blurb: string;
  /** Extra hand-written lines on the pricing section, after the ones derived from `gates`. */
  features: string[];
  /** In major units (19 = $19). 0 / 0 = a free plan. */
  price: { month: number; year: number };
  /** The plan drawn as "most popular". */
  highlight?: boolean;
  /** Not offered any more (existing subscribers keep it). */
  hidden?: boolean;
};

export type PlansConfig = {
  /** ISO 4217, e.g. "USD", "EUR". */
  currency: string;
  /** Free days before the first payment for someone who never had a trial; 0 = none. */
  trialDays: number;
  /** As written in plans.config.ts: `features` may be left out (the spec's «Plans» block gives them to the first plan only). */
  plans: (Omit<PlanDef, "features"> & { features?: string[] })[];
  /** What each plan gives: features that open from some plan up, limits with a number per plan. */
  gates?: Gate[];
};

/** A limit in the product's own unit (clients, bookings, seats). `null` = unlimited. Keys of `byPlan` are plan ids. */
export type LimitGate = { key: string; kind: "limit"; label: string; byPlan: Record<string, number | null>; /** The product's main unit — the bar in the «Plan» card. */ main?: boolean };
/** A feature that opens from `minPlan` up (by rank). `null` = on no plan. */
export type FeatureGate = { key: string; kind: "feature"; label: string; minPlan: string | null };
export type Gate = LimitGate | FeatureGate;

/** What the owner changed in the admin's «features by plan» table over plans.config.ts. */
export type GateEdit = { key: string; minPlan?: string | null; byPlan?: Record<string, number | null> | null };

/** What the owner changed in /admin/plans over plans.config.ts. */
export type PlanEdit = { planId: string; name?: string | null; blurb?: string | null; features?: string[] | null; month?: number | null; year?: number | null; hidden?: boolean | null };

export function mergePlans(config: PlansConfig, edits: PlanEdit[]): PlanDef[] {
  const byId = new Map(edits.map((e) => [e.planId, e]));
  return config.plans.map((p) => {
    const e = byId.get(p.id);
    if (!e) return { ...p, features: p.features ?? [] };
    return {
      ...p,
      name: e.name?.trim() || p.name,
      blurb: e.blurb ?? p.blurb,
      features: e.features ?? p.features ?? [],
      price: { month: e.month ?? p.price.month, year: e.year ?? p.price.year },
      hidden: e.hidden ?? p.hidden,
    };
  });
}

export function isFree(plan: PlanDef): boolean {
  return plan.price.month === 0 && plan.price.year === 0;
}

/** The plan a signed-in customer without a subscription has: the first free one, if any. */
export function freePlanId(plans: PlanDef[]): string | null {
  return plans.find(isFree)?.id ?? null;
}

export function rankOf(plans: PlanDef[], id: string | null): number {
  return id ? plans.findIndex((p) => p.id === id) : -1;
}

/** "Does the customer's plan include `min`?" — by rank, so a higher plan passes too. */
export function hasPlan(plans: PlanDef[], current: string | null, min: string): boolean {
  const need = rankOf(plans, min);
  if (need < 0) throw new Error(`Unknown plan "${min}" — plan ids are in plans.config.ts.`);
  return rankOf(plans, current) >= need;
}

export type PriceRow = { priceId: string; planId: string; interval: Interval; amount: number; currency: string; livemode: boolean; /** false = archived: nobody new can buy it, its subscribers keep it. */ active?: boolean };

/** The plan behind a Stripe price. Old prices stay mapped, so a customer on last year's price keeps the plan. */
export function planIdForPrice(prices: PriceRow[], priceId: string | null | undefined): string | null {
  if (!priceId) return null;
  return prices.find((p) => p.priceId === priceId)?.planId ?? null;
}

/** Statuses that give access. `past_due` keeps it while Stripe retries the card (its dunning decides). */
export function statusGivesAccess(status: string): boolean {
  return status === "active" || status === "trialing" || status === "past_due";
}

const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);

/** Major units → Stripe's minor units (19 USD → 1900; 500 JPY → 500). */
export function toMinor(amount: number, currency: string): number {
  return Math.round(amount * (ZERO_DECIMAL.has(currency.toUpperCase()) ? 1 : 100));
}

export function fromMinor(amount: number, currency: string): number {
  return amount / (ZERO_DECIMAL.has(currency.toUpperCase()) ? 1 : 100);
}

export function isTestKey(key: string | undefined): boolean {
  return /^(sk|rk)_test_/.test(key ?? "");
}

// Metrics --------------------------------------------------------------------------------------------

export type SubRow = { status: string; interval: string | null; amount: number; currency: string; createdAt: string; canceledAt: string | null; source: string };

/** MRR (paying subscriptions, a yearly one counts 1/12), and new / churned in the last 30 days. */
export function billingMetrics(subs: SubRow[], now = Date.now()): { mrr: number; paying: number; trialing: number; new30: number; churned30: number } {
  const month = 30 * 86_400_000;
  let mrr = 0;
  let paying = 0;
  let trialing = 0;
  let new30 = 0;
  let churned30 = 0;
  for (const s of subs) {
    if (s.source !== "stripe") continue;
    if (s.status === "trialing") trialing++;
    if (s.status === "active" || s.status === "past_due") {
      paying++;
      mrr += s.interval === "year" ? s.amount / 12 : s.amount;
    }
    if (now - new Date(s.createdAt).getTime() < month) new30++;
    if (s.canceledAt && now - new Date(s.canceledAt).getTime() < month) churned30++;
  }
  return { mrr: Math.round(mrr), paying, trialing, new30, churned30 };
}

/** "$19" / "19 €" — whole amounts without cents. */
export function formatPrice(amount: number, currency: string, locale = "en"): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

// Gates — what a plan gives ---------------------------------------------------------------------------

export function mergeGates(gates: Gate[], edits: GateEdit[]): Gate[] {
  const byKey = new Map(edits.map((e) => [e.key, e]));
  return gates.map((g) => {
    const e = byKey.get(g.key);
    if (!e) return g;
    if (g.kind === "feature") return e.minPlan === undefined ? g : { ...g, minPlan: e.minPlan };
    return e.byPlan ? { ...g, byPlan: { ...g.byPlan, ...e.byPlan } } : g;
  });
}

/**
 * The plan whose gates an account gets. With no subscription yet (and during the trial — the trial IS a
 * subscription to a plan) that is the FIRST plan: a new account can use the product at once.
 */
export function gatePlanId(plans: PlanDef[], current: string | null): string | null {
  return current && plans.some((p) => p.id === current) ? current : (plans[0]?.id ?? null);
}

/** By rank: a higher plan has it too. A feature on no plan (or on a plan that no longer exists) is closed. */
export function featureOpen(plans: PlanDef[], gate: FeatureGate, planId: string | null): boolean {
  const need = rankOf(plans, gate.minPlan);
  return need >= 0 && rankOf(plans, planId) >= need;
}

/** The plan's number; a plan without its own number takes the nearest lower plan's. `null` = unlimited. */
export function limitFor(plans: PlanDef[], gate: LimitGate, planId: string | null): number | null {
  for (let i = rankOf(plans, planId); i >= 0; i--) {
    const v = gate.byPlan[plans[i].id];
    if (v !== undefined) return v;
  }
  return 0;
}

export type LimitCheck = { ok: boolean; used: number; limit: number | null; upgradeTo: string | null };

/** "May one more be added?" — `ok` while `used` is under the limit. `upgradeTo` = the nearest offered plan with more room. */
export function limitCheck(plans: PlanDef[], gate: LimitGate, planId: string | null, used: number): LimitCheck {
  const limit = limitFor(plans, gate, planId);
  const need = Math.max(used, limit ?? 0);
  const more = limit === null ? undefined : plans.slice(rankOf(plans, planId) + 1).find((p) => !p.hidden && ((l) => l === null || l > need)(limitFor(plans, gate, p.id)));
  return { ok: limit === null || used < limit, used, limit, upgradeTo: more?.id ?? null };
}

/** The plan to offer for a closed feature: the lowest OFFERED plan that has it; null when open or on no plan. */
export function featureUpgrade(plans: PlanDef[], gate: FeatureGate, planId: string | null): string | null {
  if (featureOpen(plans, gate, planId)) return null;
  const need = rankOf(plans, gate.minPlan);
  return need < 0 ? null : (plans.slice(need).find((p) => !p.hidden)?.id ?? null);
}

/** The limit shown as the plan's «what it gives» line and as the bar: the one marked `main`, else the first that is not seats. */
export function mainLimit(gates: Gate[]): LimitGate | null {
  const limits = gates.filter((g): g is LimitGate => g.kind === "limit");
  return limits.find((g) => g.main) ?? limits.find((g) => g.key !== "team.seats") ?? limits[0] ?? null;
}

export const UNLIMITED = "∞";

/** The feature × plan table: one row per gate, one cell per plan — true / false for a feature, "100" / "∞" for a limit. */
export function gateRows(plans: PlanDef[], gates: Gate[]): { key: string; label: string; kind: Gate["kind"]; cells: (string | boolean)[] }[] {
  return gates.map((g) => ({
    key: g.key,
    label: g.label,
    kind: g.kind,
    cells: plans.map((p) => (g.kind === "feature" ? featureOpen(plans, g, p.id) : ((l) => (l === null ? UNLIMITED : String(l)))(limitFor(plans, g, p.id)))),
  }));
}

/**
 * A plan's «what's included», derived: every limit with its number, then the features. A plan above another
 * offered one says "everything in <that one>" and lists only what it adds — the way pricing pages read.
 */
export function planGateLines(plans: PlanDef[], gates: Gate[], planId: string): { inherits: string | null; limits: { label: string; limit: number | null }[]; features: string[] } {
  const rank = rankOf(plans, planId);
  let below = -1;
  for (let i = rank - 1; i >= 0; i--) {
    if (!plans[i].hidden) {
      below = i;
      break;
    }
  }
  const limits = gates.filter((g): g is LimitGate => g.kind === "limit").map((g) => ({ label: g.label, limit: limitFor(plans, g, planId) }));
  const features = gates
    .filter((g): g is FeatureGate => g.kind === "feature" && featureOpen(plans, g, planId) && rankOf(plans, g.minPlan) > below)
    .map((g) => g.label);
  return { inherits: below >= 0 ? plans[below].name : null, limits, features };
}

/** What pressing a plan's button means for someone who already pays: by rank first, then month → year is "more". */
export function planChangeKind(plans: PlanDef[], from: { planId: string; interval: Interval | null }, to: { planId: string; interval: Interval }): "same" | "upgrade" | "downgrade" {
  const d = rankOf(plans, to.planId) - rankOf(plans, from.planId);
  if (d !== 0) return d > 0 ? "upgrade" : "downgrade";
  if (!from.interval || from.interval === to.interval) return "same";
  return to.interval === "year" ? "upgrade" : "downgrade";
}
