# Open-source AI product photo studio: upload a product photo, get studio shots and a Reel

A ready web service for online shops: a customer signs up, uploads a photo of a product and gets a set of studio
shots and a short video for social media. Landing page, prices, accounts, payments and an admin are included — change
it in plain words with your AI agent.

![AI Photo Studio landing page](docs/screenshot.png)


**Run it:**

```bash
npm install && npm run dev
```

Open http://localhost:3000. No keys and no database to set up — it uses a built-in database in `.data/`. Sign-in
codes print in the terminal. With Docker and Postgres instead: `docker compose up`.

**Put it online:**

```bash
npx -y apiway deploy
```

Publish anywhere. Easiest: the command above — hosting, a database and an address in a minute, free to start.
No account yet: `npx -y apiway deploy --anonymous`.

## What is inside

- **Landing and prices** — the public site with plans from `plans.config.ts`.
- **Accounts** — sign-in with a code by email, a password, or Google (your own keys).
- **Payments** — subscriptions on your own Stripe (test mode until you switch it), customer portal, webhooks.
- **Product photoshoot** — one photo in, studio shots out, kept in the customer's library.
- **Reel** — a short video from the shots.
- **Admin** — customers, subscriptions and MRR, plan editor, sign-in settings.

## Pictures and videos run through Apiway

The photoshoot and the Reel are made by Apiway's AI (`apiway.ai.photoshoot`, `apiway.ai.reel`), paid from the app
owner's Apiway credits — there is no image model key to get and keep. On Apiway it works from the first deploy.
Without Apiway the screens open and say so; everything else (site, accounts, payments, admin) works the same.

## Self-hosted copy

- Admin: set `ADMIN_PASSWORD` (and `ADMIN_USER`, default `admin`); without it `/admin` stays closed in production.
- Payments: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (or type them in Admin → Plans → Payments).
- Sign-in emails go through Apiway; without it the codes print in the server log.

## Your agent and Apiway

The folder carries the Apiway MCP config for Claude Code, Cursor, VS Code / Copilot, Codex, Gemini CLI, Qwen Code,
Roo Code, Kilo Code, Kiro, Zed, Continue, OpenCode and Crush — open it and allow `apiway`. Any other agent: see
`AGENTS.md` → «Connect Apiway to your agent».

## Self-hosting

- Set `DATABASE_URL` to your Postgres (required in production); migrations run by themselves on start.
- The server listens on `PORT` (3000). `Dockerfile` and `docker-compose.yml` included.
- AI, email and SMS features run through Apiway; without it they stay quietly off and the rest works the same.

License: MIT.
