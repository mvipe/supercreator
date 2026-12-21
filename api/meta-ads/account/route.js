import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { fbConfigured, adAccounts } from "@/lib/fbAds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function ctx(req) {
  const user = await getUserFromRequest(req);
  if (!user) return null;
  const ownerId = await getActiveOwnerId(user);
  const { data, error } = await supabaseAdmin.from("mp_creator_meta").select("*").eq("user_id", ownerId).maybeSingle();
  return { ownerId, row: data || null, tableMissing: !!error && /mp_creator_meta|schema cache/.test(error.message || "") };
}

export async function GET(req) {
  const c = await ctx(req);
  if (!c) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const r = c.row;
  const out = {
    configured: fbConfigured(), tableMissing: c.tableMissing,
    connected: !!r?.access_token, fbName: r?.fb_name || null,
    adAccountId: r?.ad_account_id || null, adAccountName: r?.ad_account_name || null, currency: r?.currency || null,
    tokenExpiresAt: r?.token_expires_at || null, hasCapiToken: !!r?.capi_token, accounts: []
  };
  if (out.connected) {
    try { out.accounts = await adAccounts(r.access_token); }
    catch (e) { out.accountsError = e.code === 190 ? "Your Facebook connection expired. Please reconnect." : e.message; out.expired = e.code === 190; }
  }
  return NextResponse.json(out);
}

/** Choose which ad account to report on. */
export async function POST(req) {
  const c = await ctx(req);
  if (!c) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!c.row?.access_token) return NextResponse.json({ error: "Connect Facebook first." }, { status: 400 });
  const { adAccountId } = await req.json().catch(() => ({}));
  const list = await adAccounts(c.row.access_token);
  const pick = list.find((a) => a.id === adAccountId);
  if (!pick) return NextResponse.json({ error: "That ad account isn't available on your Facebook login." }, { status: 400 });
  await supabaseAdmin.from("mp_creator_meta").update({ ad_account_id: pick.id, ad_account_name: pick.name, currency: pick.currency, updated_at: new Date().toISOString() }).eq("user_id", c.ownerId);
  return NextResponse.json({ ok: true, adAccountId: pick.id });
}

/** Disconnect Facebook (keeps the Conversions API token). */
export async function DELETE(req) {
  const c = await ctx(req);
  if (!c) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  await supabaseAdmin.from("mp_creator_meta").update({ access_token: null, token_expires_at: null, ad_account_id: null, ad_account_name: null, fb_user_id: null, fb_name: null, updated_at: new Date().toISOString() }).eq("user_id", c.ownerId);
  return NextResponse.json({ ok: true });
}
