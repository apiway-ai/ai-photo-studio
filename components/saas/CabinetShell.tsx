import { Settings, ShieldCheck, UserRound } from "lucide-react";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { AppShell, type BackLink, type NavItem } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import type { AppConfig } from "@/lib/app-config";
import { APP_NAME } from "@/lib/app";
import { t as tBase } from "@/lib/i18n";
import { isAdmin } from "@/lib/saas-admin/access";
import { currentUser } from "@/lib/app-auth/session";
import { CABINET_NAV, cabinetBadges } from "@/lib/saas/cabinet-nav";
import { t } from "@/lib/saas/t";

/** The cookie the Interface tab of the account page writes («dark» or nothing). */
export const THEME_COOKIE = "app_theme";

/**
 * The CUSTOMER's frame (/app): the product's own mark leading to /app — never the Apiway mark or the
 * owner's Apiway desktop (that is `components/Shell.tsx`, for the owner's /admin).
 *
 * The rail: the product's sections from `lib/saas/cabinet-nav.tsx` on top; below the divider always
 * «Settings» (the PRODUCT's own settings — /app/settings) and «Account» (the person: profile, billing,
 * people). The owner and their team also see «Admin»; a customer never does.
 */
export async function CabinetShell({ active, action, back, children }: { active: string; action?: ReactNode; back?: BackLink; children: ReactNode }) {
  const logo = (appConfig as AppConfig).brand?.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={(appConfig as AppConfig).brand?.logoUrl ?? ""} alt={APP_NAME} className="h-[27px] w-auto max-w-[96px] rounded-app-md object-contain" />
  ) : (
    <span className="flex h-[27px] w-[27px] items-center justify-center rounded-app-md bg-app-primary text-[13px] font-semibold text-app-primary-ink">{APP_NAME.trim().charAt(0).toUpperCase()}</span>
  );
  const fixed = new Set(["settings", "account", "admin"]);
  // Counts on the rail (new requests…) — the product gives them per account in lib/saas/cabinet-nav.tsx.
  const user = await currentUser().catch(() => null);
  const badges: Record<string, number> = user ? await cabinetBadges(user.accountId).catch(() => ({})) : {};
  const nav: NavItem[] = [
    ...CABINET_NAV.filter((item) => !fixed.has(item.key)).map((item) => (badges[item.key] ? { ...item, badge: badges[item.key] } : item)),
    { key: "settings", label: t("Settings"), href: "/app/settings", icon: <Settings size={20} strokeWidth={1.75} />, dividerBefore: true },
    { key: "account", label: t("Account"), href: "/app/account", icon: <UserRound size={20} strokeWidth={1.75} /> },
    ...((await isAdmin().catch(() => false)) ? [{ key: "admin", label: t("Admin"), href: "/admin", icon: <ShieldCheck size={20} strokeWidth={1.75} /> }] : []),
  ];
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <AppShell appName={APP_NAME} nav={nav} active={active} action={action} back={back} logo={logo} homeHref="/app" moreLabel={tBase("More")} theme={theme}>
      {children}
    </AppShell>
  );
}
