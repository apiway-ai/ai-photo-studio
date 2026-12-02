/** Customer accounts — the database side. Server only. */
import { one, query } from "@/lib/db";

import { CODE_TTL_MS, MAX_CODE_ATTEMPTS, checkCode, inboxKey, mayIssueCode, newCode, normalizeEmail, sha256, type CodeCheck, type CodePurpose, type LoginMethod } from "./rules";

export type AuthUser = {
  id: string;
  /**
   * The account this person works in = the user id of its owner. Someone who signed up alone owns their own
   * account (`accountId === id`); an invited person carries the inviter's. ALL product data and the plan are
   * scoped by `accountId`, never by `id`.
   */
  accountId: string;
  /** `owner` — pays, invites and removes people; `member` — invited into someone's account. */
  role: "owner" | "member";
  email: string;
  name: string;
  hasPassword: boolean;
  emailVerified: boolean;
  google: boolean;
  blocked: boolean;
  lastMethod: LoginMethod | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type AuthSettings = { otp: boolean; password: boolean; google: boolean; admins: string[] };

type UserRow = {
  id: string;
  account_id: string;
  email: string;
  name: string;
  password_hash: string | null;
  email_verified_at: unknown;
  google_sub: string | null;
  blocked: boolean;
  last_method: string | null;
  last_login_at: unknown;
  created_at: unknown;
};

/** The columns of a customer, in one place. `p` — the table's alias with its dot ("u."). */
const cols = (p = "") =>
  `${p}id::text as id, coalesce(${p}account_id, ${p}id)::text as account_id, ${p}email, ${p}name, ${p}password_hash, ${p}email_verified_at, ${p}google_sub, ${p}blocked, ${p}last_method, ${p}last_login_at, ${p}created_at`;
const USER = `select ${cols()} from auth_users`;
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);

export function toUser(r: UserRow): AuthUser {
  return {
    id: r.id,
    accountId: r.account_id || r.id,
    role: !r.account_id || r.account_id === r.id ? "owner" : "member",
    email: r.email,
    name: r.name,
    hasPassword: !!r.password_hash,
    emailVerified: !!r.email_verified_at,
    google: !!r.google_sub,
    blocked: !!r.blocked,
    lastMethod: (r.last_method as LoginMethod | null) ?? null,
    lastLoginAt: iso(r.last_login_at),
    createdAt: iso(r.created_at) ?? "",
  };
}

export async function userById(id: string): Promise<AuthUser | null> {
  if (!/^\d+$/.test(id)) return null;
  const r = await one<UserRow>(`${USER} where id = $1`, [id]);
  return r ? toUser(r) : null;
}

export async function userRowByEmail(email: string): Promise<UserRow | null> {
  return one<UserRow>(`${USER} where email = $1`, [normalizeEmail(email)]);
}

/** Creates the account on the first confirmed sign-in, or marks the email confirmed. `created` — this call made it. */
export async function upsertVerifiedUser(email: string, patch: { name?: string; passwordHash?: string; googleSub?: string; termsAccepted?: boolean } = {}): Promise<AuthUser & { created: boolean }> {
  const e = normalizeEmail(email);
  const r = await one<UserRow & { created: boolean }>(
    `insert into auth_users (email, inbox_key, name, password_hash, google_sub, email_verified_at, terms_accepted_at)
     values ($1, $2, coalesce($3, ''), $4, $5, now(), case when $6::boolean then now() end)
     on conflict (email) do update set
       email_verified_at = coalesce(auth_users.email_verified_at, now()),
       terms_accepted_at = coalesce(auth_users.terms_accepted_at, case when $6::boolean then now() end),
       name = case when auth_users.name = '' then coalesce($3, '') else auth_users.name end,
       password_hash = coalesce($4, auth_users.password_hash),
       google_sub = coalesce(auth_users.google_sub, $5)
     returning ${cols()}, (xmax = 0) as created`,
    [e, inboxKey(e), patch.name?.slice(0, 120) ?? null, patch.passwordHash ?? null, patch.googleSub ?? null, patch.termsAccepted === true],
  );
  return { ...toUser(r!), created: r!.created === true };
}

export async function userByGoogle(sub: string): Promise<AuthUser | null> {
  const r = await one<UserRow>(`${USER} where google_sub = $1`, [sub]);
  return r ? toUser(r) : null;
}

/** Another account on the same Gmail inbox (dots / +tags) — the person most likely already has one. */
export async function aliasOf(email: string): Promise<string | null> {
  const e = normalizeEmail(email);
  const r = await one<{ email: string }>("select email from auth_users where inbox_key = $1 and email <> $2 limit 1", [inboxKey(e), e]);
  return r?.email ?? null;
}

export async function setPassword(userId: string, passwordHash: string): Promise<void> {
  await query("update auth_users set password_hash = $2 where id = $1", [userId, passwordHash]);
  await query("delete from auth_sessions where user_id = $1", [userId]);
}

export async function setName(userId: string, name: string): Promise<void> {
  await query("update auth_users set name = $2 where id = $1", [userId, name.trim().slice(0, 120)]);
}

/** The new address after its code was confirmed. False when another account took it meanwhile. */
export async function setEmail(userId: string, email: string): Promise<boolean> {
  const e = normalizeEmail(email);
  const rows = await query<{ id: string }>(
    "update auth_users set email = $2, inbox_key = $3, email_verified_at = now() where id = $1 and not exists (select 1 from auth_users where email = $2) returning id::text as id",
    [userId, e, inboxKey(e)],
  );
  return rows.length > 0;
}

/** The profile photo as a `data:` picture, or null. Not part of `AuthUser` — ask for it where it is drawn. */
export async function photoOf(userId: string): Promise<string | null> {
  return (await one<{ avatar: string | null }>("select avatar from auth_users where id = $1", [userId]))?.avatar ?? null;
}

export async function setPhoto(userId: string, photo: string | null): Promise<void> {
  await query("update auth_users set avatar = $2 where id = $1", [userId, photo]);
}

export async function deleteUser(userId: string): Promise<void> {
  await query("delete from auth_users where id = $1", [userId]);
}

export async function setBlocked(userId: string, blocked: boolean): Promise<void> {
  await query("update auth_users set blocked = $2 where id = $1", [userId, blocked]);
  if (blocked) await query("delete from auth_sessions where user_id = $1", [userId]);
}

// Codes ----------------------------------------------------------------------------------------------

export type IssueResult = { ok: true; code: string } | { ok: false; reason: "too-many" };

export async function issueCode(email: string, purpose: CodePurpose, payload: Record<string, unknown> | null = null): Promise<IssueResult> {
  const e = normalizeEmail(email);
  const recent = await query<{ created_at: unknown }>("select created_at from auth_codes where email = $1 and created_at > now() - interval '15 minutes'", [e]);
  if (!mayIssueCode(recent.map((r) => String(r.created_at)))) return { ok: false, reason: "too-many" };
  const code = newCode();
  // A new code replaces the old one: only the latest works.
  await query("update auth_codes set used_at = now() where email = $1 and purpose = $2 and used_at is null", [e, purpose]);
  await query("insert into auth_codes (email, purpose, code_hash, payload, expires_at) values ($1, $2, $3, $4::jsonb, $5)", [
    e,
    purpose,
    sha256(code),
    payload ? JSON.stringify(payload) : null,
    new Date(Date.now() + CODE_TTL_MS).toISOString(),
  ]);
  return { ok: true, code };
}

export type Consumed = { result: CodeCheck; triesLeft: number; payload: Record<string, unknown> | null };

/** Checks the latest code; a wrong one costs a try, a right one is spent at once (one-time). */
export async function consumeCode(email: string, purpose: CodePurpose, typed: string): Promise<Consumed> {
  const e = normalizeEmail(email);
  const row = await one<{ id: string; code_hash: string; attempts: number; expires_at: unknown; used_at: unknown; payload: unknown }>(
    "select id::text as id, code_hash, attempts, expires_at, used_at, payload from auth_codes where email = $1 and purpose = $2 order by created_at desc limit 1",
    [e, purpose],
  );
  if (!row) return { result: "expired", triesLeft: 0, payload: null };
  const shaped = { ...row, expires_at: String(row.expires_at), used_at: row.used_at ? String(row.used_at) : null };
  // Take the try BEFORE comparing: parallel guesses each read attempts = 0 otherwise and all get compared.
  const took = await one<{ attempts: number }>(
    "update auth_codes set attempts = attempts + 1 where id = $1 and attempts < $2 and used_at is null and expires_at > now() returning attempts",
    [row.id, MAX_CODE_ATTEMPTS],
  );
  if (!took) {
    const why = checkCode(shaped, typed);
    return { result: why === "ok" || why === "wrong" ? "locked" : why, triesLeft: 0, payload: null };
  }
  const result = checkCode({ ...shaped, attempts: took.attempts - 1 }, typed);
  if (result === "wrong") return { result, triesLeft: Math.max(0, MAX_CODE_ATTEMPTS - took.attempts), payload: null };
  if (result !== "ok") return { result, triesLeft: 0, payload: null };
  // Two tabs submitting the same code: only one spends it.
  const spent = await one<{ id: string }>("update auth_codes set used_at = now() where id = $1 and used_at is null returning id::text as id", [row.id]);
  if (!spent) return { result: "used", triesLeft: 0, payload: null };
  const payload = typeof row.payload === "string" ? (JSON.parse(row.payload) as Record<string, unknown>) : ((row.payload as Record<string, unknown> | null) ?? null);
  return { result: "ok", triesLeft: 0, payload };
}

// Sessions -------------------------------------------------------------------------------------------

export async function createSessionRow(tokenHash: string, userId: string, method: LoginMethod, expiresAt: Date): Promise<void> {
  await query("insert into auth_sessions (token_hash, user_id, method, expires_at) values ($1, $2, $3, $4)", [tokenHash, userId, method, expiresAt.toISOString()]);
  await query("update auth_users set last_method = $2, last_login_at = now() where id = $1", [userId, method]);
  await query("delete from auth_sessions where expires_at < now()").catch(() => undefined);
}

export async function userBySession(tokenHash: string): Promise<AuthUser | null> {
  const r = await one<UserRow>(
    `select ${cols("u.")}
     from auth_sessions s join auth_users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and not u.blocked`,
    [tokenHash],
  );
  return r ? toUser(r) : null;
}

export async function deleteSessionRow(tokenHash: string): Promise<void> {
  await query("delete from auth_sessions where token_hash = $1", [tokenHash]);
}

// Settings -------------------------------------------------------------------------------------------

/** A code to the email and a password are BOTH always on (owner's decision, 2026-10-02) — the stored switches are no longer read. */
export async function authSettings(): Promise<AuthSettings> {
  const r = await one<{ google: boolean; admins: string }>("select google, admins from auth_settings where id = 1").catch(() => null);
  return {
    otp: true,
    password: true,
    google: r ? !!r.google : true,
    admins: (r?.admins ?? "").split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean),
  };
}

export async function saveAuthSettings(s: AuthSettings): Promise<void> {
  // Never all off: nobody could sign in.
  const otp = s.otp || (!s.password && !s.google);
  await query("update auth_settings set otp = $1, password = $2, google = $3, admins = $4, updated_at = now() where id = 1", [otp, s.password, s.google, s.admins.join("\n")]);
}
