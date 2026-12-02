-- When the person agreed to the Terms and the Privacy policy at sign-up (the «Sign up» tab's required tick).
-- Empty for accounts made before 2026-10-25 and for people invited into a team. Only adds; safe to re-run.
alter table auth_users add column if not exists terms_accepted_at timestamptz;
