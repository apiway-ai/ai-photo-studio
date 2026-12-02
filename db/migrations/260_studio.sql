-- The customers' studio (modules photoshoot and reel): which product photos, shots and Reels belong to which account.
-- The files themselves are kept by Apiway (SDK `files`); here only who owns what and the links. Only adds; safe to re-run.
create table if not exists studio_items (
  file_id text primary key,
  account_id bigint not null references auth_users (id) on delete cascade,
  kind text not null,
  url text not null,
  job_id text,
  created_at timestamptz not null default now()
);
create index if not exists studio_items_account_idx on studio_items (account_id, created_at desc);

create table if not exists studio_jobs (
  job_id text primary key,
  account_id bigint not null references auth_users (id) on delete cascade,
  kind text not null,
  status text not null default 'running',
  price integer not null default 0,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists studio_jobs_account_idx on studio_jobs (account_id, created_at desc);
