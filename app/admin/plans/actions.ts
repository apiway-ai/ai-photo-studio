"use server";

/**
 * The admin's Plans page: connect Stripe, check and repair, real payments, save a plan, save the features-by-plan
 * table. Every action starts with `requireAdmin()` — an action is a public endpoint.
 */
import { revalidatePath } from "next/cache";

import { apiway } from "@/apiway-kit/sdk";
import { billingMode, freshPlans, savePlanEdit, setAllowLive } from "@/lib/app-billing/billing";
import { freshGates, saveGateEdit } from "@/lib/app-billing/gates";
import { connectStripe, disconnectStripe, repairStripe, type ConnectResult, type StripeReport } from "@/lib/app-billing/setup";
import { requireAdmin } from "@/lib/saas-admin/access";

const refresh = () => revalidatePath("/", "layout");

export async function connect(key: string): Promise<ConnectResult> {
  await requireAdmin();
  try {
    const r = await connectStripe(String(key ?? ""));
    refresh();
    return r;
  } catch (e) {
    await apiway.reportError(e, { path: "/admin/plans connect" });
    return { ok: false, error: "network" };
  }
}

export async function repair(): Promise<{ ok: boolean; report?: StripeReport }> {
  await requireAdmin();
  if (!(await billingMode()).configured) return { ok: false };
  const report = await repairStripe();
  refresh();
  return { ok: true, report };
}

export async function disconnect(): Promise<void> {
  await requireAdmin();
  await disconnectStripe();
  refresh();
}

export async function setRealPayments(on: boolean): Promise<void> {
  await requireAdmin();
  await setAllowLive(!!on);
  refresh();
}

const amount = (v: unknown) => {
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

/** The changed plan goes to Stripe by itself when it is connected (a new price is a NEW Stripe price; the old one is archived). */
async function push(): Promise<{ stripe: "off" | "sent" | "failed"; detail?: string }> {
  if (!(await billingMode()).configured) return { stripe: "off" };
  const r = await repairStripe();
  const bad = [r.products, r.prices, r.portal].find((s) => !s.ok);
  return bad ? { stripe: "failed", detail: bad.detail } : { stripe: "sent" };
}

export type SaveResult = { ok: boolean; stripe?: "off" | "sent" | "failed"; detail?: string };

export async function savePlan(input: { planId: string; name: string; blurb: string; month: string; year: string; extra: string; hidden: boolean }): Promise<SaveResult> {
  await requireAdmin();
  if (!(await freshPlans()).some((p) => p.id === input.planId)) return { ok: false };
  await savePlanEdit({
    planId: input.planId,
    name: String(input.name ?? "").trim().slice(0, 60) || null,
    blurb: String(input.blurb ?? "").trim().slice(0, 200),
    features: String(input.extra ?? "").split("\n").map((s) => s.trim().slice(0, 120)).filter(Boolean).slice(0, 20),
    month: amount(input.month),
    year: amount(input.year),
    hidden: !!input.hidden,
  });
  const pushed = await push().catch(async (e) => {
    await apiway.reportError(e, { path: "/admin/plans save" });
    return { stripe: "failed" as const, detail: e instanceof Error ? e.message : String(e) };
  });
  refresh();
  return { ok: true, ...pushed };
}

export type GateInput = { key: string; minPlan?: string | null; byPlan?: Record<string, number | null> };

/** The «features by plan» table: a feature's plan (`null` = on no plan) or a limit's numbers (`null` = unlimited). */
export async function saveGates(edits: GateInput[]): Promise<SaveResult> {
  await requireAdmin();
  const [ids, list] = [new Set((await freshPlans()).map((p) => p.id)), await freshGates()];
  for (const e of Array.isArray(edits) ? edits.slice(0, 200) : []) {
    const gate = list.find((g) => g.key === e?.key);
    if (!gate) continue;
    if (gate.kind === "feature") {
      const min = e.minPlan === null || e.minPlan === undefined ? null : String(e.minPlan);
      if (min !== null && !ids.has(min)) continue;
      await saveGateEdit({ key: gate.key, minPlan: min });
    } else {
      const byPlan: Record<string, number | null> = {};
      for (const [planId, v] of Object.entries(e.byPlan ?? {})) {
        if (!ids.has(planId)) continue;
        byPlan[planId] = v === null ? null : Math.max(0, Math.floor(Number(v)) || 0);
      }
      await saveGateEdit({ key: gate.key, byPlan });
    }
  }
  // «What's included» of each product in Stripe follows the table.
  const pushed = await push().catch(() => ({ stripe: "failed" as const }));
  refresh();
  return { ok: true, ...pushed };
}
