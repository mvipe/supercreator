-- Landing page content managed from Admin → Landing page.
-- Run once in Supabase → SQL Editor. Safe to re-run.
create table if not exists public.mp_landing_items (
  id          uuid primary key default gen_random_uuid(),
  section     text not null check (section in ('creator','review','hero')),
  kind        text not null default 'tweet',      -- review: tweet | video | image | chat ; creator: card ; hero: photo
  name        text,
  handle      text,
  avatar_url  text,
  media_url   text,      -- creator photo / review image or video / hero photo
  poster_url  text,      -- creator store screenshot / video poster
  body        text,      -- review text, caption, or creator products ("Title | ₹499" per line)
  tag         text,      -- creator role pill ("💪 Fitness Coach") / review date line
  followers   text,      -- "150K+ Followers"
  link_url    text,      -- creator store link
  accent      text,      -- frame / brand colour
  position    int  not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists mp_landing_items_section_idx on public.mp_landing_items (section, position);

alter table public.mp_landing_items enable row level security;
drop policy if exists "landing public read" on public.mp_landing_items;
create policy "landing public read" on public.mp_landing_items for select using (published = true);
-- writes go through /api/admin/landing with the service role key.

notify pgrst, 'reload schema';
