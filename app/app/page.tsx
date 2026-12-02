import { card, pageTitle, panelTitle } from "@/apiway-kit/design-system";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { planOf, plans } from "@/lib/app-billing/billing";
import { requireUser } from "@/lib/app-auth/session";
import { t } from "@/lib/saas/t";

/**
 * The product itself — EMPTY on purpose: the agent builds the person's product here (SETUP.md → Order of work).
 * A paid part:  const { user, accountId } = await requireFeature("export");  (lib/app-billing/gates — the feature
 * is named, never the plan; which plan gives it is a line of `gates` in plans.config.ts)
 */
export default async function CabinetHome() {
  const user = await requireUser("/app");
  const [planId, all] = [await planOf(user.accountId), await plans()];
  const plan = all.find((p) => p.id === planId);
  return (
    <CabinetShell active="home">
      <h1 className={pageTitle}>{t("Home")}</h1>
      <section className={card + " max-w-[720px] max-lg:mt-3"}>
        <h2 className={panelTitle}>{t("Your feature lives here")}</h2>
        <p className="mt-2 text-pretty text-[13px] text-app-ink-muted">
          {t("This is the page your customers see after signing in. Ask your agent to build the product here — sign-in, payments and the admin already work.")}
        </p>
        {plan ? <p className="mt-3 text-[13px]">{t("Your plan: {plan}", { plan: plan.name })}</p> : null}
      </section>
    </CabinetShell>
  );
}
