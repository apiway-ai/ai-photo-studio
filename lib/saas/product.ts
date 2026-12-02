/**
 * The product's site data — `product` in site.config.ts (shape: `Product` in lib/site-core/schema.ts; the spec's
 * «Site» block is pasted there as is) — and what the site's pages derive from it. Server only.
 */
import { appConfig } from "@/app.config";
import { ctxFor, type Ctx } from "@/components/site-core/bits";
import { gateMatrix } from "@/lib/app-billing/gates";
import { UNLIMITED } from "@/lib/app-billing/plans";
import { buildRoutes } from "@/lib/site-core/routes";
import type { Product, ProductFeature } from "@/lib/site-core/schema";
import { site } from "@/lib/site-core/site";
import { t } from "@/lib/saas/site-t";

export type { Product, ProductFeature };

/** Where every «Start free» leads: sign-up, then the cabinet with example data (a signed-in customer goes straight in). */
export const SIGN_UP = "/login?mode=signup&next=/app";

export const product = (): Product | null => site().config.product ?? null;
export const featurePath = (f: ProductFeature): string => `/product/${f.slug}`;
/** A feature not written by the marketer yet still has a name: its menu words. */
export const headlineOf = (f: ProductFeature): string => f.headline.trim() || f.menu;

/** The site's context of one of the product's own pages (routes.ts lists them): "pricing", "contacts", "feature:<slug>". */
export function pageCtx(key: string): Ctx | null {
  const page = buildRoutes(site().config).find((p) => p.key === key);
  return page ? ctxFor(page) : null;
}

/**
 * On which plan a feature is available — read from the plan matrix (plans.config.ts → gates, with the owner's edits),
 * never typed into a text: «Included in every plan», «Available from the Pro plan», or a limit's numbers per plan.
 */
export async function planNote(gate: string | undefined): Promise<string | null> {
  if (!gate) return null;
  try {
    const { plans, rows } = await gateMatrix();
    const row = rows.find((r) => r.key === gate);
    if (!row || !plans.length) return null;
    if (row.kind === "feature") {
      const i = row.cells.findIndex((c) => c === true);
      return i < 0 ? null : i === 0 ? t("Included in every plan") : t("Available from the {plan} plan", { plan: plans[i].name });
    }
    const number = new Intl.NumberFormat(appConfig.locale || "en");
    return `${row.label}: ` + plans.map((p, i) => `${p.name} — ${row.cells[i] === UNLIMITED ? t("unlimited") : number.format(Number(row.cells[i]))}`).join(" · ");
  } catch {
    // The plans cannot be read right now — the page stands without the line.
    return null;
  }
}
