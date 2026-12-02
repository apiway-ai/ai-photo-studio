-- What each plan gives, as the owner changed it in the admin («features by plan»): wins over plans.config.ts.
-- Only adds; safe to re-run.
create table if not exists billing_gate_edits (
  key text primary key,
  -- a feature: the plan it opens from; '' = on no plan; null = not changed
  min_plan text,
  -- a limit: { "<plan id>": number | null } — null = unlimited
  by_plan jsonb,
  updated_at timestamptz not null default now()
);

-- The owner's Stripe, connected in the admin with one key. Read only by the server code of app-billing; the key is
-- never sent to a browser (the admin shows its last 4 characters). STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET in the
-- environment, when set, win over these.
alter table billing_settings add column if not exists stripe_secret_key text;
alter table billing_settings add column if not exists stripe_account text;
alter table billing_settings add column if not exists stripe_account_id text;
alter table billing_settings add column if not exists stripe_webhook_id text;
alter table billing_settings add column if not exists stripe_webhook_url text;
alter table billing_settings add column if not exists stripe_webhook_secret text;
alter table billing_settings add column if not exists stripe_portal_config text;
-- What the last "Connect" / "Check and repair" found: products, prices, webhook, customer portal.
alter table billing_settings add column if not exists stripe_report jsonb;

-- A changed price is a NEW Stripe price; the old one is archived there and here (its subscribers keep it).
alter table billing_prices add column if not exists active boolean not null default true;

-- A downgrade starts with the next period: the plan the subscription turns into then.
alter table billing_subscriptions add column if not exists next_plan_id text;
