/**
 * Whose data a request may touch — the ONE door every read and every change of records and board cards goes
 * through. This is the version for a service sold to clients: the scope is the signed-in customer's ACCOUNT
 * (everyone invited into it shares its data, nobody else sees it), limits and paid features come from the
 * plan's gates (plans.config.ts). Never take a scope from the browser — only from here.
 */
import { requireUser } from "@/lib/app-auth/session";
import { accountOf } from "@/lib/app-billing/billing";
import { canUseFeature, checkLimit, upgradeForFeature } from "@/lib/app-billing/gates";
import { BILLING_TAB } from "@/lib/app-billing/plans";

export type LimitCheck = { ok: boolean; used: number; limit: number | null; upgradeHref: string | null };
export type FeatureCheck = { ok: boolean; upgradeHref: string | null };

const upgrade = (planId: string | null | undefined) => `${BILLING_TAB}${planId ? `&upgrade=${encodeURIComponent(planId)}` : ""}`;

/** Who is asking → whose data: the customer's account. Redirects to sign-in when nobody is signed in. */
export async function dataScope(): Promise<string> {
  return accountOf(await requireUser());
}

/** Who is acting, as the account's people read it — the author of a comment. */
export async function actorName(): Promise<string> {
  const user = await requireUser();
  return user.name.trim() || user.email;
}

/** May one more be added on this account's plan? No `key` in the config = no limit. */
export async function limitCheck(key: string | undefined, used: number): Promise<LimitCheck> {
  if (!key) return { ok: true, used, limit: null, upgradeHref: null };
  const room = await checkLimit(await dataScope(), key, used);
  return { ok: room.ok, used: room.used, limit: room.limit, upgradeHref: room.ok ? null : upgrade(room.upgradeTo) };
}

/** Is a paid feature open on this account's plan? No `key` in the config = open for everyone. */
export async function featureCheck(key: string | undefined): Promise<FeatureCheck> {
  if (!key) return { ok: true, upgradeHref: null };
  const accountId = await dataScope();
  if (await canUseFeature(accountId, key)) return { ok: true, upgradeHref: null };
  return { ok: false, upgradeHref: upgrade((await upgradeForFeature(accountId, key))?.id) };
}
