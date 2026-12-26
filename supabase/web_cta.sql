-- SuperCreators — Web App button texts and numbers (Store → Web App).
-- Run once in the Supabase SQL editor. Safe to re-run.
alter table public.mp_profiles add column if not exists web_cta text not null default '';
alter table public.mp_profiles add column if not exists web_hero_cta text not null default '';
comment on column public.mp_profiles.web_cta is 'Button text on Web App (/w/username) course cards. Blank = each course''s own button text.';
comment on column public.mp_profiles.web_hero_cta is 'Main button text at the top of the Web App (/w/username). Blank = "Explore courses".';

-- Learners / rating shown on the Web App. '{}' = real learner count, no rating.
alter table public.mp_profiles add column if not exists web_stats jsonb not null default '{}';

-- Real learner count: different people who bought or joined anything from a creator.
-- Runs with the caller's own permissions, so nobody can count another creator's buyers.
create or replace function public.mp_learner_count(p_owner uuid)
returns bigint language sql stable security invoker set search_path = public as $$
  select count(distinct buyer_id) from public.mp_purchases where owner_id = p_owner;
$$;

notify pgrst, 'reload schema';
