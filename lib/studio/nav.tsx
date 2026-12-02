import { Camera } from "lucide-react";

import type { NavItem } from "@/apiway-kit/design-system";

import { t } from "./t";

/** The photoshoot's item of the cabinet rail — `lib/saas/cabinet-nav.tsx` lists it. */
export const PHOTOSHOOT_NAV: NavItem = { key: "photoshoot", label: t("Photoshoot"), href: "/app/photoshoot", icon: <Camera size={20} strokeWidth={1.75} /> };
