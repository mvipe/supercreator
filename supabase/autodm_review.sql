-- AutoDM — Meta App Review update. Run once in Supabase → SQL Editor. Safe to re-run.
-- Stores the app-scoped Instagram id Meta sends to the deauthorize / data-deletion callbacks.
alter table public.mp_ig_accounts add column if not exists ig_app_scoped_id text;
create index if not exists mp_ig_accounts_app_scoped_idx on public.mp_ig_accounts (ig_app_scoped_id);
notify pgrst, 'reload schema';
