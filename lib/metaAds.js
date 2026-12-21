// Meta Marketing API — ad spend + Pixel results for the SuperCreators ad account.
// Server only. Needs:
//   META_ADS_ACCESS_TOKEN  System-user token with ads_read (Business settings → System users)
//   META_AD_ACCOUNT_ID     Ad account id (with or without "act_")
//   META_ADS_FX_INR        Optional: rupees per 1 unit of the ad account currency, if it isn't INR
const VERSION = process.env.META_GRAPH_VERSION || "v21.0";

export const adsConfigured = () => Boolean(process.env.META_ADS_ACCESS_TOKEN && process.env.META_AD_ACCOUNT_ID);
const accountId = () => {
  const id = String(process.env.META_AD_ACCOUNT_ID || "").trim();
  return id.startsWith("act_") ? id : `act_${id}`;
};

const PURCHASE = ["offsite_conversion.fb_pixel_purchase", "purchase", "omni_purchase"];
const SIGNUP = ["offsite_conversion.fb_pixel_complete_registration", "complete_registration", "omni_complete_registration"];
const LEAD = ["offsite_conversion.fb_pixel_lead", "lead"];

function pick(list, types) {
  for (const t of types) {
    const hit = (list || []).find((a) => a.action_type === t);
    if (hit) return Number(hit.value) || 0;
  }
  return 0;
}

async function call(path, params) {
  const u = new URL(`https://graph.facebook.com/${VERSION}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
  u.searchParams.set("access_token", process.env.META_ADS_ACCESS_TOKEN);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(u, { cache: "no-store", signal: ctrl.signal });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.error) throw new Error(j.error?.error_user_msg || j.error?.message || `Meta Ads request failed (${res.status})`);
    return j;
  } finally { clearTimeout(t); }
}

/**
 * Spend + Pixel conversions between two dates (YYYY-MM-DD, inclusive, in the ad
 * account's own time zone). Amounts are converted to rupees.
 */
export async function fetchAdInsights(since, until) {
  const fields = "spend,impressions,clicks,reach,ctr,cpm,actions,action_values,account_currency";
  const base = { level: "account", time_range: { since, until }, fields };
  const [total, daily] = await Promise.all([
    call(`${accountId()}/insights`, base),
    call(`${accountId()}/insights`, { ...base, time_increment: 1, limit: 500 })
  ]);
  const row = total.data?.[0] || {};
  const currency = row.account_currency || daily.data?.[0]?.account_currency || "INR";
  const fx = currency === "INR" ? 1 : Number(process.env.META_ADS_FX_INR || 0);
  const rs = (v) => (Number(v) || 0) * (fx || 1);
  return {
    currency,
    fxMissing: currency !== "INR" && !fx,
    spend: rs(row.spend),
    impressions: Number(row.impressions) || 0,
    clicks: Number(row.clicks) || 0,
    reach: Number(row.reach) || 0,
    ctr: Number(row.ctr) || 0,
    cpm: rs(row.cpm),
    pixel: {
      purchases: pick(row.actions, PURCHASE),
      purchaseValue: rs(pick(row.action_values, PURCHASE)),
      registrations: pick(row.actions, SIGNUP),
      leads: pick(row.actions, LEAD)
    },
    daily: (daily.data || []).map((d) => ({ date: d.date_start, spend: rs(d.spend) }))
  };
}
