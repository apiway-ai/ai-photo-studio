-- Records, second part. Only adds; safe to re-run.

-- A record's own page for someone WITHOUT an account (a student, a client, a guest): an unguessable key →
-- the record. The key is the whole right: whoever has the link sees that one record's page and nothing else.
create table if not exists record_links (
  key text primary key,
  scope text not null,
  kind text not null,
  record_id bigint not null references records (id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create unique index if not exists record_links_record_idx on record_links (record_id);

-- Notes under a card (`comments: true` in the config): `target` = "record:<id>" or "card:<id>".
create table if not exists card_comments (
  id bigserial primary key,
  scope text not null,
  target text not null,
  author text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists card_comments_target_idx on card_comments (scope, target, id);
