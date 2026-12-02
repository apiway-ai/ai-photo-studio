import { Clapperboard } from "lucide-react";

import type { NavItem } from "@/apiway-kit/design-system";

import { t } from "./t";

/** The Reel's item of the cabinet rail — `lib/saas/cabinet-nav.tsx` lists it. */
export const REEL_NAV: NavItem = { key: "reel", label: t("Reel"), href: "/app/reel", icon: <Clapperboard size={20} strokeWidth={1.75} /> };

/** A Reel takes 1 to this many shots — one short clip each. */
export const REEL_MAX_SHOTS = 10;
