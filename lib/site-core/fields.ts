/**
 * Typed form fields — the same idea as the bot's: a phone becomes E.164 by the site's country
 * (libphonenumber-js: "8 916 123-45-67", "9161234567" and "+7 916…" are one number), an email is
 * checked for its form and, on the server, for a mail server (MX) behind its domain.
 */
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export type PhoneResult = { ok: true; e164: string; display: string } | { ok: false };

export function normalizePhone(raw: string, country: string): PhoneResult {
  const value = raw.trim();
  if (!value) return { ok: false };
  const p = parsePhoneNumberFromString(value, country.toUpperCase() as CountryCode);
  if (!p || !p.isValid()) return { ok: false };
  return { ok: true, e164: p.number, display: p.formatInternational() };
}

/** "+7 916 123-45-67" for the page, "tel:+79161234567" for the link. */
export function phoneLink(raw: string, country: string): { display: string; href: string } | null {
  const p = normalizePhone(raw, country);
  return p.ok ? { display: p.display, href: `tel:${p.e164}` } : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function emailLooksRight(raw: string): boolean {
  return EMAIL.test(raw.trim());
}

/** A domain that surely cannot take mail: no MX and no A record. Network trouble is not held against the visitor. */
export async function emailDomainReceivesMail(email: string, timeoutMs = 2500): Promise<boolean> {
  const domain = email.trim().split("@")[1]?.toLowerCase();
  if (!domain) return false;
  const { promises: dns } = await import("node:dns");
  const lookup = async () => {
    try {
      return (await dns.resolveMx(domain)).length > 0 || (await dns.resolve4(domain).then((a) => a.length > 0, () => false));
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "ENOTFOUND" || code === "ENODATA") return dns.resolve4(domain).then((a) => a.length > 0, () => false);
      return true;
    }
  };
  return Promise.race([lookup(), new Promise<boolean>((r) => setTimeout(() => r(true), timeoutMs))]);
}
