import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/** Link a campaign to one of the creator's products (or clear it → automatic). */
export async function POST(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);
  const { campaignId, productKey } = await req.json().catch(() => ({}));
  if (!campaignId) return NextResponse.json({ error: "Missing campaign." }, { status: 400 });
  const t = supabaseAdmin.from("mp_meta_campaign_map");
  const { error } = productKey
    ? await t.upsert({ user_id: ownerId, campaign_id: String(campaignId), product_key: String(productKey).slice(0, 80), updated_at: new Date().toISOString() }, { onConflict: "user_id,campaign_id" })
    : await t.delete().eq("user_id", ownerId).eq("campaign_id", String(campaignId));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
