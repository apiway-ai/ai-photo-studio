import { card, panelTitle } from "@/apiway-kit/design-system";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { PlansEditor } from "@/components/saas-admin/PlansEditor";
import { PlansGateTable } from "@/components/saas-admin/PlansGateTable";
import { StripeConnect } from "@/components/saas-admin/StripeControls";
import { allSubscriptions, billingMode, payersByPlan, plans } from "@/lib/app-billing/billing";
import { featureLines, gates } from "@/lib/app-billing/gates";
import { BILLING_TAB, limitFor } from "@/lib/app-billing/plans";
import { webhookUrl, type StripeReport } from "@/lib/app-billing/setup";
import { reachableByStripe } from "@/lib/app-billing/rules";
import { stripeSettings } from "@/lib/app-billing/stripe";
import { t } from "@/lib/app-billing/t";
import { plansConfig } from "@/plans.config";

/** Payments (connect Stripe with one key, what is set up there, real payments), the plans, and what each plan gives. */
export default async function PlansPage() {
  const [mode, all, list, payers, subs, settings] = [await billingMode(), await plans(), await gates(), await payersByPlan(), await allSubscriptions(), await stripeSettings()];
  return (
    <AdminOnly active="plans">
      <h1 className="sr-only">{t("Plans")}</h1>
      <div className="grid gap-4">
        <StripeConnect
          state={{
            configured: mode.configured,
            test: mode.test,
            allowLive: mode.allowLive,
            managed: mode.fromEnv,
            keyTail: mode.keyTail,
            account: mode.account,
            report: (settings.report as StripeReport | null) ?? null,
            paidOnce: subs.some((s) => s.source === "stripe" && s.livemode === !mode.test),
            local: !reachableByStripe(webhookUrl()),
            checkHref: BILLING_TAB,
          }}
        />

        <section className="grid gap-3">
          <div className="px-1">
            <h2 className={panelTitle}>{t("Your plans")}</h2>
            <p className="mt-1 text-pretty text-[13px] text-app-ink-muted">{t("Names, prices and what each plan gives. The pricing page and the customers' cabinet show exactly this.")}</p>
          </div>
          <PlansEditor
            currency={plansConfig.currency}
            plans={all.map((p) => ({
              id: p.id,
              name: p.name,
              blurb: p.blurb,
              month: p.price.month,
              year: p.price.year,
              hidden: !!p.hidden,
              extra: p.features,
              // The lines derived from the table below — shown as they will read on the pricing page.
              derived: featureLines(all, list, p.id).slice(0, p.features.length ? -p.features.length : undefined),
              payers: payers[p.id] ?? 0,
            }))}
          />
        </section>

        <section className={card + " grid gap-3"}>
          <div>
            <h2 className={panelTitle}>{t("Features by plan")}</h2>
            <p className="mt-1 text-pretty text-[13px] text-app-ink-muted">{t("Tick the plan a feature starts from — higher plans get it too. For a limit, type a number; leave it empty for «unlimited».")}</p>
          </div>
          <PlansGateTable
            plans={all.map((p) => ({ id: p.id, name: p.name }))}
            gates={list.map((g) => (g.kind === "feature" ? { key: g.key, label: g.label, kind: g.kind, minPlan: g.minPlan } : { key: g.key, label: g.label, kind: g.kind, byPlan: Object.fromEntries(all.map((p) => [p.id, limitFor(all, g, p.id)])) }))}
          />
        </section>
      </div>
    </AdminOnly>
  );
}
