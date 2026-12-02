import Link from "next/link";

import { btnRow, card, panelTitle, StatusPill, tableWrap, td, th, tr } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { allSubscriptions, plans } from "@/lib/app-billing/billing";
import { billingMetrics, formatPrice, fromMinor } from "@/lib/app-billing/plans";
import { dateText } from "@/lib/i18n";
import { isAdmin } from "@/lib/saas-admin/access";
import { hasSiteMessages } from "@/lib/saas-admin/landing";
import { launchSteps, type LaunchStep } from "@/lib/saas-admin/launch";
import { customerCounts, listUsers, newMessagesCount } from "@/lib/saas-admin/store";
import { t } from "@/lib/saas-admin/t";
import { plansConfig } from "@/plans.config";

function StepMark({ state, n }: { state: LaunchStep["state"]; n: number }) {
  if (state === "done") {
    return (
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-app-ok text-app-bg" aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10l4 4 8-8" />
        </svg>
      </span>
    );
  }
  return <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-app-plane text-[11px] font-medium text-app-ink-muted" aria-hidden="true">{n}</span>;
}

const STATE: Record<LaunchStep["state"], { label: string; tone: "ok" | "warn" | "neutral" }> = {
  done: { label: "Done", tone: "ok" },
  todo: { label: "To do", tone: "warn" },
  check: { label: "Check", tone: "neutral" },
};

/**
 * The admin's first screen: the owner's customers in numbers, what is left before launch, and who signed up
 * last. (The route `/admin` belongs to the kit's template, which re-exports this page.)
 */
export async function OverviewPage() {
  if (!(await isAdmin())) return <AdminOnly active="overview">{null}</AdminOnly>;
  const [counts, subs, all, latest, steps, messages] = [await customerCounts(), await allSubscriptions(), await plans(), await listUsers("", 8), await launchSteps(), (await hasSiteMessages()) ? await newMessagesCount() : null];
  const m = billingMetrics(subs);
  const currency = plansConfig.currency;
  const planName = (id: string | null) => all.find((p) => p.id === id)?.name ?? (id ? id : t("No plan yet"));
  const tiles: { label: string; value: string; href: string }[] = [
    { label: t("Customers"), value: String(counts.customers), href: "/admin/customers" },
    { label: t("Paying"), value: String(m.paying), href: "/admin/subscriptions" },
    { label: t("On trial"), value: String(m.trialing), href: "/admin/subscriptions" },
    { label: t("Revenue per month"), value: formatPrice(fromMinor(m.mrr, currency), currency.toUpperCase(), appConfig.locale || "en"), href: "/admin/subscriptions" },
    { label: t("New in 30 days"), value: String(counts.new30), href: "/admin/customers" },
    { label: t("Cancelled in 30 days"), value: String(m.churned30), href: "/admin/subscriptions" },
    ...(messages === null ? [] : [{ label: t("New messages from the site"), value: String(messages), href: "/admin/messages" }]),
  ];
  const left = steps.filter((s) => s.state === "todo").length;
  return (
    <AdminOnly active="overview">
      <h1 className="sr-only">{t("Overview")}</h1>
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-[repeat(auto-fit,minmax(168px,1fr))]">
          {tiles.map((tile) => (
            <Link key={tile.label} href={tile.href} className={card + " flex flex-col justify-between gap-2 transition-colors hover:bg-app-hover"}>
              <span className="text-pretty text-[12px] leading-4 text-app-ink-muted">{tile.label}</span>
              <span className="text-[24px] font-semibold leading-7 text-app-foreground">{tile.value}</span>
            </Link>
          ))}
        </div>

        <div className="grid items-start gap-4 xl:grid-cols-2">
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={panelTitle}>{t("Before launch")}</h2>
              <StatusPill tone={left ? "warn" : "ok"} size="row">{left ? t("{n} left", { n: left }) : t("Everything is ready")}</StatusPill>
            </div>
            <ol className="mt-3 grid">
              {steps.map((s, i) => (
                <li key={s.key} className="flex flex-wrap items-start gap-x-3 gap-y-2 border-t border-app-rule py-3 first:border-t-0 first:pt-0 last:pb-0">
                  <StepMark state={s.state} n={i + 1} />
                  <div className="min-w-[200px] flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-app-foreground">
                      <span className="text-pretty">{s.title}</span>
                      {s.state === "done" ? null : <StatusPill tone={STATE[s.state].tone} size="compact">{t(STATE[s.state].label)}</StatusPill>}
                    </p>
                    <p className="mt-0.5 text-pretty text-[12px] leading-5 text-app-ink-muted">{s.text}</p>
                  </div>
                  {s.link && s.state !== "done" ? (
                    s.link.external ? (
                      <a href={s.link.href} target="_blank" rel="noopener noreferrer" className={btnRow + " ml-8 sm:ml-0"}>{s.link.label}</a>
                    ) : (
                      <Link href={s.link.href} className={btnRow + " ml-8 sm:ml-0"}>{s.link.label}</Link>
                    )
                  ) : null}
                </li>
              ))}
            </ol>
          </section>

          <section>
            {latest.length ? (
              <div className={tableWrap}>
                <div className="flex items-center justify-between gap-2 px-5 pb-1 pt-[18px]">
                  <h2 className={panelTitle}>{t("Latest customers")}</h2>
                  <Link href="/admin/customers" className={btnRow}>{t("All customers")}</Link>
                </div>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={th}>{t("Customer")}</th>
                      <th className={th}>{t("Plan")}</th>
                      <th className={th + " hidden md:table-cell"}>{t("Joined")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latest.map((u) => (
                      <tr key={u.id} className={tr}>
                        <td className={td}>
                          <span className="block text-[13px] font-medium [overflow-wrap:anywhere]">{u.name || u.email}</span>
                          {u.name ? <span className="mt-0.5 block text-app-ink-muted [overflow-wrap:anywhere]">{u.email}</span> : null}
                        </td>
                        <td className={td}>
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="sm:whitespace-nowrap">{planName(u.planId)}</span>
                            {u.status === "trialing" ? <StatusPill tone="info" size="row">{t("Trial")}</StatusPill> : null}
                          </span>
                        </td>
                        <td className={td + " hidden whitespace-nowrap md:table-cell"}>{dateText(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={card}>
                <h2 className={panelTitle}>{t("Latest customers")}</h2>
                <p className="mt-2 text-pretty text-[13px] text-app-ink-muted">{t("No customers yet — they appear here when someone signs up on your site.")}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminOnly>
  );
}
