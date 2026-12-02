import { btnCard, Notice } from "@/apiway-kit/design-system";
import { requireUser } from "@/lib/app-auth/session";
import { accountOf, plans } from "@/lib/app-billing/billing";
import { checkLimitNow, upgradeForFeature } from "@/lib/app-billing/gates";
import { BILLING_TAB } from "@/lib/app-billing/plans";
import { t } from "@/lib/app-billing/t";

/**
 * What stands in the place of something the plan does not give: «Available on the {plan} plan» + Upgrade.
 * `feature` — a feature's key; `limit` — a limit's key (shown only once the limit is reached). Draws nothing
 * while the plan has it, so it can simply be placed next to the feature:
 *
 *   {(await canUseFeature(accountId, "export")) ? <ExportButton /> : <UpgradeHint feature="export" />}
 *   <UpgradeHint limit="items" />
 *
 * A limit is never named without the way out of it — the Upgrade button is part of the message.
 */
export async function UpgradeHint({ feature, limit, className }: { feature?: string; limit?: string; className?: string }) {
  const accountId = accountOf(await requireUser("/app"));
  const up = (planId: string | null) => (
    <a href={`${BILLING_TAB}${planId ? `&upgrade=${encodeURIComponent(planId)}` : ""}`} className={btnCard}>
      {t("Upgrade")}
    </a>
  );
  if (feature) {
    const plan = await upgradeForFeature(accountId, feature);
    if (!plan) return null;
    return <Notice tone="info" title={t("Available on the {plan} plan", { plan: plan.name })} action={up(plan.id)} className={className} />;
  }
  if (limit) {
    const room = await checkLimitNow(accountId, limit);
    if (room.ok) return null;
    const plan = (await plans()).find((p) => p.id === room.upgradeTo);
    return (
      <Notice tone="warn" title={t("The limit of your plan is reached")} action={up(plan?.id ?? null)} className={className}>
        {t("Used {used} of {limit}", { used: room.used, limit: room.limit ?? 0 })}
        {plan ? ` · ${t("More on the {plan} plan", { plan: plan.name })}` : ""}
      </Notice>
    );
  }
  return null;
}
