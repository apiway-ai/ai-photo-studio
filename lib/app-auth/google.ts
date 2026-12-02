/**
 * "Continue with Google" with the app OWNER's own OAuth client: the owner types its two keys in the admin
 * (Settings → Sign-in with Google); GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in the environment win. No keys → no button. Authorization code + PKCE;
 * the ID token comes straight from Google's token endpoint over TLS, so its claims are read, not re-verified.
 */
import { createHash, randomBytes } from "node:crypto";

import { appUrl } from "@/lib/app-url";
import { one } from "@/lib/db";

/**
 * The owner's keys: the environment first (set when the app was built), else what the owner typed in the admin
 * (Settings → Sign-in with Google; kept in `auth_settings`, migration 220 of saas-admin). Server only.
 */
async function googleKeys(): Promise<{ id: string; secret: string } | null> {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (id && secret) return { id, secret };
  const r = await one<{ google_client_id: string | null; google_client_secret: string | null }>("select google_client_id, google_client_secret from auth_settings where id = 1").catch(() => null);
  const [dbId, dbSecret] = [r?.google_client_id?.trim(), r?.google_client_secret?.trim()];
  return dbId && dbSecret ? { id: dbId, secret: dbSecret } : null;
}

export async function googleConfigured(): Promise<boolean> {
  return !!(await googleKeys());
}

/** This copy's public address — behind Apiway's proxy `request.url` may carry the container's own host. */
export function originOf(request: Request): string {
  return appUrl() || new URL(request.url).origin;
}

/** This copy's callback — the preview and the published app each need theirs in Google's list (SETUP.md). */
export function redirectUri(origin: string): string {
  return `${appUrl() || origin}/login/google/callback`;
}

export function newPkce(): { state: string; verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  return { state: randomBytes(16).toString("base64url"), verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

export async function authorizeUrl(origin: string, state: string, challenge: string): Promise<string> {
  const q = new URLSearchParams({
    client_id: (await googleKeys())?.id ?? "",
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type GoogleProfile = { sub: string; email: string; name: string };

export async function exchangeCode(origin: string, code: string, verifier: string): Promise<GoogleProfile | null> {
  const keys = await googleKeys();
  if (!keys) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: keys.id,
      client_secret: keys.secret,
      redirect_uri: redirectUri(origin),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!r.ok) return null;
  const { id_token } = (await r.json()) as { id_token?: string };
  const part = id_token?.split(".")[1];
  if (!part) return null;
  const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  // Only a verified Google email may sign in to (or link with) an account with that email.
  if (!issOk || claims.aud !== keys.id || claims.email_verified !== true || typeof claims.email !== "string" || typeof claims.sub !== "string") return null;
  return { sub: claims.sub, email: claims.email, name: typeof claims.name === "string" ? claims.name : "" };
}
