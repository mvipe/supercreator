-- Payout fees by plan (Free 8% / Pro 4%) — run once in Supabase → SQL Editor. Safe to re-run.
alter table public.mp_platform_settings add column if not exists free_payout_fee numeric(5,2) not null default 8;
alter table public.mp_platform_settings add column if not exists pro_payout_fee  numeric(5,2) not null default 4;
insert into public.mp_platform_settings (id) values (1) on conflict (id) do nothing;

-- Snapshot of the plan + fee at the moment the creator requested the payout.
alter table public.mp_payouts add column if not exists plan        text;      -- 'pro' | 'free'
alter table public.mp_payouts add column if not exists fee_percent numeric(5,2);
alter table public.mp_payouts add column if not exists fee_amount  integer;   -- paise kept by SuperCreators
alter table public.mp_payouts add column if not exists net_amount  integer;   -- paise to transfer to the creator

notify pgrst, 'reload schema';
