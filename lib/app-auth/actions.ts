"use server";

/**
 * The sign-in forms' server actions. They are OPEN endpoints (anyone may call them — that is signing
 * in), so each one is rate-limited and never tells whether an email has an account where that matters.
 */
import { redirect } from "next/navigation";

import { allowAttempt } from "./limit";
import { sendCodeEmail } from "./email";
import { passwordStrong } from "./password-checks";
import { hashPassword, isEmail, newToken, normalizeEmail, passwordProblem, safeNext, verifyPassword, type CodePurpose } from "./rules";
import { currentUser, endSession, startSession } from "./session";
import { announceSignUp } from "./signup";
import { authSettings, consumeCode, issueCode, setEmail, setName, setPassword, setPhoto, upsertVerifiedUser, userRowByEmail } from "./store";
import { t } from "./t";

export type AuthFormState = {
  step: "email" | "code" | "reset-code";
  email: string;
  purpose: CodePurpose;
  error?: string;
  info?: string;
};

let dummyHash: Promise<string> | undefined;

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

function codeError(result: string, triesLeft: number): string {
  if (result === "wrong") return triesLeft > 0 ? t("Wrong code. Tries left: {n}.", { n: triesLeft }) : t("Too many wrong tries — get a new code.");
  if (result === "used") return t("This code was already used — get a new one.");
  if (result === "locked") return t("Too many wrong tries — get a new code.");
  return t("The code has expired — get a new one.");
}

async function send(email: string, purpose: CodePurpose, payload: Record<string, unknown> | null, state: AuthFormState): Promise<AuthFormState> {
  const issued = await issueCode(email, purpose, payload);
  if (!issued.ok) return { ...state, error: t("Too many codes to this email — wait 15 minutes.") };
  if (!(await sendCodeEmail(email, issued.code, purpose))) return { ...state, error: t("Could not send the email — try again in a minute.") };
  return { ...state, step: purpose === "reset" ? "reset-code" : "code", email, purpose, error: undefined };
}

/** Email → a 6-digit code. Signing in and signing up are the same step: the code confirms the email. */
export async function requestLoginCode(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const state: AuthFormState = { step: "email", email, purpose: "login" };
  if (!(await authSettings()).otp) return { ...state, error: t("This way of signing in is off.") };
  if (!isEmail(email)) return { ...state, error: t("Enter a real email address.") };
  // From the «Sign up» tab the code also makes the account: the consent is required and travels with the code.
  const signup = field(form, "signup") === "1";
  if (signup && field(form, "terms") !== "on") return { ...state, error: t("Agree to the Terms and the Privacy policy to create an account.") };
  if (!(await allowAttempt("code"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  return send(email, "login", signup ? { terms: true } : null, state);
}

/** Password sign-up: the account is created only after the emailed code confirms the address. */
export async function requestSignUp(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const password = field(form, "password");
  const state: AuthFormState = { step: "email", email, purpose: "signup" };
  if (!(await authSettings()).password) return { ...state, error: t("This way of signing in is off.") };
  if (!isEmail(email)) return { ...state, error: t("Enter a real email address.") };
  const problem = passwordProblem(password);
  if (problem) return { ...state, error: problem === "short" ? t("At least 8 characters.") : t("That password is too long.") };
  if (field(form, "terms") !== "on") return { ...state, error: t("Agree to the Terms and the Privacy policy to create an account.") };
  if (!(await allowAttempt("code"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  if ((await userRowByEmail(email))?.password_hash) return { ...state, error: t("An account with this email exists — sign in instead.") };
  return send(email, "signup", { passwordHash: await hashPassword(password), name: field(form, "name").trim().slice(0, 120), terms: true }, state);
}

/** The code from the email → signed in (the account is made on the first confirmed code). */
export async function confirmCode(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const purpose: CodePurpose = field(form, "purpose") === "signup" ? "signup" : "login";
  const state: AuthFormState = { step: "code", email, purpose };
  if (!(await allowAttempt("verify"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  const { result, triesLeft, payload } = await consumeCode(email, purpose, field(form, "code"));
  if (result !== "ok") return { ...state, error: codeError(result, triesLeft) };
  const user = await upsertVerifiedUser(email, {
    name: typeof payload?.name === "string" ? payload.name : undefined,
    passwordHash: typeof payload?.passwordHash === "string" ? payload.passwordHash : undefined,
    termsAccepted: payload?.terms === true,
  });
  if (user.blocked) return { ...state, error: t("This account is blocked. Write to support.") };
  if (user.created) void announceSignUp(user, field(form, "news") === "on");
  await startSession(user.id, "code");
  redirect(safeNext(field(form, "next")));
}

export async function passwordSignIn(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const state: AuthFormState = { step: "email", email, purpose: "login" };
  if (!(await authSettings()).password) return { ...state, error: t("This way of signing in is off.") };
  if (!(await allowAttempt("password"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  const row = await userRowByEmail(email);
  // Same answer for "no such account" and "wrong password" — the form must not reveal who has an account.
  // No account still runs scrypt (on a throwaway hash), so the answer time does not tell either.
  const stored = row?.password_hash ?? (await (dummyHash ??= hashPassword(newToken())));
  if (!(await verifyPassword(field(form, "password"), stored)) || !row?.email_verified_at) return { ...state, error: t("Wrong email or password.") };
  if (row.blocked) return { ...state, error: t("This account is blocked. Write to support.") };
  await startSession(row.id, "password");
  redirect(safeNext(field(form, "next")));
}

/** "Forgot password?" — a code, only if the account exists, but the same answer either way. */
export async function requestPasswordReset(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const state: AuthFormState = { step: "reset-code", email, purpose: "reset", info: t("If there is an account with this email, we sent it a code.") };
  if (!isEmail(email)) return { ...state, step: "email", info: undefined, error: t("Enter a real email address.") };
  if (!(await allowAttempt("code"))) return { ...state, step: "email", info: undefined, error: t("Too many tries — wait a few minutes.") };
  if (!(await userRowByEmail(email))) return state;
  const sent = await send(email, "reset", null, state);
  return sent.error ? { ...sent, step: "email", info: undefined } : state;
}

/** Code + new password → the password is changed, every other session ends, and the person is in. */
export async function resetPassword(prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = normalizeEmail(field(form, "email"));
  const state: AuthFormState = { step: "reset-code", email, purpose: "reset" };
  const password = field(form, "password");
  const problem = passwordProblem(password);
  if (problem) return { ...state, error: problem === "short" ? t("At least 8 characters.") : t("That password is too long.") };
  if (!(await allowAttempt("verify"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  const { result, triesLeft } = await consumeCode(email, "reset", field(form, "code"));
  if (result !== "ok") return { ...state, error: codeError(result, triesLeft) };
  const row = await userRowByEmail(email);
  if (!row) return { ...state, error: t("The code has expired — get a new one.") };
  if (row.blocked) return { ...state, error: t("This account is blocked. Write to support.") };
  await setPassword(row.id, await hashPassword(password));
  await upsertVerifiedUser(email);
  await startSession(row.id, "password");
  redirect("/app");
}

export type EmailChangeState = { step: "email" | "code" | "done"; email: string; error?: string };

/**
 * Account → change the email: a code goes to the NEW address, and only its confirmation moves the account there.
 * The Stripe customer keeps the old address until the person edits it in "Manage billing" — payments are not touched.
 */
export async function changeEmail(prev: EmailChangeState, form: FormData): Promise<EmailChangeState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (field(form, "op") === "restart") return { step: "email", email: "" };
  if (prev.step === "code") {
    const state: EmailChangeState = { step: "code", email: prev.email };
    if (!(await allowAttempt("verify"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
    const { result, triesLeft, payload } = await consumeCode(prev.email, "email", field(form, "code"));
    if (result !== "ok") return { ...state, error: codeError(result, triesLeft) };
    // The code is tied to the account that asked for it — someone else's code moves nothing.
    if (payload?.userId !== user.id || !(await setEmail(user.id, prev.email))) return { step: "email", email: prev.email, error: t("An account with this email exists.") };
    return { step: "done", email: prev.email };
  }
  const email = normalizeEmail(field(form, "email"));
  const state: EmailChangeState = { step: "email", email };
  if (!isEmail(email)) return { ...state, error: t("Enter a real email address.") };
  if (email === user.email) return { ...state, error: t("This is your email already.") };
  if (!(await allowAttempt("code"))) return { ...state, error: t("Too many tries — wait a few minutes.") };
  if (await userRowByEmail(email)) return { ...state, error: t("An account with this email exists.") };
  const issued = await issueCode(email, "email", { userId: user.id });
  if (!issued.ok) return { ...state, error: t("Too many codes to this email — wait 15 minutes.") };
  if (!(await sendCodeEmail(email, issued.code, "email"))) return { ...state, error: t("Could not send the email — try again in a minute.") };
  return { step: "code", email };
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function saveProfile(form: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/login");
  await setName(user.id, field(form, "name"));
}

/**
 * Account → the profile photo. The browser has already made it a small square JPEG (components/app-auth/
 * ProfilePhoto.tsx); here only its kind and size are checked again. `null` removes it.
 * ponytail: kept in the database as text (a 256px picture is ~20 KB) — move it to file storage if photos must be bigger.
 */
export async function savePhoto(photo: string | null): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (photo !== null && (photo.length > 200_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo))) return { ok: false };
  await setPhoto(user.id, photo);
  return { ok: true };
}

export type PasswordChangeState = { step: "form" | "code" | "done"; error?: string };

/**
 * Account → change the password (or set the first one, for someone who has only ever signed in by code).
 * The current password is asked for; «Forgot it» sends a code to the account's own email instead — the same
 * reset the sign-in page uses. Saving ends every other session and keeps this one.
 */
export async function changePassword(prev: PasswordChangeState, form: FormData): Promise<PasswordChangeState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  const op = field(form, "op");
  if (op === "back") return { step: "form" };
  if (op === "forgot") {
    if (!(await allowAttempt("code"))) return { step: "form", error: t("Too many tries — wait a few minutes.") };
    const issued = await issueCode(user.email, "reset", null);
    if (!issued.ok) return { step: "form", error: t("Too many codes to this email — wait 15 minutes.") };
    if (!(await sendCodeEmail(user.email, issued.code, "reset"))) return { step: "form", error: t("Could not send the email — try again in a minute.") };
    return { step: "code" };
  }
  const step = prev.step === "code" ? "code" : "form";
  const password = field(form, "password");
  if (!passwordStrong(password)) return { step, error: t("The new password does not meet every requirement yet.") };
  if (password !== field(form, "repeat")) return { step, error: t("The two passwords are different.") };
  if (!(await allowAttempt("password"))) return { step, error: t("Too many tries — wait a few minutes.") };
  if (step === "code") {
    const { result, triesLeft } = await consumeCode(user.email, "reset", field(form, "code"));
    if (result !== "ok") return { step, error: codeError(result, triesLeft) };
  } else if (user.hasPassword) {
    const row = await userRowByEmail(user.email);
    if (!(await verifyPassword(field(form, "current"), row?.password_hash ?? null))) return { step, error: t("The current password is wrong.") };
  }
  await setPassword(user.id, await hashPassword(password));
  await startSession(user.id, "password");
  return { step: "done" };
}
