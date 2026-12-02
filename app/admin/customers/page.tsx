import { card, search as searchField } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { CustomersTable } from "@/components/saas-admin/CustomersTable";
import { plans } from "@/lib/app-billing/billing";
import { isAdmin } from "@/lib/saas-admin/access";
import { listUsers } from "@/lib/saas-admin/store";
import { t } from "@/lib/saas-admin/t";

/** The service's customers: search, plan, trial / past due, the customer's card, block, give access by hand, delete. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q ?? "";
  // Nothing is read for someone who is not the owner's team — the frame shows them one quiet line.
  const [users, all] = (await isAdmin()) ? [await listUsers(q), await plans()] : [[], []];
  const names = all.map((p) => ({ id: p.id, name: p.name }));
  return (
    <AdminOnly active="customers">
      <h1 className="sr-only">{t("Customers")}</h1>
      <form className="relative mb-4 max-w-[360px]" role="search">
        <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-app-ink-soft" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input name="q" defaultValue={q} placeholder={t("Search by email or name")} aria-label={t("Search by email or name")} className={searchField} />
      </form>
      {users.length ? (
        <CustomersTable users={users} plans={names} paidPlans={all.filter((p) => p.price.month > 0 || p.price.year > 0).map((p) => ({ id: p.id, name: p.name }))} locale={appConfig.locale || "en"} />
      ) : (
        <section className={card}>
          <p className="text-pretty text-[13px] text-app-ink-muted">{q ? t("Nobody found for «{q}».", { q }) : t("No customers yet — they appear here when someone signs up on your site.")}</p>
        </section>
      )}
    </AdminOnly>
  );
}
