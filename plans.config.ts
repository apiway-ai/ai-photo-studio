// The ONE place the plans are defined: the pricing page, the cabinet, Stripe prices and the code's checks all
// read it. Order = rank (a later plan includes the earlier ones). Prices in major units of `currency`. The owner
// renames plans, changes prices and moves features between plans in the admin without code; Stripe prices are
// created from here by themselves. Never rename an `id` customers already pay for.
import type { PlansConfig } from "@/lib/app-billing/plans";

// Three paid plans out of the box — $20 / $40 / $60 a month (owner, 2026-10-02: «сразу сделать 3 тарифа 20-40-60
// баксов» — the person gets a working pricing page, not an empty setting). No free plan: the 14-day trial is the
// free way in, and an account without a subscription yet gets the first plan's gates. Names, prices and gates are
// defaults: the builder rewrites them for the product from the spec's «Plans» table.
export const plansConfig: PlansConfig = {
  currency: "USD",
  trialDays: 14,
  plans: [
    { id: "starter", name: "Starter", blurb: "To start: the core of the service.", features: ["Email support"], price: { month: 20, year: 200 } },
    { id: "pro", name: "Pro", blurb: "For someone who uses it every day.", features: ["Priority support"], price: { month: 40, year: 400 }, highlight: true },
    { id: "business", name: "Business", blurb: "For a team.", features: [], price: { month: 60, year: 600 } },
  ],
  // What each plan GIVES — data, not code. A feature's code asks `requireFeature("export")` /
  // `checkLimit(accountId, "items", used)` (lib/app-billing/gates), never `requirePlan("pro")`. The «what's
  // included» lines of the pricing page and of the cabinet are derived from this list — `features` above are
  // only extra hand-written lines. Rule of the split: the main path is in the first plan; the main unit's limit
  // grows with the plan; exports, automations and integrations open from the middle one; the team from the top.
  gates: [
    // A limit in the product's own unit. `null` = unlimited. `main` — the one shown as the bar in the «Plan» card.
    { key: "items", kind: "limit", label: "Items", main: true, byPlan: { starter: 100, pro: 1000, business: null } },
    // People in the account (app-auth counts them: members + invitations still waiting).
    { key: "team.seats", kind: "limit", label: "Team members", byPlan: { starter: 1, pro: 3, business: 10 } },
    // A feature that opens from some plan up (by rank).
    { key: "export", kind: "feature", label: "Export to a table", minPlan: "pro" },
  ],
};
