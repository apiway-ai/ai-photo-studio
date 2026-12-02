# Customer accounts (app-auth)

Sign-in for the app's OWN customers — people who buy the owner's service. They are not Apiway users:
Apiway's gate lets the owner's team in (`lib/viewer.ts`); this module lets customers in. The app is
published "anyone with the link", so its landing is public and `/app` is closed by this module.

## The sign-in page — as on Apiway (2026-10-25)

`/login` has two tabs, **Sign in** and **Sign up**, plus **Forgot password?**; the tab is in the address
(`?mode=signup|signin|reset`). Every «Start free» / «Sign up» link of the site opens `?mode=signup`; a closed page
sends to Sign in. Sign up asks the name, the email, the password and the consent to the Terms and the Privacy policy
(a required tick, checked on the server too; its time is `auth_users.terms_accepted_at`). Sign in is email +
password, with «Sign in with a code instead» when codes are on. Reset: the email → a code → a new password.

## Ways to sign in
A code and a password are BOTH always on (owner's decision, 2026-10-02) — there are no switches for them;
`authSettings()` answers `otp: true, password: true` whatever the old `auth_settings` row says.
- **A code to the email** — the default. 6 digits, one-time, 10 minutes, 5 wrong tries, at most 5
  codes per email in 15 minutes, 20 attempts per address in 10 minutes. The first confirmed code
  creates the account, so signing in and signing up are one step and the email is verified.
- **Password** — sign-up is confirmed by an emailed code before the account exists;
  "Forgot password?" → code → new password (every other session ends). scrypt hashes. Someone who came in
  by a code sets a password later on the account page.
- **Google** — only with the OWNER's OAuth client. In a Web App the owner types its two keys in the admin →
  Settings → «Sign-in with Google» (the steps and the exact return address are on that page; kept in
  `auth_settings`, read only on the server); `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in the environment,
  when set, win. No keys → no button. Only a verified Google email links to an
  account with that email. Inside Instagram / Telegram / TikTok browsers the button is replaced by
  "open in Safari or Chrome" — Google refuses those browsers.
- No SMS (owner's decision).

**In the preview the owner is already in** (`previewOwner` in `session.ts`): the cabinet opens for the app's owner
with their Apiway email, no code — and Apiway's check before "done" walks the cabinet the same way. The published
app never does this. `/login` still shows the form (it asks `sessionUser()`, the cookie only).

**A new customer reaches the owner's Apiway** (`lib/app-auth/signup.ts`): a contact in the owner's Email Marketing
(subscribed only with the «news and offers» tick on the code step; otherwise stored, never mailed) and the event
`customer.signed_up` for the owner's other apps — a CRM made in Apiway takes it with the integrations wizard.

Small things that remove half of the support tickets: emails are trimmed and lower-cased; a Gmail
dot / +tag alias is detected (`aliasOf`); "Last used" badge on the way used last time; the reset and
sign-in answers never reveal whether an email has an account.

## Accounts and teams
A customer belongs to an **account**. `AuthUser.accountId` is the user id of the account's owner and
`AuthUser.role` is `"owner" | "member"`. Someone who signed up alone owns their own account
(`accountId === id`); an invited person carries the inviter's `accountId`.

- **All product data and the plan are scoped by `user.accountId`, never by `user.id`.** A product table has
  `account_id bigint not null references auth_users(id) on delete cascade` (and `user_id` only to remember
  who made the row).
- `lib/app-auth/team.ts`: `accountPeople(accountId)` (the owner first), `accountInvites(accountId)`,
  `seatsUsed(accountId)` (people + invitations still waiting — app-billing's built-in counter of the
  `team.seats` limit), `inviteMember(owner, email, mayAdd?)`, `cancelInvite(owner, inviteId)`,
  `removeMember(owner, memberId)`. Only the owner invites and removes — each function checks `role` itself.
- The invitation is an email through `apiway.email.send` with a link to `/login`. The invited person signs
  in the usual way (a code or a password) with that address and lands in the inviter's account
  (`acceptInvite` runs inside `startSession`, so every way of signing in is covered). Someone who already
  works in another team, or leads one, is not moved — the owner sees «already works in another team».
- How many people fit is the plan's business: the caller passes `mayAdd(used)`. In the SaaS cabinet it is
  `checkLimit(user.accountId, "team.seats", used)` of app-billing (`app/app/account/actions.ts`).
- A removed member keeps their sign-in and is back in an account of their own; the account's data stays.
  When an owner deletes their account, its members become owners of their own (empty) accounts.

## The account page's parts (`components/app-auth/`)
Placed by the kit's account page — do not rebuild them:
- `ProfilePhoto` — the round photo with «Change photo» / «Remove»; a click or a dropped file. The browser
  cuts the picture to a 256px square JPEG, the server checks its kind and size again (JPG / PNG / WebP,
  ≤ 200 KB after the cut). Kept in `auth_users.avatar` as text; `photoOf(userId)` reads it, `Avatar` draws
  it (or the first letter of the name).
- `EmailChange` — the email with «Change email»: a code goes to the NEW address and only its confirmation
  moves the account. Stripe keeps the old address until the person edits it in "Manage billing".
- `ProfileName` — the full name; «Save changes» is grey until something is changed.
- `PasswordChange` — current password, the new one with an eye and a live checklist (8+ characters, an
  upper-case and a lower-case letter, a number, a special character — `lib/app-auth/password-checks.ts`,
  the same list on the server), the repeat. «Forgot the password» sends a code to the account's own email
  instead of asking for the old one (the same reset as on the sign-in page — the module resets by code,
  not by link). No password yet (signed in by a code) → the form is «Set a password», without the current
  field. Saving ends every other session and keeps this one.
- `TeamList` — the account's people and invitations, «Invite by email», «Remove», the seats «N of M» with
  «Upgrade» beside it.

## Routes
- `/login` (`?next=/app/…`, `?mode=password`) — the one screen for sign-in and sign-up.
- `/login/google`, `/login/google/callback` — the OAuth hop (redirect URI = `<APP_URL>/login/google/callback`).

## In code
- `requireUser(next)` (`lib/app-auth/session.ts`) — in a **layout or page** (`app/app/layout.tsx`), and at
  the top of every server action of the cabinet. `currentUser()` — the customer or null.
- **Never check sign-in in middleware / `proxy.ts`.** Apiway once answered 404 on every route because of
  it. Gate in the layout, check again in actions.
- `requireViewer()` / `requireOwner()` (`lib/viewer.ts`) are for the owner's team (Apiway sign-in), not
  for customers — never use them in the customer cabinet.
- Sessions: httpOnly cookie `app_session` (30 days), only its sha256 in `auth_sessions`. `signOut`,
  `saveProfile` (name), `savePhoto`, `changePassword`, `deleteUser(id)` (the cabinet's "Delete account"
  also cancels the subscription).
- Emails (code, reset) go through `apiway.email.send` — the owner's sending domain, billed to their
  Apiway credits. In `npm run dev` without Apiway the code is printed to the terminal.

## Tables
Migration 200: `auth_users`, `auth_sessions`, `auth_codes`, `auth_settings` (one row: `google` on/off and
`admins` — extra Apiway emails allowed into `/admin`; its `otp` / `password` columns are no longer read).
Migration 201: `auth_users.account_id` (empty = the owner of their own account), `auth_users.avatar`,
`auth_invites` (an invitation waiting for the person to sign in).

## Env
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — optional: the owner types the keys in the admin; when set here, they win.

## Without its keys

No `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` → email sign-in only, no Google button; it appears once the keys are set.
