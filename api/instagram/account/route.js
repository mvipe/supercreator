import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { oauthConfigured, oauthProblem, redirectUri, originFrom, publicOrigin, readSubscriptions, subscribeWebhooks, fetchAccount } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_FIELDS = "id,ig_user_id,username,name,profile_picture_url,followers_count,token_kind,token_expires_at,connected_at,last_error,active";
// The token never leaves the server.
const pick = (row) => Object.fromEntries(PUBLIC_FIELDS.split(",").map((k) => [k, row[k] ?? null]));

/** GET — connection status for the AutoDM dashboard. */
export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);

  const { data: full } = await supabaseAdmin
    .from("mp_ig_accounts")
    .select("*")
    .eq("user_id", ownerId)
    .eq("active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let data = full ? pick(full) : null;
  let webhookFields = null;

  if (full?.access_token) {
    // 1. Make sure Meta delivers this account's comments (fixes accounts
    //    connected before the subscription step existed).
    try {
      webhookFields = await readSubscriptions(full);
      if (!webhookFields.includes("comments") && !webhookFields.includes("feed")) {
        await subscribeWebhooks(full);
        webhookFields = await readSubscriptions(full).catch(() => ["comments"]);
      }
    } catch (err) {
      webhookFields = null;
      data.last_error = data.last_error || `Comment alerts aren't switched on: ${err.message}`;
    }

    // 2. Profile picture links from Instagram expire — refresh them.
    try {
      const info = await fetchAccount(full.access_token, full.token_kind || "instagram");
      const patch = {
        profile_picture_url: info.profile_picture_url,
        followers_count: info.followers_count,
        username: info.username || full.username
      };
      Object.assign(data, patch);
      const clearErr = full.last_error && /comment alerts/i.test(full.last_error) && webhookFields?.length;
      await supabaseAdmin.from("mp_ig_accounts")
        .update({ ...patch, ...(clearErr ? { last_error: null } : {}) })
        .eq("id", full.id);
      if (clearErr) data.last_error = null;
    } catch { /* keep the stored values */ }
  }

  const origin = originFrom(req);
  const appUrl = publicOrigin(origin);

  return NextResponse.json({
    account: data,
    webhookFields,
    oauth: oauthConfigured(),
    oauthProblem: oauthConfigured() ? oauthProblem(origin) : null,
    redirectUri: redirectUri(origin),
    webhookUrl: `${appUrl}/api/instagram/webhook`,
    webhookReady: Boolean(process.env.META_WEBHOOK_VERIFY_TOKEN || process.env.IG_WEBHOOK_VERIFY_TOKEN)
  });
}

/** DELETE — disconnect. Rules stay put so reconnecting picks up where they left off. */
export async function DELETE(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);

  await supabaseAdmin.from("mp_ig_accounts")
    .update({ active: false, access_token: "", updated_at: new Date().toISOString() }) // token wiped on disconnect
    .eq("user_id", ownerId);

  return NextResponse.json({ ok: true });
}
