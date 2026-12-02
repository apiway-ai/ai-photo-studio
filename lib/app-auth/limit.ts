/**
 * Tries per visitor address on the open sign-in forms: 20 in 10 minutes. The per-email code limit and
 * the 5 tries per code live in the database (store.ts); this one stops a script walking through emails.
 * ponytail: in memory, per process — move it to the database if the app ever runs on several servers.
 */
import { headers } from "next/headers";

const WINDOW_MS = 10 * 60_000;
const PER_ADDRESS = 20;
const g = globalThis as unknown as { __authHits?: Map<string, number[]> };

export async function allowAttempt(kind: string): Promise<boolean> {
  const h = await headers();
  // Cloudflare's header, else the last hop our own proxy appended — never the first X-Forwarded-For entry (the visitor writes it).
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? h.get("x-real-ip") ?? "local";
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const hits = (g.__authHits ??= new Map<string, number[]>());
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  const ok = recent.length < PER_ADDRESS;
  if (ok) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, list] of hits) if (!list.some((at) => now - at < WINDOW_MS)) hits.delete(k);
  return ok;
}
