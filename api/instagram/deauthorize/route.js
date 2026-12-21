import { NextResponse } from "next/server";
import { parseSignedRequest } from "@/lib/instagram";
import { forgetInstagramUser } from "@/lib/igDeletion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Meta → "Deauthorize callback URL". Called when a creator removes the app from
 * Instagram (Settings → Website permissions → Apps and websites).
 */
export async function POST(req) {
  const form = await req.formData().catch(() => null);
  const data = parseSignedRequest(form?.get("signed_request"));
  if (!data?.user_id) return NextResponse.json({ error: "Invalid signed_request" }, { status: 400 });
  await forgetInstagramUser(data.user_id);
  return NextResponse.json({ ok: true });
}
