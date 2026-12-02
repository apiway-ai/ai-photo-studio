# Reels from shots (reel)

A section of the customer cabinet: the customer picks shots from their studio (made by the `photoshoot` module or
uploaded), in the order of the video; each becomes a short clip, and the clips are joined with music into one
vertical Reel (Apiway's Reel workflow). The Reels stay in the customer's library for good. Requires `photoshoot`.

## What it adds
- `/app/reel` — the page: the shots to pick (1–10), the button with the PRICE in credits, the finished Reels.
  `REEL_NAV` (`lib/studio/reel.tsx`) — its rail item, listed in `lib/saas/cabinet-nav.tsx`.
- `lib/studio/reel-actions.ts` — `reelPrice`, `startReel`; the page polls `jobStatus` (photoshoot's actions) — a
  Reel takes a few minutes, the customer may leave and come back.

## Money
Paid in the app OWNER's Apiway credits (Apiway's cost × 2), shown on the button before the run; clips that failed
are refunded. Put it behind a plan the same way as the photoshoot: `requireFeature("reel")`.

## Added by one command
MCP `add_app_module` (module `reel`; it adds `photoshoot` first when the app has none).
