import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { readState, exchangeCode, exchangeLongLived, fetchAccount, redirectUri, originFrom, publicOrigin, subscribeWebhooks } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const appUrl = (req) => publicOrigin(originFrom(req));
const back = (req, params) => {
  const u = new URL(`${appUrl(req)}/dashboard/autodm`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return Response.redirect(u.toString(), 302);
};

// Instagram's error codes → words a creator understands.
function friendly(p) {
  const reason = p.get("error_reason") || p.get("error") || "";
  if (/denied|cancel/i.test(reason)) return "You cancelled the Instagram connection. Tap Connect Instagram whenever you're ready.";
  return p.get("error_description") || "Instagram couldn't finish the connection. Please try again.";
}

/** Instagram sends the creator back here after they approve the app. */
export async function GET(req) {
  const p = new URL(req.url).searchParams;

  if (p.get("error")) return back(req, { error: friendly(p) });

  const userId = readState(p.get("state"));
  if (!userId) return back(req, { error: "That connection link expired. Please tap Connect Instagram again." });

  const code = p.get("code");
  if (!code) return back(req, { error: "Instagram didn't return a sign-in code. Please try again." });

  try {
    // Must be byte-identical to the one used on the way out.
    const short = await exchangeCode(code.replace(/#_$/, ""), redirectUri(originFrom(req)));
    const long = await exchangeLongLived(short.access_token);
    const info = await fetchAccount(long.access_token, "instagram");

    if (info.account_type && !/BUSINESS|MEDIA_CREATOR|CREATOR/i.test(info.account_type)) {
      return back(req, { error: "This is a personal Instagram account. Switch it to a Creator or Business account in Instagram settings, then connect again." });
    }

    await supabaseAdmin.from("mp_ig_accounts")
      .update({ active: false })
      .eq("ig_user_id", info.ig_user_id)
      .neq("user_id", userId);

    // One connected account per creator: switching accounts retires the old one,
    // otherwise its row keeps winning and the dashboard shows the old profile.
    await supabaseAdmin.from("mp_ig_accounts")
      .update({ active: false, access_token: "", updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .neq("ig_user_id", info.ig_user_id);

    const row = {
      user_id: userId,
      ig_user_id: info.ig_user_id,
      username: info.username,
      name: info.name,
      profile_picture_url: info.profile_picture_url,
      followers_count: info.followers_count,
      access_token: long.access_token,
      token_expires_at: new Date(Date.now() + long.expires_in * 1000).toISOString(),
      token_kind: "instagram",
      active: true,
      last_error: null,
      updated_at: new Date().toISOString()
    };
    const upsert = (r) => supabaseAdmin.from("mp_ig_accounts").upsert(r, { onConflict: "user_id,ig_user_id" });

    // ig_app_scoped_id comes from supabase/autodm_review.sql; keep connecting if it isn't run yet.
    let { error } = await upsert({ ...row, ig_app_scoped_id: info.app_scoped_id });
    if (error && /ig_app_scoped_id/.test(error.message || "")) ({ error } = await upsert(row));

    if (error) return back(req, { error: error.message });

    // Existing automations follow the creator to the newly connected account —
    // the webhook only runs rules attached to the account the comment came in on.
    const { data: saved } = await supabaseAdmin.from("mp_ig_accounts")
      .select("id").eq("user_id", userId).eq("ig_user_id", info.ig_user_id).maybeSingle();
    if (saved?.id) {
      await supabaseAdmin.from("mp_autodm_rules")
        .update({ ig_account_id: saved.id, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .or(`ig_account_id.is.null,ig_account_id.neq.${saved.id}`);
    }

    // Without this Meta never sends this account's comments to our webhook.
    try {
      await subscribeWebhooks({ access_token: long.access_token, token_kind: "instagram" });
    } catch (err) {
      await supabaseAdmin.from("mp_ig_accounts")
        .update({ last_error: `Connected, but comment alerts couldn't be switched on: ${err.message}` })
        .eq("user_id", userId).eq("ig_user_id", info.ig_user_id);
    }

    return back(req, { connected: info.username || "1" });
  } catch (err) {
    return back(req, { error: err.message || "Could not finish connecting Instagram." });
  }
}
