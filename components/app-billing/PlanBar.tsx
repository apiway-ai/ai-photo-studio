import { StatusPill } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { requireUser } from "@/lib/app-auth/session";
import { accountOf, activeSubscription, plans } from "@/lib/app-billing/billing";
import { usageOf } from "@/lib/app-billing/gates";
import { t } from "@/lib/app-billing/t";

import { UsageBar } from "./UsageBar";

/**
 * The plan's name and the bar of its main limit — for the «Plan» card on the account's Profile tab.
 * Loads its own data; place it and add the link to the Billing tab next to it.
 */
export async function PlanBar() {
  const accountId = accountOf(await requireUser("/app/account"));
  const [sub, all, usage] = [await activeSubscription(accountId), await plans(), await usageOf(accountId)];
  const plan = all.find((p) => p.id === sub?.planId);
  const main = usage.find((u) => u.main) ?? usage[0];
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[16px] font-medium text-app-foreground">{plan?.name ?? t("You have not chosen a plan yet")}</span>
        {sub?.status === "trialing" ? <StatusPill tone="info" size="row">{t("Trial")}</StatusPill> : null}
        {sub?.status === "past_due" ? <StatusPill tone="warn" size="row">{t("Payment failed")}</StatusPill> : null}
      </div>
      {main ? <UsageBar label={main.label} used={main.used} limit={main.limit} locale={appConfig.locale} /> : null}
    </div>
  );
}
