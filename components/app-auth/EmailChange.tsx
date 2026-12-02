"use client";

import { useActionState, useState } from "react";

import { btnCard, btnGhost, input, label } from "@/apiway-kit/design-system";
import { changeEmail, type EmailChangeState } from "@/lib/app-auth/actions";
import { t } from "@/lib/app-auth/t";

/** Account → the email with "Change": the new address, then the code sent to it. */
export function EmailChange({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [state, act, pending] = useActionState(changeEmail, { step: "email", email: "" } as EmailChangeState);
  const shown = state.step === "done" ? state.email : email;

  if (!open || state.step === "done") {
    return (
      <div>
        <span className={label}>{t("Email")}</span>
        <p className="flex flex-wrap items-center gap-3 text-[13px]">
          {shown}
          <button type="button" onClick={() => setOpen(true)} className="text-app-ink-muted underline-offset-2 hover:underline">
            {t("Change email")}
          </button>
        </p>
        {open && state.step === "done" ? <p className="mt-1 text-[12px] text-app-ink-soft">{t("The email is changed.")}</p> : null}
      </div>
    );
  }
  return (
    <form action={act} className="grid gap-2">
      {state.step === "code" ? (
        <>
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("We sent a 6-digit code to {email}. It works for 10 minutes.", { email: state.email })}</p>
          <label className={label} htmlFor="email-code">{t("Code from the email")}</label>
          <input id="email-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className={input + " tracking-[0.3em]"} />
        </>
      ) : (
        <>
          <label className={label} htmlFor="new-email">{t("New email")}</label>
          <input id="new-email" name="email" type="email" autoComplete="email" required autoFocus defaultValue={state.email} className={input} />
        </>
      )}
      {state.error ? <p role="alert" className="text-pretty text-[13px] text-app-danger-soft">{state.error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={btnCard}>{t("Continue")}</button>
        <button type="submit" name="op" value="restart" formNoValidate onClick={() => setOpen(false)} className={btnGhost}>{t("Cancel")}</button>
      </div>
    </form>
  );
}
