/**
 * Who is signed in: an httpOnly cookie with a random token, its sha256 in `auth_sessions`.
 *
 * WHERE TO CHECK: in a layout or a page (`await requireUser()` in app/app/layout.tsx) and at the top of
 * every server action — NEVER in middleware / proxy.ts. Apiway learned it the hard way: a sign-in check
 * in middleware answered 404 on every route when the database hiccuped, and it cannot read this cookie
 * the way a page does.
 */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { appUrl } from "@/lib/app-url";
import { isPreview } from "@/lib/slot";

import { newToken, safeNext, sha256, SESSION_TTL_DAYS, type LoginMethod } from "./rules";
import { createSessionRow, deleteSessionRow, upsertVerifiedUser, userBySession, type AuthUser } from "./store";
import { acceptInvite } from "./team";

export const SESSION_COOKIE = "app_session";

async function secure(): Promise<boolean> {
  if (appUrl()) return appUrl().startsWith("https://");
  return (await headers()).get("x-forwarded-proto") === "https";
}

/** The customer this browser signed in as (the cookie), or null. The login page asks this one. */
export const sessionUser = cache(async (): Promise<AuthUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return userBySession(sha256(token)).catch(() => null);
});

/**
 * In the PREVIEW the owner is let into the cabinet as a customer with their own Apiway email — no code to wait
 * for. The preview is open to the owner alone (Apiway's gate passes who they are and strips those headers from
 * anyone else), so this lets in nobody new; and Apiway's check before "done" opens the preview AS the owner, so a
 * cabinet that crashes after sign-in is caught there instead of by the owner (2026-10-02: a cabinet that failed on
 * a missing column passed "done" because every check stopped at the login page). Never in the published app.
 */
async function previewOwner(): Promise<AuthUser | null> {
  if (!isPreview() || !process.env.APIWAY_OWNER_ID) return null;
  const h = await headers();
  const email = h.get("x-apiway-user-email") ?? "";
  if (h.get("x-apiway-user-id") !== process.env.APIWAY_OWNER_ID || !email.includes("@")) return null;
  const user = await upsertVerifiedUser(email).catch(() => null);
  return user && !user.blocked ? user : null;
}

/** The signed-in customer, or null. One database read per request. */
export const currentUser = cache(async (): Promise<AuthUser | null> => (await sessionUser()) ?? (await previewOwner()));

/** The signed-in customer, or a redirect to /login that comes back to `next` afterwards. */
export async function requireUser(next = "/app"): Promise<AuthUser> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(safeNext(next))}`);
  return user;
}

/** Call only from a server action or a route handler (a page cannot set cookies). */
export async function startSession(userId: string, method: LoginMethod): Promise<void> {
  // Every way of signing in ends here, so this is where a waiting invitation takes the person into the inviter's account.
  await acceptInvite(userId).catch(() => undefined);
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
  await createSessionRow(sha256(token), userId, method, expires);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: await secure(), sameSite: "lax", path: "/", expires });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSessionRow(sha256(token)).catch(() => undefined);
  jar.delete(SESSION_COOKIE);
}
