import { NextResponse } from "next/server";
import { getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { signState } from "@/lib/instagram";
import { fbConfigured, fbAuthorizeUrl } from "@/lib/fbAds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Facebook login URL for connecting the creator's ad account. */
export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!fbConfigured()) return NextResponse.json({ error: "Meta Ads connection isn't set up on the server yet (META_APP_ID / META_APP_SECRET)." }, { status: 400 });
  return NextResponse.json({ url: fbAuthorizeUrl(req, signState(await getActiveOwnerId(user))) });
}
