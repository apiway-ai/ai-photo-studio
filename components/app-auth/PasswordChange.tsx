"use client";

import { useActionState, useState } from "react";

import { btnCard, input, label } from "@/apiway-kit/design-system";
import { changePassword, type PasswordChangeState } from "@/lib/app-auth/actions";
import { PASSWORD_CHECKS } from "@/lib/app-auth/password-checks";
import { t } from "@/lib/app-auth/t";

function Tick({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={"flex items-center gap-2 text-[12px] leading-5 " + (ok ? "text-app-foreground" : "text-app-ink-soft")}>
      <span aria-hidden="true" className={"flex h-4 w-4 shrink-0 items-center justify-center rounded-full " + (ok ? "bg-app-ok" : "border border-app-rule")}>
        {ok ? (
          <svg width="9" height="9" viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10l4 4 8-8" />
          </svg>
        ) : null}
      </span>
      <span className="whitespace-nowrap">{children}</span>
    </li>
  );
}

/** A password field with the eye that shows what was typed. */
function PasswordField({ id, name, text, value, onChange, autoComplete }: { id: string; name: string; text: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label className={label} htmlFor={id}>{text}</label>
      <div className="relative">
        <input id={id} name={name} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={200} required className={input + " pr-11 max-sm:text-[16px]"} />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? t("Hide the password") : t("Show the password")}
          aria-pressed={shown}
          className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full text-app-ink-muted hover:bg-app-plane hover:text-app-foreground"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {shown ? null : <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

/**
 * Account → «Change password»: the current one, the new one with a live checklist, the repeat.
 * Someone who has only ever signed in by a code has no password yet — then it is «Set a password», without
 * the current field. «Forgot the password» sends a code to the account's email instead of asking for the old one.
 */
export function PasswordChange({ hasPassword, email }: { hasPassword: boolean; email: string }) {
  const [state, act, pending] = useActionState(changePassword, { step: "form" } as PasswordChangeState);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const byCode = state.step === "code";
  const asksCurrent = hasPassword && !byCode;
  const strong = PASSWORD_CHECKS.every((c) => c.test(next));
  const same = next.length > 0 && next === repeat;

  if (state.step === "done") {
    return <p className="flex items-center gap-2 text-pretty text-[13px] text-app-foreground">{t("The password is saved. You are signed out on other devices.")}</p>;
  }
  return (
    <form action={act} className="grid gap-3">
      {!hasPassword ? <p className="text-pretty text-[13px] text-app-ink-muted">{t("You sign in with a code from the email. Add a password to sign in without waiting for the email.")}</p> : null}
      {byCode ? <p className="text-pretty text-[13px] text-app-ink-muted">{t("We sent a 6-digit code to {email}. It works for 10 minutes.", { email })}</p> : null}
      <div className="grid gap-3 lg:grid-cols-3">
        {asksCurrent ? <PasswordField id="pw-current" name="current" text={t("Current password")} value={current} onChange={setCurrent} autoComplete="current-password" /> : null}
        {byCode ? (
          <div>
            <label className={label} htmlFor="pw-code">{t("Code from the email")}</label>
            <input id="pw-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus className={input + " tracking-[0.3em] max-sm:text-[16px]"} />
          </div>
        ) : null}
        <PasswordField id="pw-new" name="password" text={t("New password")} value={next} onChange={setNext} autoComplete="new-password" />
        <PasswordField id="pw-repeat" name="repeat" text={t("Repeat the new password")} value={repeat} onChange={setRepeat} autoComplete="new-password" />
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {PASSWORD_CHECKS.map((c) => (
          <Tick key={c.key} ok={c.test(next)}>{t(c.label)}</Tick>
        ))}
        <Tick ok={same}>{t("The two passwords match")}</Tick>
      </ul>
      {state.error ? <p role="alert" className="text-pretty text-[13px] text-app-danger-ink">{state.error}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" disabled={pending || !strong || !same || (asksCurrent && !current)} className={btnCard}>
          {hasPassword ? t("Save the password") : t("Set a password")}
        </button>
        {asksCurrent ? (
          <button type="submit" name="op" value="forgot" formNoValidate disabled={pending} className="text-[13px] text-app-ink-muted underline-offset-2 hover:underline">
            {t("Forgot the password? We will email you a code")}
          </button>
        ) : null}
        {byCode ? (
          <button type="submit" name="op" value="back" formNoValidate disabled={pending} className="text-[13px] text-app-ink-muted underline-offset-2 hover:underline">
            {t("I remember the password")}
          </button>
        ) : null}
      </div>
    </form>
  );
}
