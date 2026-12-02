-- Boards, second part: several boards of one kind per account (`many` in boards.config.ts) and columns the
-- account makes itself (`customColumns`). Only adds; safe to re-run. Every query filters by `scope`.

-- One row per board the account created (a project, a pipeline). `board` = the config's id.
create table if not exists board_instances (
  id bigserial primary key,
  scope text not null,
  board text not null,
  name text not null,
  position double precision not null default 0,
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists board_instances_scope_idx on board_instances (scope, board, position);

-- Columns kept in the database. `key` is what a card's `column_id` holds: the config's column id for the
-- starting set, a generated one for a column the account added. `instance_id` is empty on a single board.
create table if not exists board_columns (
  id bigserial primary key,
  scope text not null,
  board text not null,
  instance_id bigint references board_instances (id) on delete cascade,
  key text not null,
  name text not null,
  kind text,
  position double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists board_columns_scope_idx on board_columns (scope, board, instance_id, position);

alter table board_cards add column if not exists instance_id bigint references board_instances (id) on delete cascade;
create index if not exists board_cards_instance_idx on board_cards (instance_id) where instance_id is not null;
