-- Accounts and teams. An account is its owner: a customer whose account_id is empty owns their own
-- account; an invited person's account_id points at the owner. Everyone who signed up before this
-- stays as they were — the owner of their own account. Only adds; safe to re-run.
alter table auth_users add column if not exists account_id bigint references auth_users (id) on delete set null;
create index if not exists auth_users_account_idx on auth_users (account_id);

-- The profile photo: a small square picture (256px), kept as text next to the profile.
alter table auth_users add column if not exists avatar text;

-- An invitation into an account, waiting for that person to sign in. Gone once they are in.
create table if not exists auth_invites (
  id bigserial primary key,
  account_id bigint not null references auth_users (id) on delete cascade,
  email text not null,
  invited_by bigint references auth_users (id) on delete set null,
  created_at timestamptz not null default now(),
  is_example boolean not null default false
);
create unique index if not exists auth_invites_one_idx on auth_invites (account_id, email);
create index if not exists auth_invites_email_idx on auth_invites (email);
