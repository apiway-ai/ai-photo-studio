"use server";

import { cookies } from "next/headers";

import { THEME_COOKIE } from "@/components/saas/CabinetShell";
import { requireUser } from "@/lib/app-auth/session";
import { cancelInvite, inviteMember, removeMember, type InviteProblem } from "@/lib/app-auth/team";
import { checkLimit } from "@/lib/app-billing/gates";

const USERS = "/app/account?tab=users";

/** Account → Users → «Invite»: the plan's seats are checked first (`team.seats` in plans.config.ts → gates). */
export async function invitePerson(email: string): Promise<{ ok: true } | { ok: false; problem: InviteProblem }> {
  const user = await requireUser(USERS);
  // A product without a seats limit in its plans simply has none.
  return inviteMember(user, email, async (used) => (await checkLimit(user.accountId, "team.seats", used).catch(() => ({ ok: true }))).ok);
}

export async function removePerson(memberId: string): Promise<void> {
  await removeMember(await requireUser(USERS), memberId);
}

export async function cancelInvitation(inviteId: string): Promise<void> {
  await cancelInvite(await requireUser(USERS), inviteId);
}

/** Account → Interface → the dark look, remembered in this browser for a year. */
export async function setDarkTheme(dark: boolean): Promise<void> {
  await requireUser("/app/account?tab=interface");
  const jar = await cookies();
  if (dark) jar.set(THEME_COOKIE, "dark", { path: "/", maxAge: 365 * 86_400, sameSite: "lax" });
  else jar.delete(THEME_COOKIE);
}
