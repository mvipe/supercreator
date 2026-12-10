-- SuperCreators — Web App button text (Store → Web App → Button text).
-- Run once in the Supabase SQL editor. Safe to re-run.
alter table public.mp_profiles add column if not exists web_cta text not null default '';
comment on column public.mp_profiles.web_cta is 'Button text on Web App (/w/username) course cards. Blank = each course''s own button text.';
notify pgrst, 'reload schema';
