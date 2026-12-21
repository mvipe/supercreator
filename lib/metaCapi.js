// Meta Conversions API — server-side copy of SuperCreators' key events, so ads
// still get credit when a browser blocks the pixel. Same event_id as the browser
// event, so Meta counts it once. Server only; never throws.
//   NEXT_PUBLIC_META_PIXEL_ID   SuperCreators' pixel id
//   META_CAPI_ACCESS_TOKEN      Events Manager → pixel → Settings → Conversions API → Generate access token
//   META_CAPI_TEST_CODE         optional, from Events Manager → Test events
import crypto from "crypto";

const VERSION = process.env.META_GRAPH_VERSION || "v21.0";
const sha = (v) => (v ? crypto.createHash("sha256").update(String(v).trim().toLowerCase()).digest("hex") : undefined);
const cookie = (req, name) => (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(name + "="))?.split("=")[1];

export async function sendCapiEvent(req, { name, eventId, value, currency = "INR", user, url, contentName, contentIds, pixelId, accessToken }) {
  // Defaults to SuperCreators' own pixel; creators' sales pass their own pixel + token.
  const pixel = String(pixelId || process.env.NEXT_PUBLIC_META_PIXEL_ID || "").replace(/\D/g, "");
  const token = accessToken || process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixel || !token) return { skipped: true };
  try {
    const phone = String(user?.user_metadata?.phone || user?.phone || "").replace(/\D/g, "");
    const email = /@phone\.(megaprofile|supercreators)\.app$/i.test(user?.email || "") ? "" : user?.email;
    const body = {
      data: [{
        event_name: name,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId ? String(eventId) : undefined,
        action_source: "website",
        event_source_url: url || req.headers.get("referer") || undefined,
        user_data: {
          em: email ? [sha(email)] : undefined,
          ph: phone ? [sha(phone.length === 10 ? "91" + phone : phone)] : undefined,
          external_id: user?.id ? [sha(user.id)] : undefined,
          client_ip_address: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || undefined,
          client_user_agent: req.headers.get("user-agent") || undefined,
          fbp: cookie(req, "_fbp"),
          fbc: cookie(req, "_fbc")
        },
        custom_data: value != null ? { value: Number(value), currency, content_name: contentName, content_ids: contentIds, content_type: contentIds ? "product" : undefined } : undefined
      }],
      ...(process.env.META_CAPI_TEST_CODE ? { test_event_code: process.env.META_CAPI_TEST_CODE } : {})
    };
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`https://graph.facebook.com/${VERSION}/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal
    }).finally(() => clearTimeout(t));
    if (!res.ok) console.warn("[capi]", name, res.status, await res.text().catch(() => ""));
    return { ok: res.ok };
  } catch (e) {
    console.warn("[capi]", name, e.message);
    return { ok: false };
  }
}
