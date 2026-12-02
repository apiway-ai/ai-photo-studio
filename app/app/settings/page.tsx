import { card, pageTitle, panelTitle } from "@/apiway-kit/design-system";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { requireUser } from "@/lib/app-auth/session";
import { t } from "@/lib/saas/t";

/**
 * Settings of the PRODUCT — for the builder: everything the customer sets up about how the service works for
 * them goes HERE (a currency, working hours, a default stage, notifications), each group as its own card, saved
 * per account (`user.accountId`). Never on the Account page: that one is about the person — profile, billing,
 * usage, look, people — and is the same in every product.
 */
export default async function SettingsPage() {
  await requireUser("/app/settings");
  return (
    <CabinetShell active="settings">
      <h1 className={pageTitle}>{t("Settings")}</h1>
      <section className={card + " max-w-[720px] max-lg:mt-3"}>
        <h2 className={panelTitle}>{t("Settings")}</h2>
        <p className="mt-2 text-pretty text-[13px] text-app-ink-muted">{t("There is nothing to set up here yet. Your profile, plan and people are in Account.")}</p>
      </section>
    </CabinetShell>
  );
}
