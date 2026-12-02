-- «Sign in with Google» with the owner's own keys, typed in the admin (Settings → Sign-in with Google).
-- Kept next to the other sign-in settings; read only by server code and never sent to a browser (the admin
-- shows the last 4 characters of the secret). GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in the environment,
-- when set, win over these. Only adds; safe to re-run.
alter table auth_settings add column if not exists google_client_id text;
alter table auth_settings add column if not exists google_client_secret text;
