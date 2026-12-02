/**
 * Who may open /admin: the owner's team, signed in through APIWAY (the gate passes who they are) — never a
 * customer of the SaaS. The owner always; extra Apiway emails from Settings → "Team". In a bare
 * `npm run dev` there is no gate, so everything is open on the laptop. A production copy hosted WITHOUT Apiway
 * (an open-source copy) has no gate either: there /admin takes the browser password ADMIN_PASSWORD (proxy.ts asks
 * for it) and is closed while it is not set.
 */
import { headers } from "next/headers";

import { authSettings } from "@/lib/app-auth/store";
import { basicAuthOk } from "@/lib/basic-auth";
import { viewer } from "@/lib/viewer";

export async function isAdmin(): Promise<boolean> {
  if (!process.env.APIWAY_ENV) {
    if (process.env.NODE_ENV !== "production") return true;
    const password = process.env.ADMIN_PASSWORD;
    return !!password && basicAuthOk((await headers()).get("authorization"), process.env.ADMIN_USER || "admin", password);
  }
  const who = await viewer();
  if (!who) return false;
  const owner = process.env.APIWAY_OWNER_ID;
  // Fail closed: without the owner id every Apiway visitor of a public app would pass.
  if (!owner) return false;
  if (who.id === owner) return true;
  return (await authSettings()).admins.includes(who.email.toLowerCase());
}

/**
 * For the customer's cabinet: draw the «Admin» item only when this is true. A customer never carries the
 * Apiway headers, so it is false for them; a failed read counts as «no».
 */
export async function canSeeAdmin(): Promise<boolean> {
  return isAdmin().catch(() => false);
}

/** First line of every admin server action: they are public endpoints like any action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new Error("Only the owner's team can do this.");
}
