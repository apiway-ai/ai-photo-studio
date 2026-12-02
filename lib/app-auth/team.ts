/**
 * The people of an account. An account is its owner (`accountId` = the owner's user id); the owner invites
 * others by email, and an invited person who signs in the usual way (a code or a password) lands in the
 * owner's account. Only the owner invites and removes. How many people fit is the plan's business — the
 * caller passes `mayAdd` (the SaaS cabinet: `checkLimit(accountId, "team.seats", used)` of app-billing).
 * Server only.
 */
import { one, query } from "@/lib/db";

import { sendInviteEmail } from "./email";
import { isEmail, normalizeEmail } from "./rules";
import type { AuthUser } from "./store";

export type Person = { id: string; email: string; name: string; role: "owner" | "member"; photo: string | null };
export type Invite = { id: string; email: string; createdAt: string };

/** The owner first, then the members in the order they joined. */
export async function accountPeople(accountId: string): Promise<Person[]> {
  const rows = await query<{ id: string; email: string; name: string; avatar: string | null; owner: boolean }>(
    `select id::text as id, email, name, avatar, (id = $1) as owner from auth_users
     where id = $1 or account_id = $1 order by (id = $1) desc, created_at`,
    [accountId],
  );
  return rows.map((r) => ({ id: r.id, email: r.email, name: r.name, role: r.owner ? "owner" : "member", photo: r.avatar }));
}

/** Invited, not signed in yet. */
export async function accountInvites(accountId: string): Promise<Invite[]> {
  const rows = await query<{ id: string; email: string; created_at: unknown }>("select id::text as id, email, created_at from auth_invites where account_id = $1 order by created_at", [accountId]);
  return rows.map((r) => ({ id: r.id, email: r.email, createdAt: new Date(String(r.created_at)).toISOString() }));
}

/** Seats taken: the owner, the members and the invitations still waiting (an invitation holds its seat). */
export async function seatsUsed(accountId: string): Promise<number> {
  const r = await one<{ n: string }>(
    `select ((select count(*) from auth_users where id = $1 or account_id = $1) + (select count(*) from auth_invites where account_id = $1))::text as n`,
    [accountId],
  );
  return Number(r?.n) || 1;
}

export type InviteProblem = "not-owner" | "bad-email" | "self" | "already-here" | "other-team" | "no-seats" | "not-sent";

/**
 * Invites by email. `mayAdd(used)` answers whether the plan has room for one more (`used` — seats taken now);
 * leave it out and there is no limit. The email is sent through Apiway like the sign-in codes.
 */
export async function inviteMember(owner: AuthUser, rawEmail: string, mayAdd?: (used: number) => Promise<boolean>): Promise<{ ok: true } | { ok: false; problem: InviteProblem }> {
  if (owner.role !== "owner") return { ok: false, problem: "not-owner" };
  const email = normalizeEmail(rawEmail);
  if (!isEmail(email)) return { ok: false, problem: "bad-email" };
  if (email === owner.email) return { ok: false, problem: "self" };
  const them = await one<{ id: string; account_id: string | null; team: string }>(
    "select id::text as id, account_id::text as account_id, (select count(*) from auth_users m where m.account_id = u.id)::text as team from auth_users u where email = $1",
    [email],
  );
  if (them?.account_id === owner.id) return { ok: false, problem: "already-here" };
  // Someone who already works in another account (or leads a team of their own) is not moved from under it.
  if (them && (them.account_id || Number(them.team) > 0)) return { ok: false, problem: "other-team" };
  if (await one("select 1 as x from auth_invites where account_id = $1 and email = $2", [owner.id, email])) return { ok: false, problem: "already-here" };
  if (mayAdd && !(await mayAdd(await seatsUsed(owner.id)))) return { ok: false, problem: "no-seats" };
  await query("insert into auth_invites (account_id, email, invited_by) values ($1, $2, $1) on conflict do nothing", [owner.id, email]);
  if (!(await sendInviteEmail(email, owner.name || owner.email))) {
    await query("delete from auth_invites where account_id = $1 and email = $2", [owner.id, email]);
    return { ok: false, problem: "not-sent" };
  }
  return { ok: true };
}

export async function cancelInvite(owner: AuthUser, inviteId: string): Promise<void> {
  if (owner.role !== "owner" || !/^\d+$/.test(inviteId)) return;
  await query("delete from auth_invites where id = $1 and account_id = $2", [inviteId, owner.id]);
}

/** The person leaves the account: they keep their sign-in and are back in an account of their own; the account's data stays. */
export async function removeMember(owner: AuthUser, memberId: string): Promise<void> {
  if (owner.role !== "owner" || !/^\d+$/.test(memberId) || memberId === owner.id) return;
  await query("update auth_users set account_id = null where id = $1 and account_id = $2", [memberId, owner.id]);
  await query("delete from auth_sessions where user_id = $1", [memberId]);
}

/**
 * Called on every sign-in: a waiting invitation takes the person into the inviter's account (the oldest one
 * wins). Someone already in a team, or leading one, stays where they are.
 * ponytail: an existing solo customer who accepts leaves their own account's data behind (it is theirs again
 * once they are removed) — offer a choice on sign-in if customers start asking.
 */
export async function acceptInvite(userId: string): Promise<void> {
  const me = await one<{ email: string; account_id: string | null; team: string }>(
    "select email, account_id::text as account_id, (select count(*) from auth_users m where m.account_id = u.id)::text as team from auth_users u where id = $1",
    [userId],
  );
  if (!me || me.account_id || Number(me.team) > 0) return;
  const invite = await one<{ account_id: string }>("select account_id::text as account_id from auth_invites where email = $1 and account_id <> $2 order by created_at limit 1", [me.email, userId]);
  if (!invite) return;
  await query("update auth_users set account_id = $2 where id = $1", [userId, invite.account_id]);
  await query("delete from auth_invites where email = $1", [me.email]);
}
