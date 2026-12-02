"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btnCard, useToast } from "@/apiway-kit/design-system";
import { saveGates, type GateInput } from "@/app/admin/plans/actions";
import { t } from "@/lib/app-billing/t";

type Row = { key: string; label: string; kind: "feature"; minPlan: string | null } | { key: string; label: string; kind: "limit"; byPlan: Record<string, number | null> };

/**
 * Feature × plan. A feature: tick the plan it starts from — higher plans get it too (untick the lowest to move it
 * up; all unticked = on no plan). A limit: a number per plan, empty = unlimited. The owner moves a feature to
 * another plan here, without code; the pricing page and the cabinet follow.
 */
export function PlansGateTable({ plans, gates }: { plans: { id: string; name: string }[]; gates: Row[] }) {
  const initial = () => ({
    min: Object.fromEntries(gates.filter((g) => g.kind === "feature").map((g) => [g.key, g.kind === "feature" ? g.minPlan : null])) as Record<string, string | null>,
    limits: Object.fromEntries(
      gates.filter((g) => g.kind === "limit").map((g) => [g.key, Object.fromEntries(plans.map((p) => [p.id, g.kind === "limit" && g.byPlan[p.id] !== null && g.byPlan[p.id] !== undefined ? String(g.byPlan[p.id]) : ""]))]),
    ) as Record<string, Record<string, string>>,
  });
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const rank = (id: string | null) => (id ? plans.findIndex((p) => p.id === id) : -1);

  if (!gates.length) return <p className="text-[13px] text-app-ink-muted">{t("Nothing is split between the plans yet.")}</p>;

  const save = () =>
    start(async () => {
      const edits: GateInput[] = [];
      for (const g of gates) {
        if (g.kind === "feature") {
          if (v.min[g.key] !== saved.min[g.key]) edits.push({ key: g.key, minPlan: v.min[g.key] });
        } else if (JSON.stringify(v.limits[g.key]) !== JSON.stringify(saved.limits[g.key])) {
          edits.push({ key: g.key, byPlan: Object.fromEntries(plans.map((p) => [p.id, v.limits[g.key][p.id].trim() === "" ? null : Math.max(0, Math.floor(Number(v.limits[g.key][p.id].replace(/\s/g, ""))) || 0)])) });
        }
      }
      const r = await saveGates(edits);
      if (!r.ok) return toast(t("Could not save — try again."), "error");
      setSaved(v);
      toast(t("Saved"));
      router.refresh();
    });

  return (
    <div className="grid gap-3">
      <div className="overflow-hidden rounded-app-xl border border-app-edge">
        <table className="w-full table-fixed">
          <thead>
            <tr>
              <th scope="col" className="w-[34%] px-3.5 py-2.5 text-left text-[12px] font-normal text-app-ink-muted max-sm:w-[28%] max-sm:px-2">{t("Feature")}</th>
              {plans.map((p) => (
                <th key={p.id} scope="col" className="px-1.5 py-2.5 text-center text-[12px] font-medium text-app-foreground [overflow-wrap:anywhere] max-sm:px-0.5 max-sm:text-[11px]">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {gates.map((g) => (
              <tr key={g.key} className="border-t border-app-edge">
                <th scope="row" className="break-words px-3.5 py-2.5 text-left text-[13px] font-normal text-app-foreground max-sm:px-2 max-sm:text-[12px]">{g.label}</th>
                {plans.map((p, i) => (
                  <td key={p.id} className="px-1.5 py-2 text-center max-sm:px-1">
                    {g.kind === "feature" ? (
                      <input
                        type="checkbox"
                        className="h-[18px] w-[18px] cursor-pointer align-middle accent-app-primary"
                        aria-label={t("{feature} on the {plan} plan", { feature: g.label, plan: p.name })}
                        checked={rank(v.min[g.key]) >= 0 && i >= rank(v.min[g.key])}
                        onChange={(e) => setV((s) => ({ ...s, min: { ...s.min, [g.key]: e.target.checked ? p.id : (plans[i + 1]?.id ?? null) } }))}
                      />
                    ) : (
                      <input
                        inputMode="numeric"
                        placeholder="∞"
                        aria-label={t("{feature} on the {plan} plan", { feature: g.label, plan: p.name })}
                        value={v.limits[g.key][p.id]}
                        onChange={(e) => setV((s) => ({ ...s, limits: { ...s.limits, [g.key]: { ...s.limits[g.key], [p.id]: e.target.value.replace(/[^\d\s]/g, "") } } }))}
                        className="h-9 w-full max-w-[96px] rounded-app-pill border border-app-rule bg-app-bg px-2 max-sm:px-1 text-center text-[13px] text-app-foreground outline-none placeholder:text-app-ink-soft focus:border-app-foreground max-sm:text-[16px]"
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <button type="button" className={btnCard} disabled={!dirty || pending} onClick={save}>
          {pending ? t("Saving…") : t("Save")}
        </button>
      </div>
    </div>
  );
}
