import { appConfig } from "@/app.config";
import { gateMatrix } from "@/lib/app-billing/gates";
import { formatPrice, UNLIMITED } from "@/lib/app-billing/plans";
import { t } from "@/lib/app-billing/t";
import { plansConfig } from "@/plans.config";

/**
 * Feature × plan — for the site's pricing page, under the plan cards. The same list the code checks and the owner
 * edits in the admin, so the page cannot promise what a plan does not give. Styled by the site's own variables
 * (`--s-*`), with plain fallbacks, so it also reads inside the cabinet. Draws nothing without gates.
 */
export async function ComparisonTable({ className }: { className?: string }) {
  const { plans, rows } = await gateMatrix();
  if (!rows.length || !plans.length) return null;
  const line = "border-[color:var(--s-border,rgba(0,0,0,0.1))]";
  return (
    <div className={"overflow-hidden rounded-[var(--s-radius,20px)] border bg-[var(--s-surface,#fff)] " + line + " " + (className ?? "")}>
      <table className="w-full table-fixed text-left text-[14px] max-sm:text-[12px]">
        <caption className="sr-only">{t("Plans compared")}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[34%] px-4 py-4 align-bottom font-normal opacity-70 max-sm:px-2.5">{t("What is included")}</th>
            {plans.map((p) => (
              <th key={p.id} scope="col" className="px-2 py-4 text-center align-bottom max-sm:px-1">
                <span className="block break-words font-semibold">{p.name}</span>
                <span className="block whitespace-nowrap font-normal opacity-70">
                  {formatPrice(p.price.month, plansConfig.currency, appConfig.locale)} {t("/ month")}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={"border-t " + line}>
              <th scope="row" className="break-words px-4 py-3 font-normal max-sm:px-2.5">{r.label}</th>
              {r.cells.map((c, i) => (
                <td key={plans[i].id} className="px-2 py-3 text-center max-sm:px-1">
                  {c === true ? (
                    <svg className="mx-auto" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={t("Included")}>
                      <path d="M4 10l4 4 8-8" />
                    </svg>
                  ) : c === false ? (
                    <span className="opacity-40" role="img" aria-label={t("Not included")}>—</span>
                  ) : c === UNLIMITED ? (
                    <span className="whitespace-nowrap" title={t("Unlimited")}>{UNLIMITED}</span>
                  ) : (
                    new Intl.NumberFormat(appConfig.locale || "en").format(Number(c))
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
