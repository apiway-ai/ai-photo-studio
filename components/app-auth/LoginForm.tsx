"use client";

import { useActionState, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { btn, btnGhost, input, label, StatusPill, tabItem, tabOff, tabOn, tabTrack } from "@/apiway-kit/design-system";
import {
  confirmCode,
  passwordSignIn,
  requestLoginCode,
  requestPasswordReset,
  requestSignUp,
  resetPassword,
  type AuthFormState,
} from "@/lib/app-auth/actions";
import { t } from "@/lib/app-auth/t";

type Method = "code" | "password" | "google";
const LAST_KEY = "app_last_login";

const OPS = { requestLoginCode, requestSignUp, confirmCode, passwordSignIn, requestPasswordReset, resetPassword } as const;

async function run(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const op = String(form.get("op")) as keyof typeof OPS;
  if (String(form.get("op")) === "restart") return { step: "email", email: prev.email, purpose: "login" };
  return OPS[op] ? OPS[op](prev, form) : prev;
}

function remember(method: Method) {
  try {
    localStorage.setItem(LAST_KEY, method);
  } catch {
    // Private mode: no badge next time, nothing else.
  }
}

export type LoginTab = "signin" | "signup" | "reset";

/**
 * The sign-in card, as on Apiway's own login: two tabs — «Sign in» and «Sign up» — then «Forgot password?».
 *   Sign up  — name, email, password, and the consent to the Terms and the Privacy policy (required); the emailed
 *              code confirms the address and makes the account. Without passwords — email + consent → a code.
 *   Sign in  — email + password, «Forgot password?», and «Sign in with a code instead» when codes are on.
 *   Reset    — email → a code → a new password.
 * Google is on top of both tabs when it is set up. The tab is in the address (`?mode=signup|signin|reset`).
 */
export function LoginForm({
  next,
  otp,
  password,
  google,
  inApp,
  startWith,
  tab: firstTab = "signin",
  legal = { terms: "/terms", privacy: "/privacy" },
}: {
  next: string;
  otp: boolean;
  password: boolean;
  google: boolean;
  inApp: boolean;
  startWith?: "password";
  tab?: LoginTab;
  legal?: { terms: string; privacy: string };
}) {
  const [state, act, pending] = useActionState(run, { step: "email", email: "", purpose: "login" } as AuthFormState);
  const [tab, setTab] = useState<LoginTab>(firstTab);
  // Sign in: by password when passwords are on (as on Apiway), by a code otherwise or when the person picks it.
  const [byCode, setByCode] = useState(!password);
  const [agree, setAgree] = useState(false);
  const [last, setLast] = useState<Method | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    try {
      setLast(localStorage.getItem(LAST_KEY) as Method | null);
    } catch {
      setLast(null);
    }
  }, []);

  const router = useRouter();
  const path = usePathname();
  const query = useSearchParams();
  // The tab goes into the address through the router, so the page around the form (its heading) follows it too.
  const go = (to: LoginTab) => {
    setTab(to);
    setAgree(false);
    const q = new URLSearchParams(query.toString());
    q.set("mode", to);
    router.replace(`${path}?${q}`, { scroll: false });
  };

  const badge = (m: Method) => (last === m && tab === "signin" ? <StatusPill tone="info" size="compact">{t("Last used")}</StatusPill> : null);
  const hidden = (
    <>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={state.email} />
      <input type="hidden" name="purpose" value={state.purpose} />
    </>
  );
  const messages = (
    <>
      {state.info ? <p className="text-pretty text-[13px] text-app-ink-muted">{state.info}</p> : null}
      {state.error ? <p role="alert" className="text-pretty text-[13px] text-app-danger-soft">{state.error}</p> : null}
    </>
  );
  const emailField = (
    <div>
      <label className={label} htmlFor="email">{t("Email")}</label>
      <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={input} />
    </div>
  );
  const back = (
    <button type="submit" name="op" value="restart" formNoValidate className={btnGhost + " w-full"}>
      {t("Another email")}
    </button>
  );
  const link = (text: string, onClick: () => void) => (
    <button type="button" className="underline-offset-2 hover:underline" onClick={onClick}>
      {text}
    </button>
  );

  // The code step (sign in by code, or confirming a sign-up).
  if (state.step === "code") {
    return (
      <form action={act} className="mt-5 grid gap-3">
        {hidden}
        <p className="text-pretty text-[13px] text-app-ink-muted">{t("We sent a 6-digit code to {email}. It works for 10 minutes.", { email: state.email })}</p>
        <div>
          <label className={label} htmlFor="code">{t("Code from the email")}</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className={input + " tracking-[0.3em]"} />
        </div>
        <label className="flex items-start gap-2 text-[13px] text-app-ink-muted">
          <input type="checkbox" name="news" className="mt-0.5 h-4 w-4 accent-app-primary" />
          <span className="text-pretty">{t("Send me news and offers by email")}</span>
        </label>
        {messages}
        <button type="submit" name="op" value="confirmCode" disabled={pending} className={btn + " w-full"}>{t("Continue")}</button>
        {back}
      </form>
    );
  }

  if (state.step === "reset-code") {
    return (
      <form action={act} className="mt-5 grid gap-3">
        {hidden}
        <h2 className="text-[16px] font-medium">{t("Reset the password")}</h2>
        {messages}
        <div>
          <label className={label} htmlFor="code">{t("Code from the email")}</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required className={input + " tracking-[0.3em]"} />
        </div>
        <div>
          <label className={label} htmlFor="password">{t("New password")}</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={input} />
        </div>
        <button type="submit" name="op" value="resetPassword" disabled={pending} className={btn + " w-full"}>{t("Save and sign in")}</button>
        {back}
      </form>
    );
  }

  // «Forgot password?»: the email → a code to it.
  if (tab === "reset") {
    return (
      <form action={act} className="mt-5 grid gap-3">
        <input type="hidden" name="next" value={next} />
        <p className="text-pretty text-[13px] text-app-ink-muted">{t("Enter your email — we will send a code to choose a new password.")}</p>
        {emailField}
        {messages}
        <button type="submit" name="op" value="requestPasswordReset" disabled={pending} className={btn + " w-full"}>{t("Get a code")}</button>
        <div className="text-[12px] text-app-ink-muted">{link(t("Back to sign in"), () => go("signin"))}</div>
      </form>
    );
  }

  const signup = tab === "signup";
  const consent = (
    <label className="flex items-start gap-2 text-[13px] text-app-ink-muted">
      <input type="checkbox" name="terms" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-app-primary" />
      <span className="text-pretty">
        {t("I agree to the")}{" "}
        <a href={legal.privacy} target="_blank" rel="noreferrer" className="underline underline-offset-2">{t("Privacy policy")}</a>{" "}
        {t("and the")}{" "}
        <a href={legal.terms} target="_blank" rel="noreferrer" className="underline underline-offset-2">{t("Terms of use")}</a>
      </span>
    </label>
  );

  return (
    <div className="mt-5 grid gap-4">
      <div className={tabTrack} role="tablist" aria-label={t("Sign in or sign up")}>
        {(["signin", "signup"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={tab === m} onClick={() => go(m)} className={tabItem + (tab === m ? tabOn : tabOff)}>
            {m === "signin" ? t("Sign in") : t("Sign up")}
          </button>
        ))}
      </div>

      {google ? (
        <div className="grid gap-2">
          {inApp ? (
            <div className="rounded-app-xl bg-app-plane px-3 py-2.5 text-[12px] text-app-foreground">
              <p className="text-pretty">{t("Google sign-in does not work inside this app's browser. Open this page in Safari or Chrome.")}</p>
              <button
                type="button"
                className="mt-1.5 underline underline-offset-2"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true));
                }}
              >
                {copied ? t("Copied") : t("Copy the link")}
              </button>
            </div>
          ) : null}
          <a
            href={`/login/google?next=${encodeURIComponent(next)}`}
            onClick={(e) => {
              // Signing up with Google is signing up too: the consent comes first.
              if (signup && !agree) {
                e.preventDefault();
                return;
              }
              remember("google");
            }}
            className={btnGhost + " w-full gap-2" + (inApp || (signup && !agree) ? " pointer-events-none opacity-50" : "")}
            aria-disabled={inApp || (signup && !agree)}
          >
            <GoogleGlyph />
            {signup ? t("Sign up with Google") : t("Continue with Google")}
            {badge("google")}
          </a>
          {otp || password ? <p className="text-center text-[12px] text-app-ink-soft">{t("or")}</p> : null}
        </div>
      ) : null}

      {signup ? (
        password ? (
          <form action={act} onSubmit={() => remember("password")} className="grid gap-3">
            <input type="hidden" name="next" value={next} />
            <div>
              <label className={label} htmlFor="name">{t("Your name")}</label>
              <input id="name" name="name" autoComplete="name" className={input} />
            </div>
            {emailField}
            <div>
              <label className={label} htmlFor="password">{t("Password")}</label>
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={input} />
              <p className="mt-1 text-[12px] text-app-ink-soft">{t("At least 8 characters.")}</p>
            </div>
            {consent}
            {messages}
            <button type="submit" name="op" value="requestSignUp" disabled={pending || !agree} className={btn + " w-full"}>{t("Create an account")}</button>
          </form>
        ) : (
          <form action={act} onSubmit={() => remember("code")} className="grid gap-3">
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="signup" value="1" />
            {emailField}
            {consent}
            {messages}
            <button type="submit" name="op" value="requestLoginCode" disabled={pending || !agree} className={btn + " w-full"}>{t("Create an account")}</button>
          </form>
        )
      ) : byCode || !password ? (
        <form action={act} onSubmit={() => remember("code")} className="grid gap-3">
          <input type="hidden" name="next" value={next} />
          {emailField}
          {messages}
          <button type="submit" name="op" value="requestLoginCode" disabled={pending} className={btn + " w-full gap-2"}>
            {t("Get a code")}
            {badge("code")}
          </button>
          {password ? <div className="text-[12px] text-app-ink-muted">{link(t("Sign in with a password"), () => setByCode(false))}</div> : null}
        </form>
      ) : (
        <form action={act} onSubmit={() => remember("password")} className="grid gap-3">
          <input type="hidden" name="next" value={next} />
          {emailField}
          <div>
            <label className={label} htmlFor="password">{t("Password")}</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
          </div>
          {messages}
          <button type="submit" name="op" value="passwordSignIn" disabled={pending} className={btn + " w-full gap-2"}>
            {t("Sign in")}
            {badge("password")}
          </button>
          <div className="flex flex-wrap justify-between gap-2 text-[12px] text-app-ink-muted">
            {link(t("Forgot password?"), () => go("reset"))}
            {otp ? link(t("Sign in with a code instead"), () => setByCode(true)) : null}
          </div>
        </form>
      )}
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
