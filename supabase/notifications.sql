-- =============================================================
-- SuperCreators — admin notifications: upgrade mp_notifications.
-- Run once in the Supabase SQL editor. Idempotent (safe to re-run).
--
-- Fixes: "Could not find the 'expires_at' column of 'mp_notifications'
-- in the schema cache". The live table was created by the original
-- schema.sql (one row per user). The admin panel sends ONE broadcast row
-- with an audience, which needs these columns.
--
-- The app already works without this file (it falls back to one row per
-- creator), but after running it a broadcast is a single row and read
-- state is tracked per creator.
-- =============================================================

-- 1) Broadcast columns
alter table public.mp_notifications add column if not exists target_type    text not null default 'all';
alter table public.mp_notifications add column if not exists target_user_id uuid references auth.users(id) on delete cascade;
alter table public.mp_notifications add column if not exists created_by     uuid references auth.users(id) on delete set null;
alter table public.mp_notifications add column if not exists is_global      boolean not null default true;
alter table public.mp_notifications add column if not exists published      boolean not null default true;
alter table public.mp_notifications add column if not exists expires_at     timestamptz;
alter table public.mp_notifications add column if not exists updated_at     timestamptz not null default now();

-- 2) Old rows were per-user — keep them targeted to that user.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'mp_notifications' and column_name = 'user_id') then
    -- A broadcast row has no single owner.
    execute 'alter table public.mp_notifications alter column user_id drop not null';
    execute 'update public.mp_notifications
                set target_type = ''specific_user'', target_user_id = user_id, is_global = false
              where user_id is not null and target_user_id is null and target_type = ''all''
                and created_at < now()';
  end if;
end $$;

-- Audience values the app sends.
alter table public.mp_notifications drop constraint if exists mp_notifications_target_type_check;
alter table public.mp_notifications add constraint mp_notifications_target_type_check
  check (target_type in ('all', 'free_users', 'pro_users', 'specific_user'));

create index if not exists mp_notifications_target_idx on public.mp_notifications(target_type, published);

-- 3) Per-creator read state for broadcast notifications
create table if not exists public.mp_user_notifications (
  id               uuid primary key default gen_random_uuid(),
  notification_id  uuid not null references public.mp_notifications(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  read_at          timestamptz,
  created_at       timestamptz not null default now(),
  unique (notification_id, user_id)
);
alter table public.mp_user_notifications enable row level security;
drop policy if exists "user_notif_own_read"   on public.mp_user_notifications;
drop policy if exists "user_notif_own_write"  on public.mp_user_notifications;
drop policy if exists "user_notif_own_update" on public.mp_user_notifications;
create policy "user_notif_own_read"   on public.mp_user_notifications for select using (user_id = auth.uid());
create policy "user_notif_own_write"  on public.mp_user_notifications for insert with check (user_id = auth.uid());
create policy "user_notif_own_update" on public.mp_user_notifications for update using (user_id = auth.uid());

-- 4) Tell the API to pick up the new columns now (clears the "schema cache" error).
notify pgrst, 'reload schema';
