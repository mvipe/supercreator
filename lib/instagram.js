// Instagram Graph API helpers (server only).
//
// Two token flavours are supported, because creators arrive with either:
//   token_kind 'instagram' — Instagram Login (graph.instagram.com). The token
//                            belongs to the IG professional account itself.
//   token_kind 'facebook'  — Facebook Login for Business (graph.facebook.com).
//                            The token is a Page token; sends go through the
//                            Page id, comments through the IG comment id.
import crypto from "crypto";

export const GRAPH_VERSION = process.env.IG_GRAPH_VERSION || "v21.0";

const HOSTS = {
  instagram: "https://graph.instagram.com",
  facebook: "https://graph.facebook.com"
};

export const hostFor = (kind) => HOSTS[kind] || HOSTS.instagram;

const TIMEOUT_MS = Number(process.env.IG_TIMEOUT_MS || 8000);

/** Low-level Graph call with a timeout and a readable error. */
export async function graph(path, { kind = "instagram", token, method = "GET", params, body } = {}) {
  const url = new URL(`${hostFor(kind)}/${GRAPH_VERSION}/${String(path).replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  if (token) url.searchParams.set("access_token", token);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      method,
      signal: ctrl.signal,
      cache: "no-store",
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
      const e = json.error || {};
      const err = new Error(e.error_user_msg || e.message || `Instagram request failed (${res.status})`);
      err.code = e.code;
      err.subcode = e.error_subcode;
      err.type = e.type;
      err.status = res.status;
      throw err;
    }
    return json;
  } catch (err) {
    if (err.name === "AbortError") throw new Error("Instagram request timed out");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** The account behind a token: id, username, name, picture. */
export async function fetchAccount(token, kind = "instagram") {
  if (kind === "facebook") {
    // Page token → the IG business account linked to the Page.
    const me = await graph("me", { kind, token, params: { fields: "id,name,instagram_business_account{id,username,name,profile_picture_url,followers_count}" } });
    const ig = me.instagram_business_account;
    if (!ig?.id) throw new Error("This Page has no Instagram professional account linked to it.");
    return {
      ig_user_id: String(ig.id),
      username: ig.username || null,
      name: ig.name || null,
      profile_picture_url: ig.profile_picture_url || null,
      followers_count: ig.followers_count ?? null,
      page_id: String(me.id)
    };
  }
  const me = await graph("me", { kind, token, params: { fields: "user_id,id,username,name,profile_picture_url,followers_count,account_type" } });
  return {
    ig_user_id: String(me.user_id || me.id),
    app_scoped_id: me.id ? String(me.id) : null,       // what Meta sends in deauth / deletion callbacks
    account_type: me.account_type || null,
    username: me.username || null,
    name: me.name || null,
    profile_picture_url: me.profile_picture_url || null,
    followers_count: me.followers_count ?? null,
    page_id: null
  };
}

const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,comments_count,like_count,"
  + "children{media_type,media_url,thumbnail_url}";

/**
 * A picture that an <img> can actually show.
 * - VIDEO / REELS: media_url is an .mp4, so only thumbnail_url works.
 * - CAROUSEL_ALBUM: media_url can be the first slide's .mp4 — use the first
 *   image child (or a video child's thumbnail) instead.
 */
export function pickThumbnail(m) {
  if (!m) return null;
  if (m.media_type === "VIDEO") return m.thumbnail_url || null;
  if (m.media_type === "CAROUSEL_ALBUM") {
    for (const c of m.children?.data || []) {
      if (c.media_type === "IMAGE" && c.media_url) return c.media_url;
      if (c.media_type === "VIDEO" && c.thumbnail_url) return c.thumbnail_url;
    }
    return m.thumbnail_url || null;
  }
  return m.media_url || m.thumbnail_url || null;
}

const shapeMedia = (m) => ({
  id: String(m.id),
  caption: m.caption || "",
  type: m.media_product_type === "REELS" ? "REEL" : m.media_type,
  thumbnail: pickThumbnail(m),
  permalink: m.permalink || null,
  timestamp: m.timestamp,
  comments: m.comments_count ?? null,
  likes: m.like_count ?? null
});

/** Recent posts / reels, for the "which post?" picker. */
export async function fetchMedia(account, limit = 30) {
  const { access_token: token, token_kind: kind, ig_user_id } = account;
  const node = kind === "facebook" ? ig_user_id : "me";
  let res;
  try {
    res = await graph(`${node}/media`, { kind, token, params: { fields: MEDIA_FIELDS, limit } });
  } catch {
    // Some accounts reject the children{} expansion — retry without it.
    res = await graph(`${node}/media`, {
      kind, token,
      params: { fields: MEDIA_FIELDS.replace(",children{media_type,media_url,thumbnail_url}", ""), limit }
    });
  }
  return (res.data || []).map(shapeMedia);
}

/**
 * Fresh thumbnails for saved post ids. Instagram CDN links expire after a few
 * days, so a thumbnail stored when the rule was made eventually breaks.
 * Returns { [mediaId]: url } — ids that fail are simply left out.
 */
export async function freshThumbnails(account, mediaIds) {
  const out = {};
  const ids = [...new Set((mediaIds || []).filter(Boolean).map(String))].slice(0, 25);
  await Promise.all(ids.map(async (id) => {
    try {
      const m = await graph(id, {
        kind: account.token_kind || "instagram",
        token: account.access_token,
        params: { fields: "id,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}" }
      });
      const url = pickThumbnail(m);
      if (url) out[id] = url;
    } catch { /* deleted post or no access — keep the stored one */ }
  }));
  return out;
}

// ---------------- Webhook subscription ----------------

/**
 * Turn on webhook delivery for THIS account. Configuring the webhook in the
 * Meta dashboard is not enough on its own: with Instagram Login every
 * connected account must also be subscribed, or Meta never sends its
 * comments to us and AutoDM silently does nothing.
 */
export async function subscribeWebhooks(account) {
  const kind = account.token_kind || "instagram";
  if (kind === "facebook") {
    if (!account.page_id) return { success: false, skipped: "no_page" };
    return await graph(`${account.page_id}/subscribed_apps`, {
      kind, token: account.access_token, method: "POST",
      params: { subscribed_fields: "feed,messages" }
    });
  }
  return await graph("me/subscribed_apps", {
    kind, token: account.access_token, method: "POST",
    params: { subscribed_fields: "comments,messages" }
  });
}

/** Which fields this account is subscribed to (empty array = nothing arrives). */
export async function readSubscriptions(account) {
  const kind = account.token_kind || "instagram";
  const node = kind === "facebook" ? `${account.page_id}/subscribed_apps` : "me/subscribed_apps";
  const res = await graph(node, { kind, token: account.access_token });
  const fields = new Set();
  for (const app of res.data || []) {
    for (const f of app.subscribed_fields || []) fields.add(typeof f === "string" ? f : f?.name);
  }
  return [...fields].filter(Boolean);
}

// ---------------- Insights (instagram_business_manage_insights) ----------------

/** The node insights are read from — "me" for Instagram Login, the IG id for a Page token. */
const insightsNode = (account) =>
  (account.token_kind || "instagram") === "facebook" ? account.ig_user_id : "me";

/**
 * Account-level insights for the connected professional account.
 * Requires the instagram_business_manage_insights permission.
 *
 * Each metric is requested on its own so a metric that a given account or API
 * version rejects doesn't take the whole call down — we return whatever came
 * back plus the individual errors.
 */
export async function fetchAccountInsights(account, { days = 28 } = {}) {
  const kind = account.token_kind || "instagram";
  const token = account.access_token;
  const node = insightsNode(account);

  const until = Math.floor(Date.now() / 1000);
  const since = until - Math.min(days, 30) * 24 * 3600;

  const metrics = {};
  const errors = [];

  // Snapshot ("total_value") metrics over the window.
  for (const metric of ["reach", "accounts_engaged", "total_interactions", "profile_views"]) {
    try {
      const res = await graph(`${node}/insights`, {
        kind, token,
        params: { metric, metric_type: "total_value", period: "day", since, until }
      });
      const row = (res.data || [])[0];
      metrics[metric] = row?.total_value?.value ?? null;
    } catch (err) {
      errors.push({ metric, message: String(err?.message || err) });
    }
  }

  // Follower count is a time series — take the most recent day.
  try {
    const res = await graph(`${node}/insights`, {
      kind, token,
      params: { metric: "follower_count", period: "day", since, until }
    });
    const values = (res.data || [])[0]?.values || [];
    const last = values[values.length - 1];
    if (last) {
      metrics.follower_count = last.value;
      metrics.follower_count_as_of = last.end_time || null;
    }
  } catch (err) {
    errors.push({ metric: "follower_count", message: String(err?.message || err) });
  }

  return { period_days: Math.min(days, 30), metrics, errors };
}

/**
 * Insights for one post/reel. Requires instagram_business_manage_insights.
 * Media metrics vary by media type, so on a rejection we fall back to `reach`
 * alone (supported by every media type) rather than returning nothing.
 */
export async function fetchMediaInsights(account, mediaId, metric = "reach,likes,comments,saved,shares,total_interactions") {
  const kind = account.token_kind || "instagram";
  const token = account.access_token;

  const read = async (m) => {
    const res = await graph(`${mediaId}/insights`, { kind, token, params: { metric: m } });
    const out = {};
    for (const row of res.data || []) {
      out[row.name] = row.total_value?.value ?? row.values?.[0]?.value ?? null;
    }
    return out;
  };

  try {
    return { media_id: String(mediaId), metrics: await read(metric) };
  } catch {
    // Retry with the lowest-common-denominator metric before giving up.
    return { media_id: String(mediaId), metrics: await read("reach") };
  }
}

/** The node messages are sent from. */
const sendNode = (account) =>
  account.token_kind === "facebook" ? (account.page_id || account.ig_user_id) : account.ig_user_id;

/**
 * Private reply to a comment — the comment-to-DM primitive.
 * Meta allows exactly one private reply per comment, within 7 days.
 */
export async function sendPrivateReply(account, commentId, { text, buttonLabel, buttonUrl }) {
  const kind = account.token_kind || "instagram";
  const token = account.access_token;
  const node = `${sendNode(account)}/messages`;
  const recipient = { comment_id: String(commentId) };

  // With a link we prefer a tappable button card; plain text otherwise.
  if (buttonUrl) {
    try {
      return await graph(node, {
        kind, token, method: "POST",
        body: {
          recipient,
          message: {
            attachment: {
              type: "template",
              payload: {
                template_type: "generic",
                elements: [{
                  title: (text || "Here you go").slice(0, 80),
                  subtitle: buttonLabel ? undefined : "Tap below to open",
                  buttons: [{ type: "web_url", url: buttonUrl, title: (buttonLabel || "Open link").slice(0, 20) }]
                }]
              }
            }
          }
        }
      });
    } catch (err) {
      // Some accounts/templates get rejected — never lose the DM over formatting.
      return await graph(node, {
        kind, token, method: "POST",
        body: { recipient, message: { text: `${text || ""}\n\n${buttonUrl}`.trim() } }
      });
    }
  }

  return await graph(node, { kind, token, method: "POST", body: { recipient, message: { text: text || "" } } });
}

/** Send a DM to a known Instagram-scoped user id (for follow-ups, not the first touch). */
export async function sendDirectMessage(account, igsid, text) {
  return await graph(`${sendNode(account)}/messages`, {
    kind: account.token_kind || "instagram",
    token: account.access_token,
    method: "POST",
    body: { recipient: { id: String(igsid) }, message: { text } }
  });
}

/** Public reply under the comment. */
export async function replyToComment(account, commentId, message) {
  return await graph(`${commentId}/replies`, {
    kind: account.token_kind || "instagram",
    token: account.access_token,
    method: "POST",
    params: { message }
  });
}

// ---------------- OAuth (Instagram Login) ----------------

// NOTE: this must be the **Instagram app ID**, from
// App Dashboard -> Instagram -> API setup with Instagram business login.
// The Facebook app ID from Settings -> Basic is a DIFFERENT number, and using
// it makes instagram.com/oauth/authorize answer "Invalid platform app".
export const igAppId = () => process.env.INSTAGRAM_APP_ID || process.env.IG_APP_ID || "";
export const igAppSecret = () => process.env.INSTAGRAM_APP_SECRET || process.env.IG_APP_SECRET || "";
export const oauthConfigured = () => Boolean(igAppId() && igAppSecret());

/**
 * The real origin this request arrived on. Behind Vercel's proxy the protocol
 * in req.url can be http even on an https site, so trust the forwarded headers
 * first — they're what the browser actually used.
 */
export function originFrom(req) {
  try {
    const h = req.headers;
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "");
    if (host) return `${proto}://${host}`;
    return new URL(req.url).origin;
  } catch {
    return "";
  }
}

/**
 * The base URL to build Instagram-facing URLs from.
 *
 * Order matters: a live https request origin beats NEXT_PUBLIC_APP_URL, because
 * that variable is baked at build time and is routinely left pointing at
 * localhost after a deploy. The origin is what the browser is really on.
 */
export function publicOrigin(origin) {
  if (origin && /^https:\/\//i.test(origin)) return origin.replace(/\/$/, "");
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  return configured || (origin || "").replace(/\/$/, "");
}

/**
 * The redirect URI sent to Instagram. It has to match a "Valid OAuth Redirect
 * URI" on the Instagram business login settings byte for byte.
 *
 * Meta only accepts https, so on localhost you point INSTAGRAM_REDIRECT_URI at
 * a tunnel (ngrok / cloudflared) and whitelist that same URL.
 */
export function redirectUri(origin) {
  const explicit = process.env.INSTAGRAM_REDIRECT_URI;
  if (explicit) return explicit.trim();
  return `${publicOrigin(origin)}/api/instagram/callback`;
}

/** Config problems we can catch before bouncing the creator to Instagram. */
export function oauthProblem(origin) {
  if (!igAppId()) return "INSTAGRAM_APP_ID isn't set on the server.";
  if (!igAppSecret()) return "INSTAGRAM_APP_SECRET isn't set on the server.";

  const uri = redirectUri(origin);
  if (!/^https:\/\//i.test(uri)) {
    const fromEnv = Boolean(process.env.INSTAGRAM_REDIRECT_URI) ? "INSTAGRAM_REDIRECT_URI" : "NEXT_PUBLIC_APP_URL";
    return `Instagram only accepts an https redirect URL, and this server is building ${uri} from ${fromEnv}. `
      + `Set ${fromEnv} to your live https origin and redeploy. `
      + "On localhost, run a tunnel (ngrok / cloudflared) and point INSTAGRAM_REDIRECT_URI at "
      + "https://<your-tunnel>/api/instagram/callback.";
  }
  return null;
}

// Only what AutoDM actually uses — Meta App Review rejects apps that request
// permissions the screencast doesn't demonstrate. Insights is opt-in: set
// IG_REQUEST_INSIGHTS=1 only after instagram_business_manage_insights is approved.
export const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
  ...(process.env.IG_REQUEST_INSIGHTS === "1" ? ["instagram_business_manage_insights"] : [])
];

export function authorizeUrl(redirectUri, state) {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.searchParams.set("client_id", igAppId());
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", IG_SCOPES.join(","));
  u.searchParams.set("state", state);
  // Instagram-only login screen (no "Continue with Facebook" detour) and always
  // show the account chooser, so creators can pick the right account.
  u.searchParams.set("enable_fb_login", "0");
  u.searchParams.set("force_reauth", "true");
  return u.toString();
}

/** authorization code → short-lived token. */
export async function exchangeCode(code, redirectUri) {
  const form = new URLSearchParams({
    client_id: igAppId(),
    client_secret: igAppSecret(),
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
    code
  });
  const res = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store"
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error_type || json.error) {
    throw new Error(json.error_message || json.error?.message || "Instagram rejected the sign-in code.");
  }
  return { access_token: json.access_token, ig_user_id: String(json.user_id || "") };
}

/** short-lived → long-lived (60 days). */
export async function exchangeLongLived(shortToken) {
  const u = new URL("https://graph.instagram.com/access_token");
  u.searchParams.set("grant_type", "ig_exchange_token");
  u.searchParams.set("client_secret", igAppSecret());
  u.searchParams.set("access_token", shortToken);
  const res = await fetch(u.toString(), { cache: "no-store" });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.error) throw new Error(out.error?.message || "Could not upgrade the Instagram token.");
  return { access_token: out.access_token, expires_in: out.expires_in || 60 * 24 * 3600 };
}

/** Refresh a long-lived token (call before day 60). */
export async function refreshLongLived(token) {
  const u = new URL("https://graph.instagram.com/refresh_access_token");
  u.searchParams.set("grant_type", "ig_refresh_token");
  u.searchParams.set("access_token", token);
  const res = await fetch(u.toString(), { cache: "no-store" });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.error) throw new Error(out.error?.message || "Could not refresh the Instagram token.");
  return { access_token: out.access_token, expires_in: out.expires_in || 60 * 24 * 3600 };
}

// ---------------- Webhook security ----------------

/** Meta signs every webhook body with the app secret. */
//
// Depending on where the webhook was set up (Instagram product vs the
// Webhooks product), Meta signs with the Instagram app secret OR the main
// Meta app secret from Settings -> Basic. Accept either, so a valid delivery
// is never thrown away with a 401.
export const webhookSecrets = () => [...new Set([
  igAppSecret(),
  process.env.META_APP_SECRET,
  process.env.FACEBOOK_APP_SECRET
].map((s) => String(s || "").trim()).filter(Boolean))];

export function verifySignature(rawBody, header) {
  const secrets = webhookSecrets();
  if (!secrets.length) return { ok: false, reason: "no_secret" };
  const sig = String(header || "");
  if (!sig.startsWith("sha256=")) return { ok: false, reason: "no_signature" };
  const a = Buffer.from(sig);
  for (const secret of secrets) {
    const b = Buffer.from("sha256=" + crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex"));
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return { ok: true };
  }
  return { ok: false, reason: "mismatch" };
}

// ---------------- OAuth state (signed, no session on the callback) ----------------

const stateSecret = () => process.env.AUTH_PASSWORD_SECRET || igAppSecret() || "supercreators";

export function signState(userId, ttlSeconds = 900) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${userId}.${exp}`;
  const sig = crypto.createHmac("sha256", stateSecret()).update(payload).digest("hex").slice(0, 32);
  return `${payload}.${sig}`;
}

export function readState(state) {
  const parts = String(state || "").split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  const expect = crypto.createHmac("sha256", stateSecret()).update(`${userId}.${exp}`).digest("hex").slice(0, 32);
  if (sig !== expect) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return userId;
}

// ---------------- Deauthorize / data deletion (Meta signed_request) ----------------

/**
 * Meta POSTs `signed_request=<sig>.<payload>` (base64url) to the deauthorize and
 * data-deletion callbacks. Returns the decoded payload ({ user_id, ... }) or null.
 */
export function parseSignedRequest(signed) {
  const secret = igAppSecret();
  if (!secret || !signed || !String(signed).includes(".")) return null;
  const [sigB64, payloadB64] = String(signed).split(".", 2);
  const b64 = (x) => Buffer.from(x.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  try {
    const expected = crypto.createHmac("sha256", secret).update(payloadB64).digest();
    const got = b64(sigB64);
    if (got.length !== expected.length || !crypto.timingSafeEqual(got, expected)) return null;
    const data = JSON.parse(b64(payloadB64).toString("utf8"));
    if (data.algorithm && String(data.algorithm).toUpperCase() !== "HMAC-SHA256") return null;
    return data;
  } catch {
    return null;
  }
}
