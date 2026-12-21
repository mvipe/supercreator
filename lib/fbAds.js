// Facebook Login + Marketing API for CREATORS' own ad accounts (server only).
//   META_APP_ID / META_APP_SECRET   your Facebook app (Settings → Basic), NOT the Instagram app
//   META_LOGIN_CONFIG_ID            optional: "Facebook Login for Business" configuration id
//   META_ADS_REDIRECT_URI           optional override of the callback URL
import { originFrom, publicOrigin } from "@/lib/instagram";

const V = process.env.META_GRAPH_VERSION || "v21.0";
export const fbAppId = () => process.env.META_APP_ID || process.env.FACEBOOK_APP_ID || "";
const fbSecret = () => process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "";
export const fbConfigured = () => Boolean(fbAppId() && fbSecret());
export const fbRedirect = (req) => (process.env.META_ADS_REDIRECT_URI || `${publicOrigin(originFrom(req))}/api/meta-ads/callback`).trim();

export function fbAuthorizeUrl(req, state) {
  const u = new URL(`https://www.facebook.com/${V}/dialog/oauth`);
  u.searchParams.set("client_id", fbAppId());
  u.searchParams.set("redirect_uri", fbRedirect(req));
  u.searchParams.set("state", state);
  u.searchParams.set("response_type", "code");
  if (process.env.META_LOGIN_CONFIG_ID) u.searchParams.set("config_id", process.env.META_LOGIN_CONFIG_ID);
  else u.searchParams.set("scope", "ads_read");
  return u.toString();
}

export async function fb(path, token, params = {}) {
  const u = path.startsWith("http") ? new URL(path) : new URL(`https://graph.facebook.com/${V}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
  if (token && !u.searchParams.has("access_token")) u.searchParams.set("access_token", token);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(u, { cache: "no-store", signal: ctrl.signal });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.error) {
      const e = new Error(j.error?.error_user_msg || j.error?.message || `Facebook request failed (${res.status})`);
      e.code = j.error?.code; throw e;
    }
    return j;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("Facebook took too long to answer. Try again.");
    throw e;
  } finally { clearTimeout(t); }
}

/** All pages of a list endpoint (capped). */
export async function fbAll(path, token, params = {}, cap = 2000) {
  let out = [], next = null, j = await fb(path, token, params);
  for (;;) {
    out = out.concat(j.data || []);
    next = j.paging?.next;
    if (!next || out.length >= cap) break;
    j = await fb(next, null);
  }
  return out;
}

/** code → long-lived (≈60 day) user token. */
export async function fbExchange(req, code) {
  const short = await fb("oauth/access_token", null, { client_id: fbAppId(), client_secret: fbSecret(), redirect_uri: fbRedirect(req), code });
  const long = await fb("oauth/access_token", null, { grant_type: "fb_exchange_token", client_id: fbAppId(), client_secret: fbSecret(), fb_exchange_token: short.access_token });
  return { token: long.access_token, expiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : null };
}

export const adAccounts = (token) =>
  fbAll("me/adaccounts", token, { fields: "account_id,name,currency,account_status", limit: 100 })
    .then((list) => list.map((a) => ({ id: `act_${a.account_id}`, name: a.name, currency: a.currency, active: a.account_status === 1 })));

const PURCHASE = ["offsite_conversion.fb_pixel_purchase", "purchase", "omni_purchase"];
export const pickAction = (list, types = PURCHASE) => {
  for (const t of types) { const h = (list || []).find((a) => a.action_type === t); if (h) return Number(h.value) || 0; }
  return 0;
};

/** Every http(s) link inside an ad creative (object_story_spec, asset feeds, CTAs…). */
export function linksIn(obj, out = new Set()) {
  if (!obj) return out;
  if (typeof obj === "string") { if (/^https?:\/\//i.test(obj)) out.add(obj); return out; }
  if (Array.isArray(obj)) { obj.forEach((x) => linksIn(x, out)); return out; }
  if (typeof obj === "object") Object.values(obj).forEach((x) => linksIn(x, out));
  return out;
}
