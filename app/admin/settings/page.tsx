import { headers } from "next/headers";

import { btnCard, card, dialogLabel, panelTitle, textarea } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import type { AppConfig } from "@/lib/app-config";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { GoogleKeys } from "@/components/saas-admin/GoogleKeys";
import { APP_NAME } from "@/lib/app";
import { authSettings } from "@/lib/app-auth/store";
import { appUrl, publishedUrl } from "@/lib/app-url";
import { isAdmin } from "@/lib/saas-admin/access";
import { saveTeam } from "@/lib/saas-admin/actions";
import { googleKeysState } from "@/lib/saas-admin/google-keys";
import { t } from "@/lib/saas-admin/t";

function Row({ label, children, hint }: { label: string; children: React.ReactNode; hint: string }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-t border-app-rule py-3 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[180px_minmax(0,1fr)]">
      <p className="text-[13px] text-app-ink-muted">{label}</p>
      <div className="min-w-0">
        <div className="text-[14px] text-app-foreground [overflow-wrap:anywhere]">{children}</div>
        <p className="mt-0.5 text-pretty text-[12px] text-app-ink-muted">{hint}</p>
      </div>
    </div>
  );
}

/**
 * The admin's settings — what the owner changes rarely: who else may open the admin, the «Continue with Google»
 * button (its keys are typed right here), and what the product is called. Sign-in by a code and by a password
 * are always on, so there are no switches for them.
 */
export default async function SettingsPage() {
  if (!(await isAdmin())) return <AdminOnly active="settings">{null}</AdminOnly>;
  const [auth, google] = [await authSettings(), await googleKeysState()];
  // Google needs the exact address of every copy of the app that people sign in to: the published one and this one.
  const here = appUrl() || `http://${(await headers()).get("host") ?? "localhost:3000"}`;
  const redirects = [...new Set([publishedUrl() || here, here])].map((o) => `${o}/login/google/callback`);
  const brand = (appConfig as AppConfig).brand;
  return (
    <AdminOnly active="settings">
      <h1 className="sr-only">{t("Settings")}</h1>
      <div className="grid max-w-[920px] gap-4">
        <section className={card}>
          <h2 className={panelTitle}>{t("Team")}</h2>
          <form action={saveTeam} className="mt-2 grid gap-3">
            <label className="text-pretty text-[13px] text-app-ink-muted" htmlFor="admins">
              {t("Who else may open this admin. Type the emails your people use in Apiway, one per line. You, the owner, always can.")}
            </label>
            <textarea id="admins" name="admins" defaultValue={auth.admins.join("\n")} placeholder="anna@example.com" className={textarea + " max-w-[480px] max-sm:text-[16px]"} />
            <div>
              <button type="submit" className={btnCard}>{t("Save")}</button>
            </div>
          </form>
        </section>

        <GoogleKeys state={google} redirects={redirects} />

        <section className={card}>
          <h2 className={panelTitle}>{t("Product")}</h2>
          <div className="mt-3">
            <Row label={t("Name")} hint={t("Shown on the site, in the cabinet and in letters. To rename the service, ask the builder of the app — one message is enough.")}>
              {brand?.name || APP_NAME}
            </Row>
            <Row label={t("Logo")} hint={t("Taken from your brand in Apiway (Company Branding). Change it there and ask the builder to refresh the app.")}>
              {brand?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.logoUrl} alt="" className="h-8 w-auto max-w-[160px] rounded-app-md object-contain" />
              ) : (
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-[27px] w-[27px] items-center justify-center rounded-app-md bg-app-primary text-[13px] font-semibold text-app-primary-ink">{(brand?.name || APP_NAME).trim().charAt(0).toUpperCase()}</span>
                  <span className="text-[13px] text-app-ink-muted">{t("No logo yet — the first letter stands in.")}</span>
                </span>
              )}
            </Row>
            <Row label={t("Letters come from")} hint={t("Sign-in codes and invitations go out through Apiway, signed with the service's name. The address is your sending address in Apiway's Email Marketing — it is changed there.")}>
              {brand?.name || APP_NAME}
            </Row>
          </div>
        </section>

        <p className="px-1 text-pretty text-[13px] text-app-ink-muted">{t("Links with your other Apiway apps (a CRM, a bot) are set up in Apiway: App Factory → this app.")}</p>
      </div>
    </AdminOnly>
  );
}
