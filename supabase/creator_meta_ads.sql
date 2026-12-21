-- Creator Meta Ads + Conversions API. Run once in Supabase → SQL Editor. Safe to re-run.
-- Server-only (service role): tokens are never readable from the browser.
create table if not exists public.mp_creator_meta (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  capi_token       text,          -- creator's Conversions API token (Events Manager)
  fb_user_id       text,
  fb_name          text,
  access_token     text,          -- long-lived Facebook token with ads_read
  token_expires_at timestamptz,
  ad_account_id    text,          -- act_…
  ad_account_name  text,
  currency         text,
  connected_at     timestamptz,
  updated_at       timestamptz not null default now()
);
alter table public.mp_creator_meta enable row level security;   -- no policies = no client access

-- Creator's manual "this campaign promotes that product" choices.
create table if not exists public.mp_meta_campaign_map (
  user_id     uuid not null references auth.users(id) on delete cascade,
  campaign_id text not null,
  product_key text not null,      -- 'course:<id>', 'event:<id>', 'booking:*', 'store', 'ignore'
  updated_at  timestamptz not null default now(),
  primary key (user_id, campaign_id)
);
alter table public.mp_meta_campaign_map enable row level security;

notify pgrst, 'reload schema';
