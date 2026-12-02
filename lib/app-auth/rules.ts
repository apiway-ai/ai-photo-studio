/**
 * The rules of signing in, with no database and no framework — so they are tested on their own
 * (lib/code-apps/saas-kit.test.ts in Apiway). Lessons Apiway paid for: codes are one-time, live 10
 * minutes and allow 5 tries; emails are compared lower-cased; a Gmail dot/plus alias is the same inbox;
 * Google sign-in fails inside Instagram / Telegram / TikTok browsers.
 */
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;
/** At most this many codes to one email in CODE_WINDOW_MS — a code form is a free email cannon otherwise. */
export const MAX_CODES_PER_WINDOW = 5;
export const CODE_WINDOW_MS = 15 * 60_000;
export const SESSION_TTL_DAYS = 30;
export const PASSWORD_MIN = 8;

export type LoginMethod = "code" | "password" | "google";
export type CodePurpose = "login" | "signup" | "reset" | "email";

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Finds a duplicate account only — never a login key: Gmail ignores dots and "+tags" in the name. */
export function inboxKey(email: string): string {
  const e = normalizeEmail(email);
  const at = e.lastIndexOf("@");
  const domain = e.slice(at + 1);
  if (domain !== "gmail.com" && domain !== "googlemail.com") return e;
  return `${e.slice(0, at).split("+", 1)[0].replace(/\./g, "")}@gmail.com`;
}

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export type CodeRow = { code_hash: string; attempts: number; expires_at: Date | string; used_at: Date | string | null };
export type CodeCheck = "ok" | "wrong" | "expired" | "used" | "locked";

/** A typed code against the latest one sent. "wrong" is the only answer that costs a try. */
export function checkCode(row: CodeRow | null, typed: string, now = Date.now()): CodeCheck {
  if (!row) return "expired";
  if (row.used_at) return "used";
  if (new Date(row.expires_at).getTime() <= now) return "expired";
  if (row.attempts >= MAX_CODE_ATTEMPTS) return "locked";
  return sameText(sha256(typed.replace(/\s/g, "")), row.code_hash) ? "ok" : "wrong";
}

/** May one more code go to this email, given when the last ones were sent? */
export function mayIssueCode(sentAt: (Date | string)[], now = Date.now()): boolean {
  return sentAt.filter((d) => now - new Date(d).getTime() < CODE_WINDOW_MS).length < MAX_CODES_PER_WINDOW;
}

export function passwordProblem(pw: string): "short" | "long" | null {
  if (pw.length < PASSWORD_MIN) return "short";
  if (pw.length > 200) return "long";
  return null;
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw.normalize("NFKC"), salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  const [kind, salt, hash] = (stored ?? "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const got = await scrypt(pw.normalize("NFKC"), Buffer.from(salt, "base64"), 32);
  const want = Buffer.from(hash, "base64");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Embedded browsers of social apps drop Google's cookies mid-flow — the person must open a real browser. */
export function isInAppBrowser(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return (
    /\bInstagram\b|\bFB_IAB\b|\bFBAN\/|\bFBAV\/|\bFBIOS\b|\bTikTok\b|\bBytedanceWebview\b|\bLine\/|\bLinkedInApp\b|\bPinterest\b|\bSnapchat\b|\bMicroMessenger\b|\bThreads\b|\bGSA\//i.test(ua) ||
    /\bTelegram\b.*\b(Android|iOS)\b|\bTelegram-Android\b/i.test(ua)
  );
}

/** Only a path of this app may follow sign-in — never another site. */
export function safeNext(value: string | null | undefined, fallback = "/app"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}
