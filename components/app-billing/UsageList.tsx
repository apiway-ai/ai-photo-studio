import { btnRow } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { requireUser } from "@/lib/app-auth/session";
import { accountOf, plans } from "@/lib/app-billing/billing";
import { checkLimit, usageOf } from "@/lib/app-billing/gates";
import { BILLING_TAB } from "@/lib/app-billing/plans";
import { t } from "@/lib/app-billing/t";

import { UsageBar } from "./UsageBar";

/**
 * The Usage tab's rows: every limit of the plan and how much of it is used — from the gates and the counters the
 * product registered (`registerUsage`), no separate bookkeeping. A row at its limit carries the Upgrade button.
 */
export async function UsageList() {
  const accountId = accountOf(await requireUser("/app/account"));
  const [rows, all] = [await usageOf(accountId), await plans()];
  if (!rows.length) return <p className="text-[13px] text-app-ink-muted">{t("Nothing is limited on your plan.")}</p>;
  const out = [];
  for (const r of rows) {
    const full = r.limit !== null && r.used >= r.limit;
    const to = full ? (await checkLimit(accountId, r.key, r.used)).upgradeTo : null;
    const plan = all.find((p) => p.id === to);
    out.push(
      <li key={r.key} className="grid gap-2 border-t border-app-edge py-3 first:border-t-0 first:pt-0 last:pb-0">
        <UsageBar label={r.label} used={r.used} limit={r.limit} locale={appConfig.locale} />
        {full ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-pretty text-[12px] text-app-danger-ink">
              {t("The limit of your plan is reached")}
              {plan ? ` · ${t("More on the {plan} plan", { plan: plan.name })}` : ""}
            </span>
            <a href={`${BILLING_TAB}${plan ? `&upgrade=${encodeURIComponent(plan.id)}` : ""}`} className={btnRow}>
              {t("Upgrade")}
            </a>
          </div>
        ) : null}
      </li>,
    );
  }
  return <ul>{out}</ul>;
}
