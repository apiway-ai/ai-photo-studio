"use server";

import { revalidatePath } from "next/cache";

import { accountPeople, type Person } from "@/lib/app-auth/team";
import { authSettings, deleteUser, saveAuthSettings, setBlocked } from "@/lib/app-auth/store";
import { cancelSubscriptionsOf, grantPlan, plans, revokeGrant, subscriptionsOf, type Subscription } from "@/lib/app-billing/billing";
import { setRequestStatus } from "@/lib/site-core/requests";

import { requireAdmin } from "./access";
import { clearGoogleKeys, saveGoogleKeys, type GoogleKeysProblem } from "./google-keys";

const id = (v: unknown) => (typeof v === "string" && /^\d+$/.test(v) ? v : null);

export async function blockUser(userId: string, blocked: boolean): Promise<void> {
  await requireAdmin();
  if (!id(userId)) return;
  await setBlocked(userId, blocked);
  revalidatePath("/admin/customers");
}

/** Cancels a running Stripe subscription first, so a deleted account is never charged again. */
export async function deleteUserAccount(userId: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!id(userId)) return { ok: false };
  try {
    await cancelSubscriptionsOf(userId);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
  await deleteUser(userId);
  revalidatePath("/admin/customers");
  return { ok: true };
}

/** `accountId` — the plan belongs to the account (its owner's id), so a whole team gets the access. */
export async function giveAccess(accountId: string, planId: string, until: string): Promise<void> {
  await requireAdmin();
  if (!id(accountId) || !(await plans()).some((p) => p.id === planId)) return;
  const end = /^\d{4}-\d{2}-\d{2}$/.test(until) ? new Date(`${until}T23:59:59Z`).toISOString() : null;
  await grantPlan(accountId, planId, end);
  revalidatePath("/admin/customers");
}

export async function removeAccess(accountId: string): Promise<void> {
  await requireAdmin();
  if (!id(accountId)) return;
  await revokeGrant(accountId);
  revalidatePath("/admin/customers");
}

/** What the customer's card shows besides the row: the people of their account and its subscriptions, newest first. */
export async function customerDetails(accountId: string): Promise<{ people: Person[]; subscriptions: Subscription[] }> {
  await requireAdmin();
  if (!id(accountId)) return { people: [], subscriptions: [] };
  const [people, subscriptions] = [await accountPeople(accountId), await subscriptionsOf(accountId)];
  // The photo is a long data address the card does not draw — keep it out of the answer.
  return { people: people.map((p) => ({ ...p, photo: null })), subscriptions };
}

// Messages from the site ------------------------------------------------------------------------------

const MESSAGE_STATUS = ["new", "in-work", "done"] as const;

/** The team moves a message: new → in work → done. */
export async function setMessageStatus(form: FormData): Promise<void> {
  await requireAdmin();
  const messageId = id(form.get("id"));
  const status = String(form.get("status") ?? "") as (typeof MESSAGE_STATUS)[number];
  if (!messageId || !MESSAGE_STATUS.includes(status)) return;
  await setRequestStatus(messageId, status);
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

// Settings --------------------------------------------------------------------------------------------

/** Apiway emails that may open this admin besides the owner. */
export async function saveTeam(form: FormData): Promise<void> {
  await requireAdmin();
  const admins = String(form.get("admins") ?? "").split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.includes("@"));
  await saveAuthSettings({ ...(await authSettings()), admins });
  revalidatePath("/admin/settings");
}

export async function connectGoogle(clientId: string, clientSecret: string): Promise<{ ok: true } | { ok: false; problem: GoogleKeysProblem }> {
  await requireAdmin();
  const r = await saveGoogleKeys(String(clientId ?? ""), String(clientSecret ?? ""));
  if (r.ok) revalidatePath("/admin/settings");
  return r;
}

export async function disconnectGoogle(): Promise<void> {
  await requireAdmin();
  await clearGoogleKeys();
  revalidatePath("/admin/settings");
}
