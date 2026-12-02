/**
 * Requests from the site's forms: checked (typed fields, consent, honeypot, rate limit), stored in
 * `site_requests` with where the visitor came from, and delivered where the config says — the owner's
 * Telegram (apiway.notify), email (apiway.email.send), the owner's other apps (event `site.request`,
 * wired with the integrations module). Every request with an email also becomes a contact in the
 * owner's email marketing (apiway.email.subscribe, list "Website requests — <site>"): subscribed only
 * with the newsletter tick, otherwise stored but never mailed. A failed delivery never loses the
 * request: it is in the admin, and `delivered` says what failed.
 * Server only.
 */
import { apiway } from "@/apiway-kit/sdk";
import { publishedUrl } from "@/lib/app-url";
import { query } from "@/lib/db";
import { emit } from "@/lib/public-api";

import { emailDomainReceivesMail, emailLooksRight, normalizePhone } from "./fields";
import { consentDoc } from "./legal";
import { site } from "./site";

export type LeadOutcome = "sent" | "invalid-name" | "invalid-phone" | "invalid-email" | "invalid-contact" | "consent" | "limit";
export type SiteRequest = {
  id: string;
  created_at: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  page: string;
  source: Record<string, string>;
  consent_doc: string;
  status: "new" | "in-work" | "done";
  is_example: boolean;
};

// Rate limit ---------------------------------------------------------------------------------------------------------
// ponytail: in memory, per process — resets on restart; move to the database if the site ever runs on several servers.
const WINDOW_MS = 10 * 60_000;
const hitsOf = (globalThis as unknown as { __leadHits?: Map<string, number[]> });
function allow(key: string, limit: number, now = Date.now()): boolean {
  const hits = (hitsOf.__leadHits ??= new Map<string, number[]>());
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= limit) return false;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, list] of hits) if (!list.some((at) => now - at < WINDOW_MS)) hits.delete(k);
  return true;
}

const PRIVATE = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:|::ffff:(10|127|192\.168)\.)/i;
/** The visitor's address: never the first X-Forwarded-For entry (the visitor writes it) — the last public hop. */
export function visitorAddress(h: Headers): string {
  const cf = h.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const hops = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) if (!PRIVATE.test(hops[i])) return hops[i];
  return h.get("x-real-ip")?.trim() || hops.at(-1) || "unknown";
}

const SOURCE_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "referrer", "landing", "yclid", "gclid"];

export async function submitLead(data: FormData, h: Headers): Promise<LeadOutcome> {
  const { config, t } = site();
  // A bot fills the field people never see: pretend it worked.
  if (String(data.get("website") ?? "").trim()) return "sent";
  if (!allow(`ip:${visitorAddress(h)}`, 8) || !allow("site", 60)) return "limit";

  const fields = new Set(config.leads.fields);
  const get = (k: string, max = 300) => String(data.get(k) ?? "").trim().slice(0, max);
  const name = get("name", 200);
  if (fields.has("name") && !name) return "invalid-name";
  // Phone OR email (rule 2): with both on the form either will do; a given one must be right.
  const either = fields.has("phone") && fields.has("email");
  const rawPhone = fields.has("phone") ? get("phone", 40) : "";
  const rawEmail = fields.has("email") ? get("email", 200).toLowerCase() : "";
  if (either && !rawPhone && !rawEmail) return "invalid-contact";
  let phone = "";
  if (fields.has("phone") && (rawPhone || !either)) {
    const p = normalizePhone(rawPhone, config.locale.country);
    if (!p.ok) return "invalid-phone";
    phone = p.e164;
  }
  let email = "";
  if (fields.has("email") && (rawEmail || !either)) {
    email = rawEmail;
    if (!emailLooksRight(email) || !(await emailDomainReceivesMail(email))) return "invalid-email";
  }
  const marketing = data.get("marketing") === "on";
  const message = fields.has("message") ? get("message", 2000) : "";
  if (data.get("consent") !== "on") return "consent";

  const source: Record<string, string> = {};
  for (const k of SOURCE_KEYS) {
    const v = get(`src_${k}`, 300);
    if (v) source[k] = v;
  }
  const page = get("page", 300);
  const rows = await query<{ id: string }>(
    `insert into site_requests (name, phone, email, message, page, source, consent_doc, consent_at)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7, now()) returning id::text as id`,
    [name, phone, email, message, page, JSON.stringify(source), consentDoc(config).title],
  );
  const id = rows[0].id;

  const who = [name, phone, email].filter(Boolean).join(", ");
  const from = source.utm_source ? ` · ${source.utm_source}${source.utm_campaign ? `/${source.utm_campaign}` : ""}` : "";
  const text = `${who}${message ? `\n${message}` : ""}\n${page}${from}`;
  const adminUrl = publishedUrl() ? `${publishedUrl()}/admin` : undefined;
  // All at once: four calls to Apiway one after another kept the visitor waiting for the sum of them.
  const toTelegram = config.leads.to.includes("telegram");
  const [telegram, toOwner, emailMarketing, apiwayLeads] = await Promise.all([
    toTelegram ? apiway.notify({ title: `${t("Leave a request")}: ${config.business.name}`, text, url: adminUrl }).then((r) => r.delivered, () => false) : undefined,
    config.leads.to.includes("email") && config.leads.email
      ? apiway.email.send({ to: config.leads.email, subject: `${t("Leave a request")} — ${config.business.name}`, text, replyTo: email || undefined }).then(() => true, () => false)
      : undefined,
    // Rule 3: into the owner's email marketing; the newsletter tick is the subscription status.
    email ? apiway.email.subscribe({ email, name, phone, source: page || "site", marketingConsent: marketing }).then(() => true, () => false) : undefined,
    // Into the app's Leads in App Factory (statuses, Google Sheet); Telegram only if the site did not send it above.
    apiway.leads
      .create({ form: "Website", name, fields: { name, phone, email, message }, source: { ...source, page }, notify: !toTelegram })
      .then(() => true, () => false),
  ]);
  const delivered: Record<string, boolean> = { apiwayLeads };
  if (telegram !== undefined) delivered.telegram = telegram;
  if (toOwner !== undefined) delivered.email = toOwner;
  if (emailMarketing !== undefined) delivered.emailMarketing = emailMarketing;
  if (config.leads.to.includes("app")) {
    await emit("site.request", { id, name, phone, email, message, page, source, marketing });
    delivered.app = true;
  }
  await query("update site_requests set delivered = $2::jsonb where id = $1::bigint", [id, JSON.stringify(delivered)]);
  return "sent";
}

export async function listRequests(limit = 200): Promise<SiteRequest[]> {
  return query<SiteRequest>(
    `select id::text as id, created_at::text as created_at, name, phone, email, message, page, source, consent_doc, status, is_example
     from site_requests order by created_at desc limit $1`,
    [limit],
  );
}

export async function setRequestStatus(id: string, status: SiteRequest["status"]): Promise<void> {
  await query("update site_requests set status = $2 where id = $1::bigint", [id, status]);
}
