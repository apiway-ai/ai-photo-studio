# Product photoshoot (photoshoot)

A section of the customer cabinet: the customer uploads ONE photo of their product and gets a whole set of shots —
angles, close-ups, scenes and light (Apiway's Auto Shots) or catalog shots on a white studio background (Apiway's
White Studio). The shots stay in the customer's library for good. Requires `app-auth` and the SaaS cabinet
(`components/saas/CabinetShell`).

## What it adds
- `/app/photoshoot` — the page: the customer's photos (upload a new one), the kind of shoot, how many shots, the
  button with the PRICE in credits, the library. `PHOTOSHOOT_NAV` (`lib/studio/nav.tsx`) — its rail item, listed in
  `lib/saas/cabinet-nav.tsx`.
- `/app/photoshoot/upload` — the photo upload (a route: phone photos are over a server action's 1 MB).
- `lib/studio/store.ts` — which photos, shots and Reels belong to which ACCOUNT (`studio_items`, `studio_jobs`,
  migration `260_studio.sql`). The files themselves are kept by Apiway (`apiway.files`): their links never expire.
- `lib/studio/actions.ts` — `photoshootPrice`, `startPhotoshoot`, `jobStatus` (the page polls it every 4 s).

## Money
Every shoot is paid in the app OWNER's Apiway credits (Apiway's cost × 2); the price is on the button before the
run, and shots that did not come out are refunded. To make customers pay for it, put the photoshoot behind a plan
(app-billing gates): `await requireFeature("photoshoot")` on the page and in `startPhotoshoot`, or a monthly limit of
shots with `checkLimit(accountId, "shots", used)`.

## Added by one command
In an existing SaaS app: MCP `add_app_module` (module `photoshoot`) copies these files, adds the rail item and
updates the preview.
