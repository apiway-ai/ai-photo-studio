/**
 * Social and messenger links, cleaned for the page (rules 1 and 20): one icon per network, only a
 * real profile (never a network's home page or "#"), messengers as direct chat links. Pure.
 */
import type { SiteConfig } from "./schema";

export type SocialLink = { id: string; url: string };
export type Messenger = { kind: "whatsapp" | "telegram" | "viber"; value: string };

const ALIAS: Record<string, string> = { twitter: "x", fb: "facebook", ig: "instagram", "vkontakte": "vk" };

/** host without www + path without the trailing slash, lower-cased; query and hash dropped. */
function normal(url: string): { host: string; path: string } | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return { host: u.hostname.replace(/^www\./, "").toLowerCase(), path: u.pathname.replace(/\/+$/, "").toLowerCase() };
  } catch {
    return null;
  }
}

/** The person's platforms → one link per network, a real profile each. `skip` = ids already shown (messengers). */
export function socialLinks(platforms: readonly { id: string; url: string }[], skip: readonly string[] = []): SocialLink[] {
  const ids = new Set(skip);
  const urls = new Set<string>();
  const out: SocialLink[] = [];
  for (const p of platforms) {
    const id = ALIAS[p.id.toLowerCase()] ?? p.id.toLowerCase();
    const n = normal(p.url.trim());
    // A network's home page ("https://instagram.com/") is not a profile — no profile, no icon.
    if (!n || !n.path || n.path === "/") continue;
    const key = n.host + n.path;
    if (ids.has(id) || urls.has(key)) continue;
    ids.add(id);
    urls.add(key);
    out.push({ id, url: p.url.trim() });
  }
  return out;
}

/** `messengers` plus the legacy single `messenger`, one per kind, in order. */
export function messengersOf(b: Pick<SiteConfig["business"], "messenger" | "messengers">): Messenger[] {
  const seen = new Set<string>();
  return [...(b.messengers ?? []), ...(b.messenger ? [b.messenger] : [])].filter((m) => m.value.trim() && !seen.has(m.kind) && seen.add(m.kind));
}

/** wa.me/<number>, t.me/<username>, viber://chat?number=<number>. */
export function messengerHref(m: Messenger): string {
  if (m.kind === "telegram") return `https://t.me/${m.value.trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "").replace(/^@/, "")}`;
  const digits = m.value.replace(/\D/g, "");
  return m.kind === "whatsapp" ? `https://wa.me/${digits}` : `viber://chat?number=%2B${digits}`;
}

export const MESSENGER_NAMES: Record<Messenger["kind"], string> = { whatsapp: "WhatsApp", telegram: "Telegram", viber: "Viber" };

/** A Google Maps search for the address (rule 7: the footer address opens Google Maps in a new tab). */
export function googleMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** The footer's one line: the first sentence of "what we do", at most ~90 characters, cut on a word. */
export function oneLine(text: string, max = 90): string {
  const first = text.trim().split(/(?<=[.!?…])\s+|\n/)[0]?.trim() ?? "";
  if (first.length <= max) return first;
  const cut = first.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).replace(/[\s,;:—–-]+$/, "") + "…";
}
