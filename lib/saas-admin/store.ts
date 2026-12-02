/** The admin's reads. Server only. */
import { one, query } from "@/lib/db";

export type AdminUser = {
  id: string;
  /** The account this person works in (its owner's id) — the plan belongs to it. */
  accountId: string;
  role: "owner" | "member";
  email: string;
  name: string;
  blocked: boolean;
  lastMethod: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  planId: string | null;
  status: string | null;
  source: string | null;
};

type UserRow = { id: string; account_id: string; email: string; name: string; blocked: boolean; last_method: string | null; last_login_at: unknown; created_at: unknown; plan_id: string | null; status: string | null; source: string | null };

const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);

/** A person with the plan of the ACCOUNT they work in (an invited member shows the owner's plan). */
const USERS = `select u.id::text as id, coalesce(u.account_id, u.id)::text as account_id, u.email, u.name, u.blocked, u.last_method, u.last_login_at, u.created_at, s.plan_id, s.status, s.source
  from auth_users u
  left join lateral (
    select plan_id, status, source from billing_subscriptions b
    where b.user_id = coalesce(u.account_id, u.id) and b.status in ('active', 'trialing', 'past_due')
    order by b.created_at desc limit 1
  ) s on true`;

const toUser = (r: UserRow): AdminUser => ({
  id: r.id,
  accountId: r.account_id,
  role: r.account_id === r.id ? "owner" : "member",
  email: r.email,
  name: r.name,
  blocked: !!r.blocked,
  lastMethod: r.last_method,
  lastLoginAt: iso(r.last_login_at),
  createdAt: iso(r.created_at) ?? "",
  planId: r.plan_id,
  status: r.status,
  source: r.source,
});

export async function listUsers(search: string, limit = 300): Promise<AdminUser[]> {
  const q = search.trim() ? `%${search.trim().replace(/[%_\\]/g, (c) => "\\" + c)}%` : "";
  const rows = await query<UserRow>(`${USERS} where ($1 = '' or u.email ilike $1 or u.name ilike $1) order by u.created_at desc limit $2`, [q, limit]);
  return rows.map(toUser);
}

/** user id → email, for the subscriptions list. */
export async function emailsById(): Promise<Map<string, string>> {
  const rows = await query<{ id: string; email: string }>("select id::text as id, email from auth_users");
  return new Map(rows.map((r) => [r.id, r.email]));
}

/** Customers = accounts (a team of five is one customer); people = everyone who can sign in. */
export async function customerCounts(): Promise<{ customers: number; people: number; new30: number }> {
  const r = await one<{ customers: string; people: string; new30: string }>(
    `select count(*) filter (where account_id is null or account_id = id)::text as customers,
            count(*)::text as people,
            count(*) filter (where (account_id is null or account_id = id) and created_at > now() - interval '30 days')::text as new30
     from auth_users`,
  );
  return { customers: Number(r?.customers) || 0, people: Number(r?.people) || 0, new30: Number(r?.new30) || 0 };
}

/** Messages from the site's form that nobody has taken yet. Examples are never counted. */
export async function newMessagesCount(): Promise<number> {
  // The table is site-core's; an app without it simply has no messages.
  const r = await one<{ n: string }>("select count(*)::text as n from site_requests where status = 'new' and not is_example").catch(() => null);
  return Number(r?.n) || 0;
}
