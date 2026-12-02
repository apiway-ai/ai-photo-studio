import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { APP_THEME, ThemeFonts } from "@/apiway-kit/design-system";
import { LoginForm, type LoginTab } from "@/components/app-auth/LoginForm";
import { APP_NAME } from "@/lib/app";
import { googleConfigured } from "@/lib/app-auth/google";
import { isInAppBrowser, safeNext } from "@/lib/app-auth/rules";
import { sessionUser } from "@/lib/app-auth/session";
import { authSettings } from "@/lib/app-auth/store";
import { t } from "@/lib/app-auth/t";

export const metadata: Metadata = { title: `${t("Sign in")} — ${APP_NAME}`, robots: { index: false } };

const ERRORS: Record<string, string> = {
  google: "Google sign-in failed — try again or use a code.",
  blocked: "This account is blocked. Write to support.",
};

/** Sign in or sign up — one screen: a code to the email by default, a password and Google when they are on. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; mode?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  // The cookie only: in the preview the owner is in the cabinet without it, and must still be able to see this page.
  if (await sessionUser()) redirect(next);
  const settings = await authSettings();
  const google = settings.google && (await googleConfigured());
  const inApp = isInAppBrowser((await headers()).get("user-agent"));
  const nothing = !settings.otp && !settings.password && !google;
  // The tab is in the address: «Start free» opens Sign up, a closed page sends to Sign in, «Forgot password?» — reset.
  const tab: LoginTab = sp.mode === "signup" || sp.mode === "reset" ? sp.mode : "signin";
  return (
    // Outside the cabinet's frame, yet part of the inside: it wears the app's theme (none = the Apiway look).
    <main data-app-theme={APP_THEME} className="flex min-h-screen items-center justify-center bg-app-plane px-4 py-10 text-app-foreground">
      <ThemeFonts />
      <div className="app-card w-full max-w-[400px] rounded-app-card bg-white px-6 py-7 shadow-app-card-soft">
        <a href="/" className="text-[14px] text-app-ink-muted hover:text-app-foreground">
          {APP_NAME}
        </a>
        <h1 className="app-title mt-3 text-xl font-semibold text-app-foreground">{tab === "signup" ? t("Create your account") : tab === "reset" ? t("Reset the password") : t("Welcome back")}</h1>
        {sp.error && ERRORS[sp.error] ? <p className="mt-3 text-pretty text-[13px] text-app-danger-soft">{t(ERRORS[sp.error])}</p> : null}
        {nothing ? (
          <p className="mt-4 text-[13px] text-app-ink-muted">{t("Sign-in is not set up yet.")}</p>
        ) : (
          <LoginForm next={next} otp={settings.otp} password={settings.password} google={google} inApp={inApp} startWith={sp.mode === "password" ? "password" : undefined} tab={tab} />
        )}
      </div>
    </main>
  );
}
