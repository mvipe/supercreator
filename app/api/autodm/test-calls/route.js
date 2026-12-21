import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { graph, readSubscriptions, subscribeWebhooks } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Makes one real Instagram API call for each permission AutoDM uses, with the
 * connected account's token. Meta's App Review counts these as the "required
 * API test calls" (they show up in the app dashboard within ~24 hours).
 */
export async function POST(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);

  const { data: acc } = await supabaseAdmin.from("mp_ig_accounts").select("*").eq("user_id", ownerId).eq("active", true).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (!acc?.access_token) return NextResponse.json({ error: "Connect Instagram first." }, { status: 400 });
  const token = acc.access_token;
  const results = [];
  const run = async (permission, label, fn) => {
    try { const detail = await fn(); results.push({ permission, label, ok: true, detail }); }
    catch (e) { results.push({ permission, label, ok: false, detail: e.message }); }
  };

  let mediaId = null;
  await run("instagram_business_basic", "Read profile & posts", async () => {
    const me = await graph("me", { token, params: { fields: "user_id,username,media_count" } });
    const media = await graph("me/media", { token, params: { fields: "id,comments_count", limit: 25 } });
    const withComments = (media.data || []).find((m) => (m.comments_count || 0) > 0);
    mediaId = (withComments || media.data?.[0])?.id || null;
    return `@${me.username} · ${me.media_count ?? (media.data || []).length} posts`;
  });

  await run("instagram_business_manage_comments", "Read comments on a post", async () => {
    if (!mediaId) throw new Error("Post at least one photo or reel on this Instagram account, then run again.");
    const c = await graph(`${mediaId}/comments`, { token, params: { fields: "id,text,username,timestamp", limit: 5 } });
    return `${(c.data || []).length} comment(s) read`;
  });

  await run("instagram_business_manage_messages", "Read conversations", async () => {
    const c = await graph("me/conversations", { token, params: { platform: "instagram", limit: 5 } });
    return `${(c.data || []).length} conversation(s) read`;
  });

  // Without this subscription Meta never tells us about new comments on THIS account.
  await run("webhook", "Comment alerts switched on", async () => {
    let fields = await readSubscriptions(acc);
    if (!fields.includes("comments")) {
      await subscribeWebhooks(acc);
      fields = await readSubscriptions(acc);
    }
    if (!fields.includes("comments")) throw new Error("Instagram didn't accept the subscription. Disconnect and connect this account again.");
    return `Subscribed: ${fields.join(", ")}`;
  });

  await run("webhook", "Last comment received from Instagram", async () => {
    const { data: last } = await supabaseAdmin.from("mp_autodm_logs")
      .select("created_at,status,error").eq("ig_account_id", acc.id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!last) throw new Error("None yet. Comment on one of your posts from ANOTHER account, wait 10 seconds and run this again.");
    return `${new Date(last.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · ${last.status}${last.error ? " · " + last.error : ""}`;
  });

  return NextResponse.json({ ok: results.every((r) => r.ok), results, at: new Date().toISOString() });
}
