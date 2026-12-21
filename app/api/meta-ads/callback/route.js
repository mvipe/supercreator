import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { readState, originFrom, publicOrigin } from "@/lib/instagram";
import { fb, fbExchange, adAccounts } from "@/lib/fbAds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const back = (req, params) => {
  const u = new URL(`${publicOrigin(originFrom(req))}/dashboard/ads`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return Response.redirect(u.toString(), 302);
};

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  if (p.get("error")) return back(req, { error: /denied|cancel/i.test(p.get("error_reason") || p.get("error")) ? "You cancelled the Facebook connection." : (p.get("error_description") || "Facebook couldn't finish the connection.") });
  const userId = readState(p.get("state"));
  if (!userId) return back(req, { error: "That connection link expired. Please try again." });
  if (!p.get("code")) return back(req, { error: "Facebook didn't return a sign-in code." });

  try {
    const { token, expiresAt } = await fbExchange(req, p.get("code"));
    const me = await fb("me", token, { fields: "id,name" });
    const accounts = await adAccounts(token).catch(() => []);
    const only = accounts.length === 1 ? accounts[0] : null; // pick it for them
    const { error } = await supabaseAdmin.from("mp_creator_meta").upsert({
      user_id: userId, fb_user_id: me.id, fb_name: me.name, access_token: token, token_expires_at: expiresAt,
      ad_account_id: only?.id || null, ad_account_name: only?.name || null, currency: only?.currency || null,
      connected_at: new Date().toISOString(), updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (error) return back(req, { error: /mp_creator_meta/.test(error.message) ? "Run supabase/creator_meta_ads.sql in Supabase first." : error.message });
    if (!accounts.length) return back(req, { error: "Connected, but this Facebook profile has no ad accounts. Create one in Ads Manager, or log in with the profile that runs your ads." });
    return back(req, { connected: "1" });
  } catch (e) {
    return back(req, { error: e.message || "Could not connect Facebook." });
  }
}
