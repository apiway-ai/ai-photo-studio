import { House } from "lucide-react";

import type { NavItem } from "@/apiway-kit/design-system";
import { t } from "@/lib/saas/t";
import { PHOTOSHOOT_NAV } from "@/lib/studio/nav";
import { REEL_NAV } from "@/lib/studio/reel";

/**
 * The PRODUCT's own sections of the customer cabinet (/app). Add an item here when you add a page of the
 * product. «Settings», «Account» and (for the owner's team) «Admin» are added below the divider by
 * `CabinetShell` itself — never list them here.
 */
export const CABINET_NAV: NavItem[] = [
  // `short` — a shorter name for the phone's tab bar when the full one does not fit («Homework» for «Homework to check»).
  { key: "home", label: t("Home"), href: "/app", icon: <House size={20} strokeWidth={1.75} /> },
  // The studio's own tools (the photoshoot and reel modules) — without them a customer finds no way to the product.
  PHOTOSHOOT_NAV,
  REEL_NAV,
];

/**
 * Counts on the rail's items for this account — rail key → number (0 = nothing): new requests, cards waiting
 * for a check. Read on every page of the cabinet, so keep it to one cheap query; a failure shows no counts.
 *
 *   return { requests: await countNewRequests(accountId) };
 */
export async function cabinetBadges(_accountId: string): Promise<Record<string, number>> {
  return {};
}
