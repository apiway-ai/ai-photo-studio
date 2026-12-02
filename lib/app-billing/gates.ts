/**
 * Gates — what each plan gives. Server only.
 *
 *   await requireFeature("export");                                  // page AND the server action that does it
 *   const room = await checkLimit(accountId, "items", used);         // before adding one more
 *   if (!room.ok) return { error: "limit", upgradeTo: room.upgradeTo };
 *
 * The list lives in ONE place — `gates` in plans.config.ts; the owner moves a feature to another plan or changes
 * a number in the admin (saved in `billing_gate_edits`, wins over the file). The pricing page, the cabinet's plan
 * cards and the admin's table are all derived from it, so the texts cannot promise what the code does not give.
 * Never write `requirePlan("pro")` in a feature's code — name the feature, not the plan.
 *
 * An account with no subscription yet (and on a trial) gets the FIRST plan's gates.
 */
import { redirect } from "next/navigation";
import { cache } from "react";

import { appConfig } from "@/app.config";
import { requireUser } from "@/lib/app-auth/session";
import type { AuthUser } from "@/lib/app-auth/store";
import { seatsUsed } from "@/lib/app-auth/team";
import { query } from "@/lib/db";
import { plansConfig } from "@/plans.config";

import { accountOf, plans, planOf } from "./billing";
import {
  BILLING_TAB,
  featureOpen,
  featureUpgrade,
  gatePlanId,
  gateRows,
  limitCheck,
  limitFor,
  mainLimit,
  mergeGates,
  planGateLines,
  type Gate,
  type GateEdit,
  type LimitCheck,
  type PlanDef,
} from "./plans";
import { t } from "./t";

// The list -----------------------------------------------------------------------------------------------

async function gateEdits(): Promise<GateEdit[]> {
  const rows = await query<{ key: string; min_plan: string | null; by_plan: unknown }>("select key, min_plan, by_plan from billing_gate_edits").catch(() => []);
  return rows.map((r) => ({
    key: r.key,
    minPlan: r.min_plan === null ? undefined : r.min_plan || null,
    byPlan: (typeof r.by_plan === "string" ? JSON.parse(r.by_plan) : r.by_plan) as Record<string, number | null> | null,
  }));
}

/** Read again from the database — for the admin's own actions (see `freshPlans`). */
export async function freshGates(): Promise<Gate[]> {
  return mergeGates(plansConfig.gates ?? [], await gateEdits());
}

/** plans.config.ts → gates with the owner's edits (one read per request). */
export const gates = cache(freshGates);

/** The admin's table saves one gate: a feature's plan (`null` = on no plan) or a limit's numbers (`null` = unlimited). */
export async function saveGateEdit(edit: { key: string; minPlan?: string | null; byPlan?: Record<string, number | null> }): Promise<void> {
  await query(
    `insert into billing_gate_edits (key, min_plan, by_plan, updated_at) values ($1, $2, $3::jsonb, now())
     on conflict (key) do update set min_plan = excluded.min_plan, by_plan = excluded.by_plan, updated_at = now()`,
    [edit.key, edit.minPlan === undefined ? null : (edit.minPlan ?? ""), edit.byPlan ? JSON.stringify(edit.byPlan) : null],
  );
}

async function gate<K extends Gate["kind"]>(key: string, kind: K): Promise<Extract<Gate, { kind: K }>> {
  const g = (await gates()).find((x) => x.key === key);
  if (!g) throw new Error(`Unknown gate "${key}" — the keys are in plans.config.ts → gates.`);
  if (g.kind !== kind) throw new Error(`Gate "${key}" is a ${g.kind}, not a ${kind} (plans.config.ts → gates).`);
  return g as Extract<Gate, { kind: K }>;
}

/** The plan whose gates the account gets: its subscription's, else the first plan's. */
export async function gatePlanOf(accountId: string): Promise<string | null> {
  return gatePlanId(await plans(), await planOf(accountId));
}

// Features -----------------------------------------------------------------------------------------------

/** For drawing: is the feature open on the account's plan? (No redirect.) */
export async function canUseFeature(accountId: string, key: string): Promise<boolean> {
  return featureOpen(await plans(), await gate(key, "feature"), await gatePlanOf(accountId));
}

/** The plan that opens a closed feature (for «Available on the {plan} plan»); null when it is open. */
export async function upgradeForFeature(accountId: string, key: string): Promise<PlanDef | null> {
  const all = await plans();
  const id = featureUpgrade(all, await gate(key, "feature"), await gatePlanOf(accountId));
  return all.find((p) => p.id === id) ?? null;
}

/**
 * The signed-in customer whose plan has the feature; otherwise to the Billing tab with the plan that opens it.
 * Use in the page or layout AND first thing in the server action that does the paid thing (actions are public
 * endpoints).
 */
export async function requireFeature(key: string, next = "/app"): Promise<{ user: AuthUser; accountId: string }> {
  const user = await requireUser(next);
  const accountId = accountOf(user);
  const all = await plans();
  const up = featureUpgrade(all, await gate(key, "feature"), await gatePlanOf(accountId));
  if (up || !(await canUseFeature(accountId, key))) redirect(`${BILLING_TAB}&upgrade=${encodeURIComponent(up ?? "")}&feature=${encodeURIComponent(key)}`);
  return { user, accountId };
}

// Limits -------------------------------------------------------------------------------------------------

/** The account's number for a limit; null = unlimited. */
export async function limitOf(accountId: string, key: string): Promise<number | null> {
  return limitFor(await plans(), await gate(key, "limit"), await gatePlanOf(accountId));
}

/** Before adding one more: `ok` while `used` is under the limit; `upgradeTo` — the plan with more room. */
export async function checkLimit(accountId: string, key: string, used: number): Promise<LimitCheck> {
  return limitCheck(await plans(), await gate(key, "limit"), await gatePlanOf(accountId), used);
}

type Counter = (accountId: string) => Promise<number>;

// On globalThis: Next bundles pages and server actions apart, each with its own copy of this module.
const counters = ((globalThis as unknown as { __appBillingUsage?: Map<string, Counter> }).__appBillingUsage ??= new Map<string, Counter>());

/**
 * The product says how to count a limit's current use — once, in `lib/saas/usage.ts` (imported by the cabinet's
 * layout): `registerUsage("items", (accountId) => countItems(accountId))`. The same counter feeds the Usage tab,
 * the bar in the «Plan» card and `checkLimitNow`.
 */
export function registerUsage(key: string, counter: Counter): void {
  counters.set(key, counter);
}

async function count(key: string, accountId: string): Promise<number> {
  // "team.seats" is counted by app-auth (people + invitations still waiting) unless the product registers its own.
  const counter = counters.get(key) ?? (key === "team.seats" ? seatsUsed : null);
  return counter ? counter(accountId).catch(() => 0) : 0;
}

/** `checkLimit` with the registered counter: "may one more be added right now?" */
export async function checkLimitNow(accountId: string, key: string): Promise<LimitCheck> {
  return checkLimit(accountId, key, await count(key, accountId));
}

export type UsageRow = { key: string; label: string; used: number; limit: number | null; main: boolean };

/** Every limit of the account's plan with its current use — the Usage tab and the bar in the «Plan» card. */
export async function usageOf(accountId: string): Promise<UsageRow[]> {
  const [all, list, planId] = [await plans(), await gates(), await gatePlanOf(accountId)];
  const main = mainLimit(list)?.key;
  const rows: UsageRow[] = [];
  for (const g of list) {
    if (g.kind !== "limit") continue;
    rows.push({ key: g.key, label: g.label, used: await count(g.key, accountId), limit: limitFor(all, g, planId), main: g.key === main });
  }
  return rows;
}

// Derived texts ------------------------------------------------------------------------------------------

/** The feature × plan table — the admin's editor, the cabinet's plan cards, the site's comparison. Offered plans only. */
export async function gateMatrix(): Promise<{ plans: PlanDef[]; rows: { key: string; label: string; kind: Gate["kind"]; cells: (string | boolean)[] }[] }> {
  const all = await plans();
  const shown = all.filter((p) => !p.hidden);
  const rows = gateRows(all, await gates());
  return { plans: shown, rows: rows.map((r) => ({ ...r, cells: r.cells.filter((_, i) => !all[i].hidden) })) };
}

const number = (n: number) => new Intl.NumberFormat(appConfig.locale || "en").format(n);

/** «What's included» of a plan from explicit lists (the admin's actions pass fresh ones). */
export function featureLines(all: PlanDef[], list: Gate[], planId: string): string[] {
  const plan = all.find((p) => p.id === planId);
  if (!plan) return [];
  const d = planGateLines(all, list, planId);
  return [
    ...(d.inherits ? [t("Everything in {plan}", { plan: d.inherits })] : []),
    ...d.limits.map((l) => (l.limit === null ? t("{label}: unlimited", { label: l.label }) : `${l.label}: ${number(l.limit)}`)),
    ...d.features,
    ...plan.features,
  ];
}

/** The «what's included» lines of a plan: derived from the gates, then the plan's hand-written extra lines. */
export async function planFeatureLines(planId: string): Promise<string[]> {
  return featureLines(await plans(), await gates(), planId);
}

/** The plan's one «what it gives» line — its main limit ("Items: 100"), or the plan's own short line. */
export async function planHeadline(planId: string): Promise<string> {
  const [all, list] = [await plans(), await gates()];
  const main = mainLimit(list);
  if (!main) return all.find((p) => p.id === planId)?.blurb ?? "";
  const limit = limitFor(all, main, planId);
  return limit === null ? t("{label}: unlimited", { label: main.label }) : `${main.label}: ${number(limit)}`;
}
