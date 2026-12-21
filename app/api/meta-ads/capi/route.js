import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/** Save / remove the creator's Conversions API token (server-side Purchase events). */
export async function POST(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);
  const { token } = await req.json().catch(() => ({}));
  const v = String(token || "").trim();
  if (v && !/^[A-Za-z0-9_-]{40,}$/.test(v)) return NextResponse.json({ error: "That doesn't look like a Conversions API token. Copy it again from Events Manager." }, { status: 400 });
  const { error } = await supabaseAdmin.from("mp_creator_meta").upsert({ user_id: ownerId, capi_token: v || null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: /mp_creator_meta/.test(error.message) ? "Run supabase/creator_meta_ads.sql in Supabase first." : error.message }, { status: 500 });
  return NextResponse.json({ ok: true, hasCapiToken: !!v });
}
