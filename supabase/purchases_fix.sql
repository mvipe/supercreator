-- =============================================================
-- SuperCreators — FIX: repeat payments were overwriting earlier sales.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- What was wrong: mp_purchases allowed only ONE row per
-- (product_type, product_id, buyer_id), and every checkout "upserted" into
-- it. When the same buyer paid for the same payment page again (or claimed
-- it with a 100% coupon), the new sale REPLACED the old row — the earlier
-- money disappeared from the creator's earnings and wallet balance.
--
-- This file:
--   1. lets payment pages have one row PER PAYMENT (other products keep
--      one row per buyer — the app now adds a repeat payment to that row
--      instead of replacing it);
--   2. RESTORES every lost sale from mp_orders (Razorpay-paid orders whose
--      purchase row was overwritten). Nothing is deleted.
--
-- To see what will be restored before running, run only the SELECT in
-- the "PREVIEW" block at the bottom.
-- =============================================================

-- 1) One-row-per-buyer rule, except for payment pages ----------------------
do $$
declare c record;
begin
  for c in
    select con.conname
      from pg_constraint con
      join pg_class t on t.oid = con.conrelid
     where t.relname = 'mp_purchases' and con.contype = 'u'
       and (select array_agg(a.attname::text order by a.attname)
              from unnest(con.conkey) k join pg_attribute a on a.attrelid = t.oid and a.attnum = k)
           = array['buyer_id','product_id','product_type']
  loop
    execute format('alter table public.mp_purchases drop constraint %I', c.conname);
  end loop;
end $$;

create unique index if not exists mp_purchases_one_per_buyer
  on public.mp_purchases (product_type, product_id, buyer_id)
  where product_type <> 'payment';

create index if not exists mp_purchases_order_idx on public.mp_purchases (order_id);

-- 2) Restore sales that were overwritten ----------------------------------
-- 2a. Payment pages: re-create one row per lost paid order.
insert into public.mp_purchases
  (product_type, product_id, owner_id, buyer_id, order_id, amount, coupon, buyer_phone, answers,
   commission_percentage, commission_amount, creator_amount, created_at)
select o.product_type, o.product_id, o.owner_id, o.buyer_id, o.id, o.amount, o.coupon, o.buyer_phone,
       coalesce(o.answers, '[]'::jsonb),
       coalesce(o.commission_percentage, 0),
       coalesce(o.commission_amount, 0),
       coalesce(o.creator_amount, o.amount - coalesce(o.commission_amount, 0)),
       o.created_at
  from public.mp_orders o
 where o.status = 'paid'
   and o.product_type = 'payment'
   and o.amount > 0
   and not exists (select 1 from public.mp_purchases p where p.order_id = o.id);

-- 2b. Other products (course / book / event / locked): add each lost paid
--     amount back onto the buyer's single row. Orders already restored are
--     remembered in mp_purchase_restores so re-running never double-counts.
create table if not exists public.mp_purchase_restores (
  order_id    uuid primary key,
  restored_at timestamptz not null default now()
);

with lost as (
  select o.id, o.product_type, o.product_id, o.owner_id, o.buyer_id, o.coupon, o.buyer_phone, o.answers,
         o.created_at, coalesce(o.commission_percentage, 0) as pct,
         coalesce((o.meta->>'courseAmount')::bigint, o.amount) as amt
    from public.mp_orders o
   where o.status = 'paid'
     and o.product_type not in ('payment', 'booking')
     and o.amount > 0
     and not exists (select 1 from public.mp_purchases p where p.order_id = o.id)
     and not exists (select 1 from public.mp_purchase_restores r where r.order_id = o.id)
), sums as (
  select product_type, product_id, buyer_id,
         sum(amt) as amt,
         sum(round(amt * pct / 100.0))::bigint as fee,
         max(owner_id::text)::uuid as owner_id,
         (array_agg(id order by created_at desc))[1] as last_order,
         max(pct) as pct
    from lost group by 1, 2, 3
), upd as (
  update public.mp_purchases p
     set amount            = p.amount + s.amt,
         commission_amount = coalesce(p.commission_amount, 0) + s.fee,
         creator_amount    = coalesce(p.creator_amount, p.amount - coalesce(p.commission_amount, 0)) + (s.amt - s.fee)
    from sums s
   where p.product_type = s.product_type and p.product_id = s.product_id and p.buyer_id = s.buyer_id
  returning p.product_type, p.product_id, p.buyer_id
), ins as (
  -- No row at all for that buyer (shouldn't happen, but never lose a sale).
  insert into public.mp_purchases
    (product_type, product_id, owner_id, buyer_id, order_id, amount, commission_percentage, commission_amount, creator_amount)
  select s.product_type, s.product_id, s.owner_id, s.buyer_id, s.last_order, s.amt, s.pct, s.fee, s.amt - s.fee
    from sums s
   where not exists (select 1 from public.mp_purchases p
                      where p.product_type = s.product_type and p.product_id = s.product_id and p.buyer_id = s.buyer_id)
  returning order_id
)
insert into public.mp_purchase_restores (order_id)
select id from lost
on conflict (order_id) do nothing;

/* ---------------- PREVIEW (run on its own) ----------------
select o.created_at, o.product_type, o.amount / 100.0 as rupees, o.coupon, o.buyer_phone
  from public.mp_orders o
 where o.status = 'paid' and o.amount > 0 and o.product_type <> 'booking'
   and not exists (select 1 from public.mp_purchases p where p.order_id = o.id)
 order by o.created_at;
------------------------------------------------------------- */
