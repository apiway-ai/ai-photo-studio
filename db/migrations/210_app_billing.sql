-- Subscriptions of the app's customers, paid to the OWNER's Stripe account. Only adds; safe to re-run.
create table if not exists billing_customers (
  user_id bigint not null references auth_users (id) on delete cascade,
  livemode boolean not null default false,
  customer_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, livemode)
);

-- One row per Stripe subscription (id = Stripe's), or a manual grant from /admin (id = "manual:<user>").
-- user_id is kept null after an account is deleted, so revenue history survives.
create table if not exists billing_subscriptions (
  id text primary key,
  user_id bigint references auth_users (id) on delete set null,
  source text not null default 'stripe',
  customer_id text,
  price_id text,
  plan_id text not null,
  status text not null,
  interval text,
  amount integer not null default 0,
  currency text not null default 'usd',
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  livemode boolean not null default false,
  created_at timestamptz not null default now(),
  canceled_at timestamptz,
  updated_at timestamptz not null default now(),
  is_example boolean not null default false
);
create index if not exists billing_subscriptions_user_idx on billing_subscriptions (user_id, status);

-- Every Stripe price this app created, forever: a plan is found by the price a customer pays.
create table if not exists billing_prices (
  price_id text primary key,
  product_id text not null,
  plan_id text not null,
  interval text not null,
  amount integer not null,
  currency text not null,
  livemode boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists billing_prices_plan_idx on billing_prices (plan_id, interval, livemode);

-- The owner's changes to plans.config.ts from /admin/plans.
create table if not exists billing_plan_edits (
  plan_id text primary key,
  name text,
  blurb text,
  features jsonb,
  month numeric,
  year numeric,
  hidden boolean,
  updated_at timestamptz not null default now()
);

-- Stripe events seen: each is handled once (the webhook is idempotent).
create table if not exists billing_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- Test mode by default: a live key takes real money only after the owner turns it on in /admin/plans.
create table if not exists billing_settings (
  id integer primary key default 1,
  allow_live boolean not null default false,
  constraint billing_settings_one check (id = 1)
);
insert into billing_settings (id) values (1) on conflict do nothing;
