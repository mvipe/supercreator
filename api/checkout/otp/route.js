import { NextResponse } from "next/server";
import { normalizePhone, sendOtp, verifyOtp, retryOtp } from "@/lib/msg91";
import { signPhoneToken } from "@/lib/phoneToken";

export const dynamic = "force-dynamic";

// =============================================================
// Buyer phone verification for checkout (no account needed).
//   { action: "send",   phone }        -> SMS a 4-digit OTP via MSG91
//   { action: "resend", phone }        -> resend it
//   { action: "verify", phone, otp }   -> { phoneToken } on success
// =============================================================

// Light abuse guard per server instance (MSG91 also rate-limits per number).
const lastSent = new Map();
const COOLDOWN_MS = 30 * 1000;

export async function POST(req) {
  try {
    const { action = "send", phone, otp } = await req.json();
    const p = normalizePhone(phone);
    if (!p || !/^91[6-9]\d{9}$/.test(p)) return NextResponse.json({ error: "Enter a valid 10-digit mobile number." }, { status: 400 });

    if (action === "send" || action === "resend") {
      const last = lastSent.get(p) || 0;
      const wait = Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 1000);
      if (wait > 0) return NextResponse.json({ error: `Please wait ${wait}s before requesting another OTP.`, wait }, { status: 429 });
      if (action === "resend") { try { await retryOtp(p); } catch { await sendOtp(p); } }
      else await sendOtp(p);
      lastSent.set(p, Date.now());
      return NextResponse.json({ ok: true, cooldown: COOLDOWN_MS / 1000 });
    }

    if (action === "verify") {
      const code = String(otp || "").trim();
      if (!/^\d{4,6}$/.test(code)) return NextResponse.json({ error: "Enter the OTP sent to your phone." }, { status: 400 });
      const ok = await verifyOtp(p, code);
      if (!ok) return NextResponse.json({ error: "Incorrect or expired OTP. Please try again." }, { status: 401 });
      return NextResponse.json({ ok: true, phoneToken: signPhoneToken(p) });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Could not send OTP." }, { status: 500 });
  }
}
