import type { ReactNode } from "react";

import { AppShell, card, type BackLink } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import type { AppConfig } from "@/lib/app-config";
import { APP_NAME } from "@/lib/app";
import { t as tBase } from "@/lib/i18n";
import { isAdmin } from "@/lib/saas-admin/access";
import { hasSiteMessages } from "@/lib/saas-admin/landing";
import { adminNav } from "@/lib/saas-admin/nav";
import { t } from "@/lib/saas-admin/t";
import { rememberViewer, viewer } from "@/lib/viewer";

/**
 * The frame of the owner's admin — every page under /admin renders inside it: `<AdminOnly active="customers">`.
 * It never looks like the customer's cabinet: a dark bar across the top with the PRODUCT's own mark and name
 * (never Apiway's), the badge «Admin», «Only you and your team see this» and the way to the cabinet; a dark
 * rail; the breadcrumb starts with «Admin». Anyone who is not the owner's team gets one quiet line.
 */
export async function AdminOnly({ active, action, back, children }: { active: string; action?: ReactNode; back?: BackLink; children: ReactNode }) {
  const allowed = await isAdmin();
  if (allowed) await rememberViewer(await viewer());
  const name = (appConfig as AppConfig).brand?.name || APP_NAME;
  const logo = (appConfig as AppConfig).brand?.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={(appConfig as AppConfig).brand?.logoUrl ?? ""} alt="" className="h-[27px] w-auto max-w-[96px] rounded-app-md object-contain" />
  ) : (
    // The bar is dark, so the letter sits on the bar's own ink.
    <span className="flex h-[27px] w-[27px] items-center justify-center rounded-app-md bg-app-admin-ink text-[13px] font-semibold text-app-admin">{name.trim().charAt(0).toUpperCase()}</span>
  );
  return (
    <AppShell
      appName={name}
      nav={allowed ? adminNav({ messages: await hasSiteMessages() }) : []}
      active={active}
      action={allowed ? action : undefined}
      back={allowed ? back : undefined}
      logo={logo}
      homeHref="/admin"
      moreLabel={tBase("More")}
      admin={{ label: t("Admin"), note: t("Only you and your team see this"), cabinetHref: "/app", cabinetLabel: t("Open the cabinet as a customer") }}
    >
      {allowed ? (
        children
      ) : (
        <section className={card}>
          <p className="text-pretty text-[13px]">{t("Only the owner's team sees this. Open the app from Apiway (App Factory → the app → Open).")}</p>
        </section>
      )}
    </AppShell>
  );
}
