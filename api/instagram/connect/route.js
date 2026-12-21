import { NextResponse } from "next/server";
import { getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { authorizeUrl, signState, oauthConfigured, oauthProblem, redirectUri, originFrom } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — hand the dashboard the Instagram sign-in URL. */
export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!oauthConfigured()) {
    return NextResponse.json({ error: "Instagram connection isn't set up on the server yet (INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET).", oauth: false }, { status: 400 });
  }

  const origin = originFrom(req);

  // Catch the misconfigurations that would otherwise surface as Instagram's
  // opaque "Invalid platform app" / "Invalid redirect_uri" screens.
  const problem = oauthProblem(origin);
  if (problem) return NextResponse.json({ error: problem, oauth: true }, { status: 400 });

  const ownerId = await getActiveOwnerId(user);
  return NextResponse.json({ url: authorizeUrl(redirectUri(origin), signState(ownerId)), oauth: true });
}

/**
 * POST — the old "paste an access token" path. Removed: Meta App Review requires
 * creators to connect through Instagram's own login screen.
 */
export async function POST() {
  return NextResponse.json({ error: "Connect your account with the “Connect Instagram” button." }, { status: 410 });
}
