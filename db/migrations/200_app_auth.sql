-- Customer accounts of THIS app (not Apiway accounts): users, sessions, one-time codes, sign-in settings.
-- Only adds; safe to re-run.
create table if not exists auth_users (
  id bigserial primary key,
  email text not null,
  -- Gmail delivers m.e+x@gmail.com and me@gmail.com to one inbox: the key that finds a duplicate account.
  inbox_key text not null,
  name text not null default '',
  password_hash text,
  email_verified_at timestamptz,
  google_sub text,
  blocked boolean not null default false,
  last_method text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  is_example boolean not null default false
);
create unique index if not exists auth_users_email_idx on auth_users (email);
create unique index if not exists auth_users_google_idx on auth_users (google_sub) where google_sub is not null;
create index if not exists auth_users_inbox_idx on auth_users (inbox_key);

-- The cookie holds a random token; only its sha256 is stored.
create table if not exists auth_sessions (
  token_hash text primary key,
  user_id bigint not null references auth_users (id) on delete cascade,
  method text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists auth_sessions_user_idx on auth_sessions (user_id);

-- 6-digit codes: login, sign-up (email verification) and password reset. One-time, 10 minutes, 5 tries.
create table if not exists auth_codes (
  id bigserial primary key,
  email text not null,
  purpose text not null,
  code_hash text not null,
  attempts integer not null default 0,
  payload jsonb,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists auth_codes_email_idx on auth_codes (email, purpose, created_at desc);

-- Which ways to sign in are on. One row. `admins` — extra Apiway emails that may open /admin.
create table if not exists auth_settings (
  id integer primary key default 1,
  otp boolean not null default true,
  password boolean not null default false,
  google boolean not null default true,
  admins text not null default '',
  updated_at timestamptz not null default now(),
  constraint auth_settings_one check (id = 1)
);
insert into auth_settings (id) values (1) on conflict do nothing;
