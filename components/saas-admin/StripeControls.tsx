"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btn, btnCard, btnGhost, btnRow, card, ConfirmDialog, input, Notice, panelTitle, StatusPill, Switch, useToast } from "@/apiway-kit/design-system";
import { connect, disconnect, repair, setRealPayments } from "@/app/admin/plans/actions";
import type { StepReport, StripeReport } from "@/lib/app-billing/setup";
import { t } from "@/lib/app-billing/t";

export type StripeState = {
  configured: boolean;
  test: boolean;
  allowLive: boolean;
  /** The key was set when the app was built — it cannot be replaced here. */
  managed: boolean;
  keyTail: string;
  account: string | null;
  report: StripeReport | null;
  /** A payment went through in this mode — the last step of the instruction is done. */
  paidOnce: boolean;
  /** The app runs on a computer: Stripe cannot send it notifications yet. */
  local: boolean;
  checkHref: string;
};

const KEY_ERROR: Record<string, string> = {
  empty: "Paste the key first.",
  publishable: "This is the publishable key (pk_…). Copy the one named «Secret key» — it starts with sk_.",
  shape: "This does not look like a Stripe secret key. It starts with sk_test_ or sk_live_ — copy it whole.",
  rejected: "Stripe did not accept this key. Copy it again from «Developers → API keys» — whole, without spaces.",
  network: "Could not reach Stripe — check the internet and try again.",
  managed: "The key of this app is set by its builder and cannot be replaced here.",
};

function Done({ on, n }: { on: boolean; n: number }) {
  return on ? (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-app-ok text-app-bg" aria-hidden="true">
      <svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10l4 4 8-8" />
      </svg>
    </span>
  ) : (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-app-plane text-[11px] font-medium text-app-ink-muted" aria-hidden="true">{n}</span>
  );
}

const out = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * Payments: one key from Stripe and everything is set up by the app itself — the plans' products and prices, the
 * payment notifications (webhook), the customers' payment page (portal). The steps are right here, with links.
 * States: not connected → test (no money is charged) → real payments, turned on as a separate, confirmed step.
 */
export function StripeConnect({ state }: { state: StripeState }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [confirmLive, setConfirmLive] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [live, setLive] = useState(state.allowLive);
  const dash = `https://dashboard.stripe.com/${state.test ? "test/" : ""}`;
  const showField = !state.configured || replacing;

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await connect(key);
      if (!r.ok) return setError(r.error === "rejected" && r.detail ? t("Stripe refused this key: {detail}", { detail: r.detail }) : t(KEY_ERROR[r.error] ?? KEY_ERROR.network));
      setKey("");
      setReplacing(false);
      const fine = [r.report.products, r.report.prices, r.report.portal].every((s) => s.ok) && (r.report.webhook.ok || r.report.webhook.why === "local");
      toast(fine ? t("Stripe is connected.") : t("Stripe is connected, but something needs attention — see the list."), fine ? "success" : "error");
      router.refresh();
    });

  const steps: { done: boolean; text: string; link?: { href: string; label: string; internal?: boolean } }[] = [
    { done: state.configured, text: t("Open Stripe and sign in (or create a free account)."), link: { href: "https://dashboard.stripe.com/", label: t("Open Stripe") } },
    { done: state.configured, text: t("Turn on «Test mode» at the top of the Stripe page — start with test payments.") },
    { done: state.configured, text: t("Open «Developers → API keys», press «Reveal» next to «Secret key» and copy it. It starts with sk_test_."), link: { href: "https://dashboard.stripe.com/test/apikeys", label: t("Open the keys page") } },
    { done: state.configured, text: t("Paste the key below and press «Connect». The plans, the payment notifications and the customers' payment page are set up by themselves.") },
    { done: state.paidOnce, text: t("Check a payment: choose a plan as a customer and pay with the test card 4242 4242 4242 4242 (any future date, any CVC)."), link: state.configured ? { href: state.checkHref, label: t("Check a payment"), internal: true } : undefined },
  ];

  const rows: { label: string; step: StepReport | undefined; href: string; count?: boolean }[] = [
    { label: t("Products"), step: state.report?.products, href: `${dash}products`, count: true },
    { label: t("Prices"), step: state.report?.prices, href: `${dash}products`, count: true },
    { label: t("Payment notifications"), step: state.report?.webhook, href: `${dash}webhooks` },
    { label: t("Customers' payment page"), step: state.report?.portal, href: `${dash}settings/billing/portal` },
  ];

  return (
    <section className={card + " grid gap-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={panelTitle}>{t("Payments")}</h2>
          {!state.configured ? <StatusPill tone="warn" size="row">{t("Not connected")}</StatusPill> : state.test ? <StatusPill tone="info" size="row">{t("Test: no money is charged")}</StatusPill> : <StatusPill tone={live ? "ok" : "neutral"} size="row">{live ? t("Real payments") : t("Real payments are off")}</StatusPill>}
        </div>
        {state.configured ? (
          <button
            type="button"
            className={btnCard}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await repair();
                const rep = r.report;
                const fine = !!rep && [rep.products, rep.prices, rep.portal].every((s) => s.ok) && (rep.webhook.ok || rep.webhook.why === "local");
                toast(fine ? t("Everything is in place in Stripe.") : t("Something needs attention — see the list."), fine ? "success" : "error");
                router.refresh();
              })
            }
          >
            {pending ? t("Checking…") : t("Check and repair")}
          </button>
        ) : null}
      </div>

      {!state.configured ? (
        <p className="max-w-[720px] text-pretty text-[13px] text-app-ink-muted">{t("Customers pay you through Stripe: the money goes straight to your Stripe account. Connect it once — the plans below appear there by themselves.")}</p>
      ) : (
        <p className="text-[13px] text-app-ink-muted">
          {state.account ? t("Connected: {account}", { account: state.account }) + " · " : ""}
          {t("Key ends with {tail}", { tail: state.keyTail })}
        </p>
      )}

      {!state.paidOnce || !state.configured ? (
        <div>
          <h3 className="mb-2 text-[13px] font-medium text-app-foreground">{t("How to connect")}</h3>
          <ol className="grid gap-2.5">
            {steps.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px]">
                <Done on={s.done} n={i + 1} />
                <span className="min-w-0">
                  <span className={"text-pretty " + (s.done ? "text-app-ink-muted" : "text-app-foreground")}>{s.text}</span>
                  {s.link && (!s.done || s.link.internal) ? (
                    <a href={s.link.href} {...out} className="ml-1.5 whitespace-nowrap underline underline-offset-2">
                      {s.link.label}
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {showField && !state.managed ? (
        <form
          className="grid max-w-[720px] gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="stripe-key" className="text-[13px] font-medium text-app-foreground">{t("Stripe secret key")}</label>
          <div className="flex flex-wrap gap-2">
            <input
              id="stripe-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setError(null);
              }}
              placeholder="sk_test_…"
              aria-invalid={!!error}
              className={input + " min-w-[220px] flex-1 max-sm:text-[16px]" + (error ? " border-app-danger-soft" : "")}
            />
            <button type="submit" className={btn} disabled={pending}>
              {pending ? t("Connecting…") : t("Connect")}
            </button>
            {replacing ? (
              <button type="button" className={btnGhost} onClick={() => setReplacing(false)}>
                {t("Cancel")}
              </button>
            ) : null}
          </div>
          {error ? <p role="alert" className="text-pretty text-[13px] text-app-danger-ink">{error}</p> : null}
        </form>
      ) : null}

      {state.configured ? (
        <ul className="grid gap-px overflow-hidden rounded-app-xl border border-app-edge">
          {rows.map((r) => (
            <li key={r.label} className="flex flex-col items-start gap-x-4 gap-y-2 border-t border-app-edge px-3.5 py-2.5 first:border-t-0 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex min-w-0 flex-1 items-start gap-2.5 text-[13px]">
                {r.step?.ok ? (
                  <Done on n={0} />
                ) : (
                  <span className={"mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-app-bg " + (r.step?.why === "local" || !r.step ? "bg-app-warn" : "bg-app-danger-soft")} aria-hidden="true">!</span>
                )}
                <span className="min-w-0">
                  <span className="font-medium text-app-foreground">{r.label}</span>
                  <span className={"block text-pretty [overflow-wrap:anywhere] " + (r.step?.ok ? "text-app-ink-muted" : r.step?.why === "error" ? "text-app-danger-ink" : "text-app-ink-muted")}>
                    {!r.step
                      ? t("Not checked yet — press «Check and repair».")
                      : r.step.ok
                        ? r.count && r.step.count !== undefined
                          ? t("{n} in Stripe", { n: r.step.count })
                          : t("Ready")
                        : r.step.why === "local"
                          ? t("Stripe cannot reach an app on your computer. They are set up by themselves once the app is published — then press «Check and repair».")
                          : t("Stripe answered: {detail}", { detail: r.step.detail ?? "" })}
                  </span>
                </span>
              </span>
              <a href={r.href} {...out} className={btnRow + " max-sm:ml-[26px]"}>
                {t("Open in Stripe")}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {state.configured && state.test ? (
        <Notice tone="info" title={t("Take real payments")}>
          {t("To take real money: in Stripe turn «Test mode» off, copy the live secret key (sk_live_…), press «Replace the key» here and paste it. Then turn on «Take real payments».")}
        </Notice>
      ) : null}
      {state.configured && !state.test ? (
        <div className="flex flex-wrap items-center gap-3">
          <Switch
            on={live}
            tone="ok"
            ariaLabel={t("Take real payments")}
            onToggle={(nextOn) => {
              if (nextOn) return setConfirmLive(true);
              setLive(false);
              void setRealPayments(false).then(() => router.refresh());
            }}
          />
          <span className="text-[13px] font-medium">{t("Take real payments")}</span>
          <span className="text-pretty text-[12px] text-app-ink-muted">{live ? t("On: customers' cards are charged for real.") : t("Off: nobody is charged yet, even with the live key.")}</span>
        </div>
      ) : null}

      {state.configured && !state.managed && !replacing ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnRow} onClick={() => setReplacing(true)}>
            {t("Replace the key")}
          </button>
          <button type="button" className={btnRow} onClick={() => setConfirmOff(true)}>
            {t("Disconnect")}
          </button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmLive}
        danger={false}
        title={t("Take real payments?")}
        description={t("From now on customers' cards are charged for real and the money goes to your Stripe account.")}
        confirmLabel={t("Yes, take payments")}
        cancelLabel={t("Cancel")}
        onClose={() => setConfirmLive(false)}
        onConfirm={() => {
          setLive(true);
          void setRealPayments(true).then(() => router.refresh());
        }}
      />
      <ConfirmDialog
        open={confirmOff}
        title={t("Disconnect Stripe?")}
        description={t("New customers will not be able to pay until you connect it again. Nothing is deleted in Stripe: your customers and their subscriptions stay there.")}
        confirmLabel={t("Disconnect")}
        cancelLabel={t("Cancel")}
        onClose={() => setConfirmOff(false)}
        onConfirm={() => start(async () => {
          await disconnect();
          router.refresh();
        })}
      />
    </section>
  );
}
