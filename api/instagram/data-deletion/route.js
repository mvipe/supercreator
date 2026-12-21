import { NextResponse } from "next/server";
import crypto from "crypto";
import { parseSignedRequest, originFrom, publicOrigin } from "@/lib/instagram";
import { forgetInstagramUser } from "@/lib/igDeletion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Meta → "Data deletion request URL". Deletes the stored Instagram token and
 * profile for that user and returns the status URL + confirmation code Meta
 * shows to the person.
 */
export async function POST(req) {
  const form = await req.formData().catch(() => null);
  const data = parseSignedRequest(form?.get("signed_request"));
  if (!data?.user_id) return NextResponse.json({ error: "Invalid signed_request" }, { status: 400 });

  await forgetInstagramUser(data.user_id);
  const code = `SC-${crypto.createHash("sha256").update(`${data.user_id}:${Date.now()}`).digest("hex").slice(0, 10).toUpperCase()}`;
  const url = `${publicOrigin(originFrom(req))}/instagram-data-deletion?code=${code}`;
  return NextResponse.json({ url, confirmation_code: code });
}
