"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btnCard, btnRow, ConfirmDialog, input, panelTitle, StatusPill, td, th, tr, useToast } from "@/apiway-kit/design-system";
import type { Invite, InviteProblem, Person } from "@/lib/app-auth/team";
import { t } from "@/lib/app-auth/t";

import { Avatar } from "./ProfilePhoto";

/** The kit's cells are 20px apart; on a phone that leaves a name no room. */
const cell = td + " max-sm:px-3";
const head = th + " max-sm:px-3";

const PROBLEM: Record<InviteProblem, string> = {
  "not-owner": "Only the owner of the account invites and removes people.",
  "bad-email": "Enter a real email address.",
  self: "This is your own email.",
  "already-here": "This person is already here or invited.",
  "other-team": "This person already works in another team.",
  "no-seats": "All seats of your plan are taken.",
  "not-sent": "Could not send the invitation — try again in a minute.",
};

type InviteAnswer = { ok: true } | { ok: false; problem: InviteProblem };

/**
 * The account's people: who is here, who is invited, «Invite by email», «Remove». Only the owner changes it.
 * The page passes its own server actions (they check the plan's seats) — this component only draws and asks.
 * Next to the seats there is always the way to more of them (`upgradeHref`).
 */
export function TeamList({
  people,
  invites,
  meId,
  canManage,
  seats,
  upgradeHref,
  invite,
  remove,
  cancel,
}: {
  people: Person[];
  invites: Invite[];
  meId: string;
  /** The viewer is the owner of the account. */
  canManage: boolean;
  /** Seats taken and the plan's limit (`null` — no limit). */
  seats: { used: number; limit: number | null };
  upgradeHref: string;
  invite: (email: string) => Promise<InviteAnswer>;
  remove: (memberId: string) => Promise<void>;
  cancel: (inviteId: string) => Promise<void>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Person | null>(null);
  const [pending, start] = useTransition();
  const full = seats.limit !== null && seats.used >= seats.limit;

  const run = (work: () => Promise<void>) =>
    start(async () => {
      await work();
      router.refresh();
    });

  return (
    <section className="app-card rounded-app-card bg-white shadow-app-card-soft">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pb-3 pt-[18px]">
        <h2 className={panelTitle}>{t("People")}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="whitespace-nowrap text-[13px] text-app-ink-muted">
            {seats.limit === null ? t("People: {used}", { used: seats.used }) : t("Seats: {used} of {limit}", { used: seats.used, limit: seats.limit })}
          </span>
          {seats.limit !== null ? (
            <a href={upgradeHref} className={full ? btnCard : btnRow}>{t("Upgrade")}</a>
          ) : null}
        </div>
      </div>

      <table className="w-full table-fixed border-t border-app-rule">
        <thead>
          <tr>
            <th className={head}>{t("Name")}</th>
            <th className={head + " hidden w-[32%] sm:table-cell"}>{t("Email")}</th>
            <th className={head + " w-[104px] sm:w-[130px]"} />
            <th className={head + " w-[96px] sm:w-[130px]"} />
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.id} className={tr}>
              <td className={cell}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="max-sm:hidden"><Avatar photo={p.photo} name={p.name} email={p.email} /></span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium [overflow-wrap:anywhere]">
                      {p.name || p.email}
                      {p.id === meId ? <span className="whitespace-nowrap font-normal text-app-ink-soft"> · {t("You")}</span> : null}
                    </span>
                    {p.name ? <span className="block text-app-ink-muted [overflow-wrap:anywhere] sm:hidden">{p.email}</span> : null}
                  </span>
                </span>
              </td>
              <td className={cell + " hidden [overflow-wrap:anywhere] sm:table-cell"}>{p.email}</td>
              <td className={cell}>
                <StatusPill tone={p.role === "owner" ? "solid" : "neutral"} size="row">{p.role === "owner" ? t("Owner") : t("Member")}</StatusPill>
              </td>
              <td className={cell + " text-right"}>
                {canManage && p.role === "member" ? (
                  <button type="button" disabled={pending} onClick={() => setLeaving(p)} className={btnRow}>{t("Remove")}</button>
                ) : null}
              </td>
            </tr>
          ))}
          {invites.map((i) => (
            <tr key={"i" + i.id} className={tr}>
              <td className={cell}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="max-sm:hidden"><Avatar photo={null} name="" email={i.email} /></span>
                  <span className="min-w-0 text-[13px] text-app-ink-muted [overflow-wrap:anywhere]">{i.email}</span>
                </span>
              </td>
              <td className={cell + " hidden [overflow-wrap:anywhere] sm:table-cell"}>{i.email}</td>
              <td className={cell}>
                <StatusPill tone="info" size="row">{t("Invited")}</StatusPill>
              </td>
              <td className={cell + " text-right"}>
                {canManage ? (
                  <button type="button" disabled={pending} onClick={() => run(() => cancel(i.id))} aria-label={t("Cancel the invitation")} title={t("Cancel the invitation")} className={btnRow}>{t("Cancel")}</button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t border-app-rule px-5 py-4">
        {!canManage ? (
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("Only the owner of the account invites and removes people.")}</p>
        ) : full ? (
          // The way to more seats is the black «Upgrade» in this card's header.
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("All seats of your plan are taken.")}</p>
        ) : (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              start(async () => {
                const answer = await invite(email);
                if (answer.ok) {
                  setEmail("");
                  toast(t("The invitation is sent."));
                  router.refresh();
                } else setError(t(PROBLEM[answer.problem]));
              });
            }}
          >
            <div className="min-w-[220px] flex-1 sm:max-w-[360px]">
              <label htmlFor="invite-email" className="mb-1.5 block text-[12px] text-app-ink-muted">{t("Invite by email")}</label>
              <input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("Email of the person")} autoComplete="off" className={input + " max-sm:text-[16px]"} />
            </div>
            <button type="submit" disabled={pending || !email.trim()} className={btnCard.replace("h-[34px]", "h-10")}>{t("Invite")}</button>
            {error ? (
              <p role="alert" className="flex w-full flex-wrap items-center gap-3 text-pretty text-[13px] text-app-danger-ink">
                {error}
                {error === t(PROBLEM["no-seats"]) ? <a href={upgradeHref} className={btnRow + " text-app-foreground"}>{t("Upgrade")}</a> : null}
              </p>
            ) : null}
          </form>
        )}
      </div>

      <ConfirmDialog
        open={!!leaving}
        title={t("Remove {name} from the account?", { name: leaving?.name || leaving?.email || "" })}
        description={t("They lose access to this account at once. Everything they made stays here.")}
        confirmLabel={t("Remove")}
        cancelLabel={t("Cancel")}
        onClose={() => setLeaving(null)}
        onConfirm={() => {
          const id = leaving?.id;
          if (id) run(() => remove(id));
        }}
      />
    </section>
  );
}
