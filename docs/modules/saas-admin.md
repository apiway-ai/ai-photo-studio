# SaaS admin (saas-admin)

The owner's back office INSIDE the SaaS app: «here I, the owner of the service, see my customers». Opened only by
the owner's team signed in through Apiway (the gate passes who they are, `lib/viewer.ts`): the owner, plus the
Apiway emails listed in Settings → Team. Customers of the SaaS never see it — they have `/app`. Requires
`app-auth`, `app-billing` and `site-core`.

## It never looks like the customer's cabinet
Every admin page renders inside `<AdminOnly active="…">` (`components/saas-admin/AdminOnly.tsx`). It passes
`admin` to `AppShell`: a dark bar across the top with the PRODUCT's own mark and name (never Apiway's), the badge
«Admin», «Only you and your team see this» and the button «Open the cabinet as a customer»; a dark rail; the
breadcrumb starts with «Admin». The way in from the cabinet: `CabinetShell` shows «Admin» in its rail only when
`canSeeAdmin()` (`lib/saas-admin/access.ts`) is true — a customer never sees it.

## The rail — written in ONE place, in this order
`lib/saas-admin/nav.tsx` → `adminNav()`: Overview · Customers · Subscriptions · Plans · Messages from the site ·
Landing · Settings (a gear below the divider). **Nothing from a shared module gets into this rail by itself** —
the admin does not use the generated `lib/nav.tsx`. A section of the PRODUCT's own data goes into the customer's
cabinet (`lib/saas/cabinet-nav.tsx`), never here; the admin is only about running the service.

## Pages
- `/admin` — **Overview** (`components/saas-admin/OverviewPage.tsx`; the route file is the kit's template
  `app/admin/page.tsx`, which re-exports it — it stands in place of site-core's `/admin`). Numbers: customers
  (accounts — a team of five is one customer), paying, on trial, revenue per month, new in 30 days, cancelled in
  30 days, new messages from the site. **Before launch** (`lib/saas-admin/launch.ts`): payments connected (not
  connected / test / real), Stripe tells the app about payments, a test payment went through and the plan turned
  on, cancelling works, the landing is ready, the own domain, the address letters come from — each with a plain
  status and one link. The latest customers.
- `/admin/customers` — search by email or name, plan, trial / past due / given by hand, blocked. The table takes
  the whole width and wraps long values. A row opens the customer's card (the wide dialog): the people of their
  account and its subscriptions; block / unblock, give access by hand (plan + optional end date → a
  `manual:<account>` subscription — the whole team gets it), remove it, delete the account (a running Stripe
  subscription is cancelled first). `/admin/users` redirects here.
- `/admin/subscriptions` — revenue per month (yearly counts 1/12; trials not counted), paying, on trial, new and
  cancelled in 30 days, and every subscription.
- `/admin/plans` — **Payments**: connect Stripe with one secret key (steps and links are on the page; the key is
  checked at once and kept in the app's database — only its last 4 characters are shown), then a report —
  Products · Prices · Payment notifications · Customers' payment page — each with a tick or a plain reason and
  «Open in Stripe»; «Check and repair»; «Take real payments» for a live key (confirmed). **Your plans**: name,
  short line, price per month / year, extra lines, hidden — saving sends the change to Stripe (a new price is a
  new Stripe price; the form says how many customers pay the plan now — they keep their price). **Features by
  plan**: a tick per feature (the plan it starts from) and a number per limit (empty = unlimited); the pricing
  page and the cabinet follow. Its actions: `app/admin/plans/actions.ts`; its parts:
  `components/saas-admin/StripeControls.tsx`, `PlansEditor.tsx`, `PlansGateTable.tsx`.
- `/admin/messages` — **Messages from the site**: what visitors sent through the site's contact form (site-core's
  `site_requests`), with new → in work → answered. In the rail only when some page of the site shows the form or
  a real message exists (`hasSiteMessages()`); example rows are never shown or counted.
- `/admin/landing` — the site: «Ready to publish / Before publishing» (site-core's `publishChecks`, said in the
  owner's language by `lib/saas-admin/landing.ts` — translated by the check's code, sections by human names,
  never `hero` / `cta`) and «Your own content: N%» per section.
- `/admin/settings` — **Team** (Apiway emails that may open the admin), **Sign-in with Google** (the two keys are
  typed right here, with the steps and the exact address to paste into Google; the pair is checked with Google at
  once; kept in `auth_settings`, migration 220, read only on the server; the secret is never shown again — its
  last 4 characters only; keys in the environment win and cannot be replaced here), **Product** (name, logo, the
  sender of letters — read-only, each with a line on where it is changed) and one line on links with the owner's
  other apps (set up in Apiway). `/admin/sign-in` redirects here. There are no switches for a code / a password:
  both are always on.

## Rules
- Every admin server action starts with `requireAdmin()` (`lib/saas-admin/access.ts`); every admin page reads
  its data only after `isAdmin()` and renders inside `<AdminOnly>`.
- The admin never shows plan ids, file names, env names or section ids — the owner is not a programmer. A key the
  owner must give (Stripe, Google) is a field with the steps on the spot, never a pointer to a file.
- A new admin page: `app/admin/<name>/page.tsx` inside `<AdminOnly active="<key>">` + one line in `adminNav()`.
  Do not add a `nav` entry to another module's `module.json` to reach the admin's rail.
- In `npm run dev` without Apiway everything is open (no gate on a laptop).

## Without its keys

No `GOOGLE_CLIENT_ID` → Google sign-in for customers is off until the owner adds keys in the admin.
A production copy hosted WITHOUT Apiway: `/admin` takes the browser password `ADMIN_PASSWORD` (`ADMIN_USER`,
default `admin`) and stays closed while it is not set (`lib/saas-admin/access.ts`, the site's `proxy.ts`).
