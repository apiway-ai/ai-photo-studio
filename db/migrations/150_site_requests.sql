-- Requests from the website's forms (site-core). The phone is kept in E.164; the source is the first
-- page and UTM tags of the visit; consent records which document the visitor agreed to and when.
create table if not exists site_requests (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  message text not null default '',
  page text not null default '',
  source jsonb not null default '{}'::jsonb,
  consent_doc text not null default '',
  consent_at timestamptz,
  status text not null default 'new',
  delivered jsonb not null default '{}'::jsonb,
  is_example boolean not null default false
);
create index if not exists site_requests_created_idx on site_requests (created_at desc);
