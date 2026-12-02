/** Sign-in emails go through Apiway (`apiway.email.send`, the owner's sending domain) — no mail keys in the app. */
import { apiway } from "@/apiway-kit/sdk";
import { APP_NAME } from "@/lib/app";
import { appUrl, publishedUrl } from "@/lib/app-url";

import type { CodePurpose } from "./rules";
import { t } from "./t";

const SUBJECT: Record<CodePurpose, string> = {
  login: "Your sign-in code: {code}",
  signup: "Confirm your email: {code}",
  reset: "Password reset code: {code}",
  email: "Confirm your new email: {code}",
};

export async function sendCodeEmail(to: string, code: string, purpose: CodePurpose): Promise<boolean> {
  const subject = t(SUBJECT[purpose], { code });
  const text = t("Enter this code on {app}. It works for 10 minutes. If you did not ask for it, ignore this email.", { app: APP_NAME });
  // `npm run dev` on a laptop has no Apiway: the code goes to the terminal instead.
  if (!process.env.APIWAY_ENV && !(await apiway.available())) {
    console.log(`[app-auth] ${to}: ${subject}`);
    return true;
  }
  const html =
    `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#000">` +
    `<p style="font-size:14px;margin:0 0 16px">${escapeHtml(APP_NAME)}</p>` +
    `<p style="font-size:32px;letter-spacing:6px;font-weight:600;margin:0 0 16px">${code}</p>` +
    `<p style="font-size:13px;color:#494947;margin:0">${escapeHtml(text)}</p></div>`;
  try {
    await apiway.email.send({ to, subject, text: `${code}\n\n${text}`, html, fromName: APP_NAME });
    return true;
  } catch (e) {
    await apiway.reportError(e, { path: "/login" });
    return false;
  }
}

/** «{who} invites you to {app}» with a button to the sign-in page — the invited person signs in the usual way and is in. */
export async function sendInviteEmail(to: string, who: string): Promise<boolean> {
  const link = `${publishedUrl() || appUrl()}/login`;
  const subject = t("{who} invites you to {app}", { who, app: APP_NAME });
  const text = t("Sign in with this email address ({email}) and you will be in their team at once — no extra steps.", { email: to });
  if (!process.env.APIWAY_ENV && !(await apiway.available())) {
    console.log(`[app-auth] ${to}: ${subject} — ${link}`);
    return true;
  }
  const html =
    `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#000">` +
    `<p style="font-size:14px;margin:0 0 16px">${escapeHtml(APP_NAME)}</p>` +
    `<p style="font-size:18px;font-weight:600;margin:0 0 12px">${escapeHtml(subject)}</p>` +
    `<p style="font-size:13px;color:#494947;margin:0 0 20px">${escapeHtml(text)}</p>` +
    `<a href="${escapeHtml(link)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;border-radius:150px;padding:11px 20px;font-size:14px">${escapeHtml(t("Sign in"))}</a></div>`;
  try {
    await apiway.email.send({ to, subject, text: `${text}\n\n${link}`, html, fromName: APP_NAME });
    return true;
  } catch (e) {
    await apiway.reportError(e, { path: "/app/account" });
    return false;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
