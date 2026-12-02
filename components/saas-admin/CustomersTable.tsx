"use client";

import { useEffect, useState } from "react";

import { btn, btnDangerGhost, btnGhost, ConfirmDialog, Dialog, dialogGrid, dialogLabel, input, RowMenu, Select, StatusPill, tableWrap, td, th, tr, useToast, type StatusTone } from "@/apiway-kit/design-system";
import { SUB_STATUS } from "@/components/saas-admin/sub-status";
import type { Person } from "@/lib/app-auth/team";
import type { Subscription } from "@/lib/app-billing/billing";
import { formatPrice, fromMinor } from "@/lib/app-billing/plans";
import { dateText } from "@/lib/i18n";
import { blockUser, customerDetails, deleteUserAccount, giveAccess, removeAccess } from "@/lib/saas-admin/actions";
import type { AdminUser } from "@/lib/saas-admin/store";
import { t } from "@/lib/saas-admin/t";

type PlanName = { id: string; name: string };

/** The plan with what is special about it right now: on trial, a payment is late, given by hand. */
function PlanCell({ user, planName }: { user: AdminUser; planName: (id: string | null) => string }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="whitespace-nowrap">{planName(user.planId)}</span>
      {user.status === "trialing" ? <StatusPill tone="info" size="row">{t("Trial")}</StatusPill> : null}
      {user.status === "past_due" ? <StatusPill tone="warn" size="row">{t("Past due")}</StatusPill> : null}
      {user.source === "manual" ? <StatusPill tone="neutral" size="row">{t("given by hand")}</StatusPill> : null}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[12px] text-app-ink-muted">{label}</p>
      <div className="text-[14px] text-app-foreground [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

/**
 * The customers: the table takes the whole width and nothing in it is cut — long emails wrap. A row opens the
 * customer's card (the wide dialog): who they are, the people of their account, their subscriptions; block,
 * give access by hand and delete live there and in the row's ⋯.
 */
export function CustomersTable({ users, plans, paidPlans, locale }: { users: AdminUser[]; plans: PlanName[]; paidPlans: PlanName[]; locale: string }) {
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [grantFor, setGrantFor] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [plan, setPlan] = useState(paidPlans.at(-1)?.id ?? "");
  const [until, setUntil] = useState("");
  const [details, setDetails] = useState<{ people: Person[]; subscriptions: Subscription[] } | null>(null);
  const open = users.find((u) => u.id === openId) ?? null;
  const planName = (id: string | null) => plans.find((p) => p.id === id)?.name ?? (id ? id : t("No plan yet"));
  const accountId = open?.accountId;

  useEffect(() => {
    setDetails(null);
    if (!accountId) return;
    let stale = false;
    void customerDetails(accountId).then((d) => !stale && setDetails(d));
    return () => {
      stale = true;
    };
  }, [accountId]);

  const block = (u: AdminUser) => void blockUser(u.id, !u.blocked).then(() => toast(u.blocked ? t("Unblocked") : t("Blocked")));
  const menu = (u: AdminUser) => [
    { label: t("Open"), onSelect: () => setOpenId(u.id) },
    { label: u.blocked ? t("Unblock") : t("Block"), onSelect: () => block(u) },
    { label: t("Give access"), onSelect: () => setGrantFor(u) },
    ...(u.source === "manual" ? [{ label: t("Remove access"), onSelect: () => void removeAccess(u.accountId).then(() => toast(t("Saved"))) }] : []),
    { label: t("Delete account"), onSelect: () => setDeleting(u), danger: true },
  ];

  return (
    <>
      <div className={tableWrap}>
        <table className="w-full">
          <thead>
            <tr>
              <th className={th}>{t("Customer")}</th>
              <th className={th + " hidden sm:table-cell"}>{t("Plan")}</th>
              <th className={th + " hidden md:table-cell"}>{t("Joined")}</th>
              <th className={th + " hidden lg:table-cell"}>{t("Last sign-in")}</th>
              <th className={th + " w-14"} />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={tr}>
                <td className={td}>
                  <button type="button" onClick={() => setOpenId(u.id)} className="block w-full text-left outline-none focus-visible:underline">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium [overflow-wrap:anywhere]">{u.name || u.email}</span>
                      {u.blocked ? <StatusPill tone="danger" size="row">{t("Blocked")}</StatusPill> : null}
                      {u.role === "member" ? <StatusPill tone="neutral" size="row">{t("in a team")}</StatusPill> : null}
                    </span>
                    {u.name ? <span className="app-data mt-0.5 block text-app-ink-muted [overflow-wrap:anywhere]">{u.email}</span> : null}
                    {/* On a phone the plan stands under the name instead of squeezing it from a column of its own. */}
                    <span className="mt-1 block text-app-ink-muted sm:hidden">
                      <PlanCell user={u} planName={planName} />
                    </span>
                  </button>
                </td>
                <td className={td + " hidden sm:table-cell"}>
                  <PlanCell user={u} planName={planName} />
                </td>
                <td className={td + " hidden whitespace-nowrap md:table-cell"}>{dateText(u.createdAt)}</td>
                <td className={td + " hidden whitespace-nowrap lg:table-cell"}>{u.lastLoginAt ? dateText(u.lastLoginAt, true) : "—"}</td>
                <td className={td + " w-14 text-right"}>
                  <RowMenu items={menu(u)} ariaLabel={t("More actions")} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={!!open}
        title={open ? open.name || open.email : ""}
        onClose={() => setOpenId(null)}
        footerStart={
          open ? (
            <button type="button" className={btnDangerGhost} onClick={() => setDeleting(open)}>
              {t("Delete account")}
            </button>
          ) : null
        }
        footer={
          open ? (
            <>
              <button type="button" className={btnGhost} onClick={() => block(open)}>
                {open.blocked ? t("Unblock") : t("Block")}
              </button>
              <button type="button" className={btn} onClick={() => setGrantFor(open)}>
                {t("Give access")}
              </button>
            </>
          ) : null
        }
      >
        {open ? (
          <div className="grid gap-6">
            <div className={dialogGrid}>
              <Fact label={t("Email")}>{open.email}</Fact>
              <Fact label={t("Plan")}>
                <PlanCell user={open} planName={planName} />
              </Fact>
              <Fact label={t("Joined")}>{dateText(open.createdAt)}</Fact>
              <Fact label={t("Last sign-in")}>{open.lastLoginAt ? dateText(open.lastLoginAt, true) : "—"}</Fact>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2">
            <section>
              <h3 className={dialogLabel}>{t("People of this account")}</h3>
              {details ? (
                <ul className="grid gap-1.5">
                  {details.people.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-app-xl border border-app-edge px-3 py-2 text-[13px]">
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {p.name ? <span className="font-medium">{p.name} · </span> : null}
                        {p.email}
                      </span>
                      <StatusPill tone={p.role === "owner" ? "info" : "neutral"} size="row">{p.role === "owner" ? t("owner") : t("member")}</StatusPill>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-app-ink-muted">{t("Loading…")}</p>
              )}
            </section>

            <section>
              <h3 className={dialogLabel}>{t("Subscriptions")}</h3>
              {!details ? (
                <p className="text-[13px] text-app-ink-muted">{t("Loading…")}</p>
              ) : details.subscriptions.length ? (
                <ul className="grid gap-1.5">
                  {details.subscriptions.map((s) => {
                    const st = SUB_STATUS[s.status] ?? { label: s.status, tone: "neutral" as StatusTone };
                    return (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-app-xl border border-app-edge px-3 py-2 text-[13px]">
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="font-medium">{planName(s.planId)}</span>
                          <StatusPill tone={st.tone} size="row">{t(st.label)}</StatusPill>
                          {s.source === "manual" ? <span className="text-app-ink-muted">{t("given by hand")}</span> : null}
                        </span>
                        <span className="text-app-ink-muted">
                          {s.source === "stripe" ? `${formatPrice(fromMinor(s.amount, s.currency), s.currency.toUpperCase(), locale)} / ${s.interval === "year" ? t("year") : t("month")} · ` : ""}
                          {t("from {date}", { date: dateText(s.createdAt) })}
                          {s.currentPeriodEnd ? ` · ${t("until {date}", { date: dateText(s.currentPeriodEnd) })}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[13px] text-app-ink-muted">{t("No subscriptions yet — the customer has not chosen a plan.")}</p>
              )}
            </section>
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={!!grantFor}
        size="question"
        title={t("Give access")}
        onClose={() => setGrantFor(null)}
        footer={
          <>
            <button type="button" className={btnGhost} onClick={() => setGrantFor(null)}>{t("Cancel")}</button>
            <button
              type="button"
              className={btn}
              onClick={() => {
                if (grantFor) void giveAccess(grantFor.accountId, plan, until).then(() => toast(t("Saved")));
                setGrantFor(null);
              }}
            >
              {t("Save")}
            </button>
          </>
        }
      >
        <div className="grid gap-4">
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("{email} gets this plan without paying — for a partner, a test or a gift.", { email: grantFor?.email ?? "" })}</p>
          <div>
            <span className={dialogLabel}>{t("Plan")}</span>
            <Select value={plan} onChange={setPlan} options={paidPlans.map((p) => ({ value: p.id, label: p.name }))} ariaLabel={t("Plan")} />
          </div>
          <div>
            <label className={dialogLabel} htmlFor="until">{t("Until (empty = no end)")}</label>
            <input id="until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={input} />
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title={t("Delete {email}?", { email: deleting?.email ?? "" })}
        description={t("The account, its sessions and its data go; a Stripe subscription is cancelled first. Payments stay in Stripe.")}
        confirmLabel={t("Delete")}
        cancelLabel={t("Cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          const u = deleting;
          setDeleting(null);
          setOpenId(null);
          if (u)
            void deleteUserAccount(u.id).then((r) => {
              if (!r.ok && r.message) toast(r.message, "error");
            });
        }}
      />
    </>
  );
}
