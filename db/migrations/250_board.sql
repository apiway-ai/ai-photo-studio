-- Board cards: ONE table for every board of the product, told apart by `board` (boards.config.ts).
-- `scope` = whose data it is (lib/records/access.ts) — every query filters by it. `column_id` = a column id
-- from the config; `amount` = the column sum's field, kept beside `data` so totals need no JSON. Only adds.
create table if not exists board_cards (
  id bigserial primary key,
  scope text not null,
  board text not null,
  column_id text not null,
  position double precision not null default 0,
  title text not null default '',
  amount numeric,
  data jsonb not null default '{}',
  reason text,
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_cards_scope_idx on board_cards (scope, board, column_id, position);
