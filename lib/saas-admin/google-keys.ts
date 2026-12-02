/**
 * The owner's Google keys for «Continue with Google», typed in the admin (Settings). Kept in the app's own
 * database (`auth_settings`), read only on the server; the secret never goes back to a browser — only its
 * last 4 characters. Keys in the environment, when set, win and cannot be replaced here.
 */
import { one, query } from "@/lib/db";

export type GoogleKeysState = {
  /** The button is shown on the sign-in page right now. */
  on: boolean;
  /** Not a secret — Google shows it in every sign-in address. */
  clientId: string;
  secretTail: string;
  /** Set when the app was built — the admin cannot replace them. */
  managed: boolean;
};

const tail = (s: string) => (s.length > 4 ? s.slice(-4) : "");

export async function googleKeysState(): Promise<GoogleKeysState> {
  const envId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const envSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (envId && envSecret) return { on: true, clientId: envId, secretTail: tail(envSecret), managed: true };
  const r = await one<{ google_client_id: string | null; google_client_secret: string | null }>("select google_client_id, google_client_secret from auth_settings where id = 1").catch(() => null);
  const id = r?.google_client_id?.trim() ?? "";
  const secret = r?.google_client_secret?.trim() ?? "";
  return { on: !!id && !!secret, clientId: id, secretTail: tail(secret), managed: false };
}

export type GoogleKeysProblem = "empty" | "id-shape" | "rejected" | "network" | "managed";

/** What a pasted pair is, before anything is asked of Google. Pure. */
export function googleKeysShape(clientId: string, clientSecret: string): GoogleKeysProblem | null {
  if (!clientId || !clientSecret) return "empty";
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) return "id-shape";
  return null;
}

/**
 * Asks Google whether this pair is real: a made-up sign-in code is refused either way, but a wrong pair is
 * refused as «invalid_client» and a right one for another reason. (No return address is sent: with a malformed
 * one Google complains about the address first and never gets to the pair.)
 */
async function googleAccepts(clientId: string, clientSecret: string): Promise<"ok" | "rejected" | "network"> {
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code: "check", client_id: clientId, client_secret: clientSecret, grant_type: "authorization_code" }),
      signal: AbortSignal.timeout(10_000),
    });
    const { error } = (await r.json().catch(() => ({}))) as { error?: string };
    return error === "invalid_client" || error === "unauthorized_client" ? "rejected" : "ok";
  } catch {
    return "network";
  }
}

export async function saveGoogleKeys(rawId: string, rawSecret: string): Promise<{ ok: true } | { ok: false; problem: GoogleKeysProblem }> {
  if ((await googleKeysState()).managed) return { ok: false, problem: "managed" };
  const [clientId, clientSecret] = [rawId.trim(), rawSecret.trim()];
  const shape = googleKeysShape(clientId, clientSecret);
  if (shape) return { ok: false, problem: shape };
  const verdict = await googleAccepts(clientId, clientSecret);
  if (verdict !== "ok") return { ok: false, problem: verdict };
  // `google = true`: the button appears by itself once the keys are in.
  await query("update auth_settings set google_client_id = $1, google_client_secret = $2, google = true, updated_at = now() where id = 1", [clientId, clientSecret]);
  return { ok: true };
}

export async function clearGoogleKeys(): Promise<void> {
  await query("update auth_settings set google_client_id = null, google_client_secret = null, updated_at = now() where id = 1");
}
