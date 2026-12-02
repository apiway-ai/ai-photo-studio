# Subscriptions (app-billing)

Customers pay the OWNER's Stripe account by subscription (money never passes through Apiway). The owner connects
Stripe in the admin with ONE key (Plans → Payments → Connect); the app sets the rest up itself. Requires
`app-auth`. The plan belongs to the **account** (`user.accountId` — the owner's user id; someone who signed up
alone is their own account): every function here that takes an id means `accountOf(user)`.

## One place for the plans — `plans.config.ts`
`currency`, `trialDays`, `plans[]` (`id`, `name`, `blurb`, `features` — extra hand-written lines, may be left out;
the spec's «Plans» block gives them to the first plan: what every plan has — `price: { month, year }` in major
units, `highlight`, `hidden`) and `gates[]` (only what differs by plan). Order = rank: a later plan includes the earlier
ones. Three paid plans and a 14-day trial out of the box, no free plan. The owner renames plans and changes prices
in `/admin/plans` (saved over the file in `billing_plan_edits`). Never write a price in a text by hand — read it
from `plans()`.

## Gates — what each plan gives (`gates` in `plans.config.ts`, `lib/app-billing/gates`)
```ts
gates: [
  { key: "items",      kind: "limit",   label: "Items", main: true, byPlan: { starter: 100, pro: 1000, business: null } }, // null = unlimited
  { key: "team.seats", kind: "limit",   label: "Team members",      byPlan: { starter: 1, pro: 3, business: 10 } },
  { key: "export",     kind: "feature", label: "Export to a table", minPlan: "pro" },                                      // from this plan up
]
```
```ts
import { requireFeature, canUseFeature, checkLimit, checkLimitNow, limitOf, registerUsage } from "@/lib/app-billing/gates";
const { user, accountId } = await requireFeature("export");        // page AND first line of the server action
if (await canUseFeature(accountId, "export")) { … }                // for drawing, no redirect
const room = await checkLimit(accountId, "items", used);           // { ok, used, limit, upgradeTo } — before adding one more
registerUsage("items", (accountId) => countItems(accountId));      // once, in lib/saas/usage.ts — feeds Usage, the bar, checkLimitNow
```
- An account with no subscription yet, and one on a trial, gets the FIRST plan's gates.
- The owner moves a feature to another plan / changes a number in `/admin/plans` → «Features by plan»
  (`billing_gate_edits`, wins over the file). A feature on no plan is closed for everyone.
- `gateMatrix()` — the feature × plan table; `planFeatureLines(planId)` — a plan's «what's included», derived
  ("Everything in Starter", every limit, the features the plan adds) + the plan's own `features`. The pricing page,
  the cabinet's plan cards, the admin and the Stripe product all show these — never a hand-typed list.
- `usageOf(accountId)` — every limit with its current use. `team.seats` is counted by app-auth unless the product
  registers its own counter.
- `requirePlan` / `canUse` (billing.ts) stay for older apps; new code names the FEATURE, never the plan.

## Components (`@/components/app-billing/*`) — place them, do not rebuild them
- `<BillingTab />` — the whole Billing tab of the account page: «You are on the X plan» / when it renews, the
  plans three in a row, the current one outlined with its usage and next renewal, one button to change the plan,
  cancel with a confirmation that names the date, month / year, «Payment and invoices» (Stripe's portal).
- `<PlanBar />` — plan name + the main limit's bar (the «Plan» card on the Profile tab).
- `<UsageList />` — the Usage tab's rows.
- `<UpgradeHint feature="export" />` / `<UpgradeHint limit="items" />` — «Available on the {plan} plan» + Upgrade,
  in the place of what the plan does not give; draws nothing while the plan has it.
- `<ComparisonTable />` — feature × plan for the site's pricing page.
- `UsageBar` — the bar itself. `PlanPicker` — the older plan list, kept for apps that use it.
All load their own data on the server. The Billing tab's address is `BILLING_TAB` (`/app/account?tab=billing`):
every upgrade link and every return from Stripe lands there (`&upgrade=<planId>` marks the plan that is needed).

## Changing the plan
- No subscription yet → `/billing/checkout?plan=<id>&interval=month|year` (Stripe Checkout; not signed in →
  /login first). The trial (`trialDays`) only for an account that never subscribed.
- Already paying (`changePlan`, the Billing tab's buttons): **Upgrade** — at once, the difference for the rest of
  the paid period is charged now (a declined card changes nothing); **Downgrade** — from the next period (a Stripe
  subscription schedule; `next_plan_id` shows it until then); month → year counts as an upgrade. On a trial every
  change is at once and free. **Cancel** — at the end of the paid period, can be taken back («Keep my plan»).
- Payments not connected, the app on Apiway (preview or published): **Apiway test payments**
  (`lib/app-billing/apiway-test.ts`). Every plan button — the owner's and a customer's — leads to Apiway's test
  payment page (SDK `billing.test`): the plan, the price, «Test mode», Pay. No card is charged, no money moves. Back
  at `/billing/checkout?apiway_test=<id>` the payment is read from Apiway and the plan switches on for one period
  («Test payment — no money moved»). Plans, limits and gates work as with Stripe. Connecting Stripe ends this mode.
- Payments not connected, on a laptop: the app's OWNER switches plans without paying — a manual grant, marked «Test
  switch — no payment» — to click through what each plan gives. A customer sees «Payments are not set up yet».
  (`ownerTesting()`.)
- Only the account's owner changes the plan; an invited member sees it.

## Stripe
- **Connect** (`lib/app-billing/setup.ts`): the key is checked with Stripe at once (a wrong one is refused with a
  plain reason), kept in the app's own database (`billing_settings`, read only by this module's server code, never
  sent to a browser — the admin shows its last 4 characters), and then: a product per plan (name, line, «what's
  included») with a price per month and per year; the **webhook** with the events below (its signing secret is
  kept); the **customer portal** configured for these plans (switch, cancel at period end, card, invoices). The
  result is a report: Products · Prices · Payment notifications · Customers' payment page.
- `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` in the environment, when set, win over the stored ones.
- **Sync by itself**: saving a plan or the features table in the admin runs the same set-up again. «Check and
  repair» does it by hand. A changed price is a NEW Stripe price; the old one is archived (`active = false`) and
  stays in `billing_prices`, so those who pay it keep their plan and their price.
- The webhook's address is the PUBLISHED app's (`publishedUrl()`); on a laptop Stripe cannot reach the app — the
  report says so and the rest is still set up; press «Check and repair» after publishing.
- `/billing/portal` — Stripe's customer portal with the configuration made on Connect.
- `/webhooks/stripe` — signature checked (the stored secret or the environment's), each event handled once
  (`billing_events`), a failed one answers 500 so Stripe retries. Every event re-reads the subscription from
  Stripe. Events: `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`.
- **Test mode by default.** A `sk_test_` key = test (card 4242 4242 4242 4242). A live key takes real money only
  after the owner turns on «Take real payments» (a separate, confirmed step).

## Rules (lessons Apiway paid for)
1. **Never compare plan names or ids by hand** and never put a plan's name into a feature's code: ask
   `requireFeature("key")` / `checkLimit(accountId, "key", used)`. Every paid feature and every limit is a line in
   `gates`.
2. **A plan is found by the Stripe price id**, never by the product's name or the amount.
3. **Check before the action**: `requireFeature` / `checkLimit` at the top of the server action, before the work —
   not after, not only on the page (actions are public endpoints).
4. **A limit is never named without the way out**: next to «the limit is reached» stands the Upgrade button
   (`UpgradeHint` does both).
5. **The webhook is idempotent** and is the source of truth; the success page only speeds it up.
6. The Stripe key is never printed, logged or sent to the browser; card data never passes through the app —
   Checkout and the portal are Stripe's pages.
7. Deleting an account cancels its subscription first (`cancelSubscriptionsOf(accountId)`).
8. Scope everything by the account (`accountOf(user)`), never by `user.id`.

## Tables
Migration 210: `billing_customers`, `billing_subscriptions` (Stripe's + manual grants `manual:<account>`),
`billing_prices`, `billing_plan_edits`, `billing_events`, `billing_settings` (`allow_live`).
Migration 211: `billing_gate_edits`; `billing_settings` + the Stripe connection (key, account, webhook id / address
/ secret, portal configuration, the last report); `billing_prices.active`; `billing_subscriptions.next_plan_id`.

## Env
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — optional: the owner connects Stripe in the admin; when set, they win.

## Tests
Pure rules: `lib/code-apps/saas-kit.test.ts` (prices, rank, webhook) and `lib/code-apps/saas-gates.test.ts` (gates,
what Connect asks Stripe for, upgrade / downgrade) in Apiway.

## Without its keys

No `STRIPE_SECRET_KEY` → "Payments are not set up yet" on the page and the test switch; nothing crashes.
