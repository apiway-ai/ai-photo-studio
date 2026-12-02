import { card, StatusPill, tableWrap, td, th, tr, type StatusTone } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { SUB_STATUS } from "@/components/saas-admin/sub-status";
import { allSubscriptions, plans } from "@/lib/app-billing/billing";
import { billingMetrics, formatPrice, fromMinor } from "@/lib/app-billing/plans";
import { dateText } from "@/lib/i18n";
import { isAdmin } from "@/lib/saas-admin/access";
import { emailsById } from "@/lib/saas-admin/store";
import { t } from "@/lib/saas-admin/t";
import { plansConfig } from "@/plans.config";

/** Money at a glance (revenue per month, paying, trials, new and cancelled in 30 days) and every subscription. */
export default async function SubscriptionsPage() {
  if (!(await isAdmin())) return <AdminOnly active="subscriptions">{null}</AdminOnly>;
  const [subs, all, emails] = [await allSubscriptions(), await plans(), await emailsById()];
  const currency = plansConfig.currency;
  const m = billingMetrics(subs);
  const money = (minor: number, cur = currency) => formatPrice(fromMinor(minor, cur), cur.toUpperCase(), appConfig.locale || "en");
  const tiles: [string, string][] = [
    [t("Revenue per month"), money(m.mrr)],
    [t("Paying"), String(m.paying)],
    [t("On trial"), String(m.trialing)],
    [t("New in 30 days"), String(m.new30)],
    [t("Cancelled in 30 days"), String(m.churned30)],
  ];
  return (
    <AdminOnly active="subscriptions">
      <h1 className="sr-only">{t("Subscriptions")}</h1>
      <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-[repeat(auto-fit,minmax(168px,1fr))]">
        {tiles.map(([label, value]) => (
          <section key={label} className={card + " flex flex-col justify-between gap-2"}>
            <p className="text-pretty text-[12px] leading-4 text-app-ink-muted">{label}</p>
            <p className="text-[24px] font-semibold leading-7">{value}</p>
          </section>
        ))}
      </div>
      {subs.length ? (
        <div className={tableWrap}>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>{t("Customer")}</th>
                <th className={th}>{t("Plan")}</th>
                <th className={th}>{t("Status")}</th>
                <th className={th + " hidden md:table-cell"}>{t("Amount")}</th>
                <th className={th + " hidden lg:table-cell"}>{t("Started")}</th>
                <th className={th + " hidden lg:table-cell"}>{t("Renews / ends")}</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => {
                const st = SUB_STATUS[s.status] ?? { label: s.status, tone: "neutral" as StatusTone };
                return (
                  <tr key={s.id} className={tr}>
                    <td className={td + " [overflow-wrap:anywhere]"}>{s.userId ? (emails.get(s.userId) ?? t("deleted")) : t("deleted")}</td>
                    <td className={td}>
                      <span className="flex flex-wrap items-center gap-2">
                        {all.find((p) => p.id === s.planId)?.name ?? s.planId}
                        {s.source === "manual" ? <StatusPill tone="neutral" size="row">{t("given by hand")}</StatusPill> : null}
                      </span>
                    </td>
                    <td className={td}>
                      <StatusPill tone={st.tone} size="row">{t(st.label)}</StatusPill>
                    </td>
                    <td className={td + " hidden whitespace-nowrap md:table-cell"}>{s.source === "stripe" ? `${money(s.amount, s.currency)} / ${s.interval === "year" ? t("year") : t("month")}` : "—"}</td>
                    <td className={td + " hidden whitespace-nowrap lg:table-cell"}>{dateText(s.createdAt)}</td>
                    <td className={td + " hidden whitespace-nowrap lg:table-cell"}>{s.currentPeriodEnd ? dateText(s.currentPeriodEnd) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <section className={card}>
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("No subscriptions yet — they appear here when a customer chooses a plan.")}</p>
        </section>
      )}
    </AdminOnly>
  );
}
