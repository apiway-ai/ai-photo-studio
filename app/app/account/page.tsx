import Link from "next/link";

import { APP_THEME_HAS_DARK_SWITCH, btnGhost, btnRow, card, pageTitle, panelTitle, Tabs } from "@/apiway-kit/design-system";
import { EmailChange } from "@/components/app-auth/EmailChange";
import { PasswordChange } from "@/components/app-auth/PasswordChange";
import { ProfileName } from "@/components/app-auth/ProfileName";
import { ProfilePhoto } from "@/components/app-auth/ProfilePhoto";
import { TeamList } from "@/components/app-auth/TeamList";
import { BillingTab } from "@/components/app-billing/BillingTab";
import { PlanBar } from "@/components/app-billing/PlanBar";
import { UsageList } from "@/components/app-billing/UsageList";
import { CabinetShell, THEME_COOKIE } from "@/components/saas/CabinetShell";
import { DeleteAccount } from "@/components/saas/DeleteAccount";
import { appConfig } from "@/app.config";
import { signOut } from "@/lib/app-auth/actions";
import { requireUser } from "@/lib/app-auth/session";
import { photoOf } from "@/lib/app-auth/store";
import { accountInvites, accountPeople, seatsUsed } from "@/lib/app-auth/team";
import { limitOf } from "@/lib/app-billing/gates";
import { t } from "@/lib/saas/t";
import { cookies } from "next/headers";

import { cancelInvitation, invitePerson, removePerson } from "./actions";
import { ThemeSwitch } from "./ThemeSwitch";

const TABS = ["profile", "billing", "usage", "interface", "users"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { profile: "Profile", billing: "Billing", usage: "Usage", interface: "Interface", users: "Users" };
const BILLING = "/app/account?tab=billing";

type Search = { tab?: string; checkout?: string; billing?: string; upgrade?: string; feature?: string };

/**
 * Account — the same in every product; do NOT re-lay it out. Tabs (the tab is in the address: `?tab=billing`):
 * Profile · Billing · Usage · Interface · Users. The product adds only its own rows to Usage (through
 * `registerUsage` in lib/saas/usage.ts) — its own settings live on /app/settings, never here.
 */
export default async function AccountPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  // Old links (`/app/account?upgrade=pro`, the return from Stripe) land on Billing.
  const asked = TABS.find((x) => x === sp.tab);
  const tab: Tab = asked ?? (sp.upgrade || sp.checkout || sp.billing ? "billing" : "profile");
  const user = await requireUser(`/app/account?tab=${tab}`);

  return (
    <CabinetShell active="account">
      <h1 className={pageTitle}>{t("Account")}</h1>
      <div className="grid gap-5 max-lg:mt-3">
        <Tabs ariaLabel={t("Account")} active={tab} tabs={TABS.map((key) => ({ key, label: t(TAB_LABEL[key]), href: key === "profile" ? "/app/account" : `/app/account?tab=${key}` }))} />

        {tab === "profile" ? (
          <div className="grid max-w-[920px] gap-4">
            <section className={card + " grid gap-3"}>
              <h2 className={panelTitle}>{t("Plan")}</h2>
              <p className="break-all text-[13px] text-app-ink-muted">{user.email}</p>
              <PlanBar />
              <div>
                <Link href={BILLING} className="inline-flex min-h-8 items-center text-[13px] text-app-foreground underline underline-offset-2">{t("Plans and billing")}</Link>
              </div>
            </section>

            <section className={card + " grid gap-4"}>
              <h2 className={panelTitle}>{t("Personal information")}</h2>
              <ProfilePhoto photo={await photoOf(user.id)} name={user.name} email={user.email} />
              <EmailChange email={user.email} />
              <ProfileName name={user.name} />
            </section>

            <section className={card + " grid gap-3"}>
              <h2 className={panelTitle}>{user.hasPassword ? t("Change password") : t("Set a password")}</h2>
              <PasswordChange hasPassword={user.hasPassword} email={user.email} />
            </section>

            <section className={card + " grid gap-3"}>
              <h2 className={panelTitle}>{t("Session")}</h2>
              <form action={signOut}>
                <button type="submit" className={btnGhost + " w-full"}>{t("Log out")}</button>
              </form>
            </section>

            <DeleteAccount />
          </div>
        ) : null}

        {tab === "billing" ? <BillingTab /> : null}

        {tab === "usage" ? (
          <section className={card + " grid max-w-[920px] gap-4"}>
            {/* A plan's limit is never shown without the way to a bigger one. */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={panelTitle}>{t("Usage")}</h2>
              <Link href={BILLING} className={btnRow}>{t("Upgrade")}</Link>
            </div>
            <UsageList />
          </section>
        ) : null}

        {tab === "interface" ? (
          <section className={card + " grid max-w-[920px] gap-1"}>
            <h2 className={panelTitle}>{t("Interface")}</h2>
            {/* A look that is dark by nature has nothing to switch. */}
            {APP_THEME_HAS_DARK_SWITCH ? (
              <div className="flex items-center justify-between gap-4 border-b border-app-edge py-3">
                <div>
                  <p className="text-[14px] text-app-foreground">{t("Dark theme")}</p>
                  <p className="text-pretty text-[12px] text-app-ink-muted">{t("A dark look for the whole cabinet, in this browser.")}</p>
                </div>
                <ThemeSwitch dark={(await cookies()).get(THEME_COOKIE)?.value === "dark"} />
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="text-[14px] text-app-foreground">{t("Language")}</p>
                <p className="text-pretty text-[12px] text-app-ink-muted">{t("The service works in one language for now.")}</p>
              </div>
              <span className="whitespace-nowrap text-[13px] text-app-foreground">{languageName(appConfig.locale || "en")}</span>
            </div>
          </section>
        ) : null}

        {tab === "users" ? (
          <TeamList
            people={await accountPeople(user.accountId)}
            invites={await accountInvites(user.accountId)}
            meId={user.id}
            canManage={user.role === "owner"}
            // A product without a seats limit in its plans has none.
            seats={{ used: await seatsUsed(user.accountId), limit: await limitOf(user.accountId, "team.seats").catch(() => null) }}
            upgradeHref={BILLING}
            invite={invitePerson}
            remove={removePerson}
            cancel={cancelInvitation}
          />
        ) : null}
      </div>
    </CabinetShell>
  );
}

/** «Русский», «English» — the language's own name for itself. */
function languageName(locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: "language" }).of(locale.split("-")[0]) ?? locale;
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return locale;
  }
}
