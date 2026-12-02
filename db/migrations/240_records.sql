-- Records: ONE table for every list of the product (clients, tourists, students…), told apart by `kind`
-- (records.config.ts). `scope` = whose data it is: the customer's account in a service sold to clients,
-- "team" in the owner's own tool (lib/records/access.ts). Every query filters by it. Only adds; safe to re-run.
create table if not exists records (
  id bigserial primary key,
  scope text not null,
  kind text not null,
  title text not null,
  data jsonb not null default '{}',
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists records_scope_idx on records (scope, kind, title);

-- "The examples were already put here once" — so examples a person removed never come back.
create table if not exists data_seeds (
  scope text not null,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (scope, name)
);
