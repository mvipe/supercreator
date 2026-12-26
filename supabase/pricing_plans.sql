-- Plans & pricing: Free / Premium Monthly / Premium Quarterly / Gold Annual.
-- Run once in Supabase → SQL Editor, BEFORE deploying the new code. Safe to re-run:
-- it never overwrites prices or text an admin has already saved.

-- 1. Plan names, prices, features and on/off switches (Admin → Plans & pricing).
--    NULL = use the defaults in lib/plans.js (quarterly ₹799, annual ₹2,499).
--    The monthly price and the two commissions stay in their existing columns.
alter table public.mp_platform_settings add column if not exists plans jsonb;
insert into public.mp_platform_settings (id) values (1) on conflict (id) do nothing;

-- 2. Which plan was bought and how many days it gives.
alter table public.mp_sub_orders add column if not exists plan      text    not null default 'monthly';
alter table public.mp_sub_orders add column if not exists plan_days integer not null default 30;

-- 3. When the payment was turned into Premium days. The code already uses this
--    column; it is only created here if your database doesn't have it yet, and
--    then existing paid orders are marked as already applied.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'mp_sub_orders' and column_name = 'applied_at') then
    alter table public.mp_sub_orders add column applied_at timestamptz;
    update public.mp_sub_orders set applied_at = created_at where status = 'paid';
  end if;
end $$;

notify pgrst, 'reload schema';
