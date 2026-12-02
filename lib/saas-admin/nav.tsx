/**
 * The admin's rail — written HERE, in this order, and nowhere else. Nothing from a shared module (links with
 * other apps, forms…) gets into it by itself: the admin is about running the service — customers, money, the
 * landing, settings. A page of the product's own data goes into the customer's cabinet, not here.
 */
import { CreditCard, Inbox, Layers, LayoutDashboard, PanelsTopLeft, Settings, Users } from "lucide-react";

import type { NavItem } from "@/apiway-kit/design-system";

import { t } from "./t";

const icon = { size: 20, strokeWidth: 1.75 } as const;

/** `messages` — the site has a contact form, so there is something to read (see `hasSiteMessages`). */
export function adminNav({ messages }: { messages: boolean }): NavItem[] {
  return [
    { key: "overview", label: t("Overview"), href: "/admin", icon: <LayoutDashboard {...icon} /> },
    { key: "customers", label: t("Customers"), href: "/admin/customers", icon: <Users {...icon} /> },
    { key: "subscriptions", label: t("Subscriptions"), href: "/admin/subscriptions", icon: <CreditCard {...icon} /> },
    { key: "plans", label: t("Plans"), href: "/admin/plans", icon: <Layers {...icon} /> },
    ...(messages ? [{ key: "messages", label: t("Messages from the site"), href: "/admin/messages", icon: <Inbox {...icon} /> }] : []),
    { key: "landing", label: t("Landing"), href: "/admin/landing", icon: <PanelsTopLeft {...icon} /> },
    { key: "settings", label: t("Settings"), href: "/admin/settings", icon: <Settings {...icon} />, dividerBefore: true },
  ];
}
