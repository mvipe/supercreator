-- =============================================================
-- SuperCreators — FIX: wallet balance dropped after the Nov 2026 update.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- What happened: referrals.sql changed mp_lifetime_earned() to count each
-- sale's creator_amount (sale minus platform fee) instead of the full sale
-- amount. Every creator's available balance therefore dropped by the
-- platform fee on ALL their past sales at once — it looked like money was
-- being deducted from the wallet automatically.
--
-- This restores the original calculation (full sale amount, exactly as in
-- payouts.sql) and keeps only the new part: approved Refer & Earn rewards.
-- Nothing was ever deleted — sales, payouts and rewards rows are untouched,
-- so balances return to their previous values the moment this runs.
-- =============================================================

create or replace function public.mp_lifetime_earned(p_creator uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select
    coalesce((select sum(amount) from public.mp_purchases where owner_id = p_creator), 0)
    + coalesce((select sum(amount) from public.mp_bookings where owner_id = p_creator and status <> 'cancelled'), 0)
    + coalesce((select sum(amount) from public.mp_referral_rewards where referrer_id = p_creator and status = 'approved'), 0);
$$;
grant execute on function public.mp_lifetime_earned(uuid) to authenticated, service_role;
