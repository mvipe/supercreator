// =============================================================
// Proof that a phone number was verified by OTP (server only).
// /api/checkout/otp issues it after MSG91 confirms the code; the checkout
// routes accept a guest purchase only with a valid token for the SAME phone.
// HMAC-signed, expires in 30 minutes.
// =============================================================
import crypto from "crypto";

const SECRET = process.env.PHONE_TOKEN_SECRET || process.env.MEDIA_STREAM_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev-only-secret";
const TTL = 30 * 60;

const b64u = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sign = (body) => b64u(crypto.createHmac("sha256", `phone:${SECRET}`).update(body).digest());

/** @param {string} phone normalised ("91XXXXXXXXXX") */
export function signPhoneToken(phone) {
  const body = b64u(JSON.stringify({ p: phone, e: Math.floor(Date.now() / 1000) + TTL }));
  return `${body}.${sign(body)}`;
}

/** @returns {string|null} the verified, normalised phone — or null */
export function verifyPhoneToken(token) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (!d.p || !d.e || d.e < Math.floor(Date.now() / 1000)) return null;
    return d.p;
  } catch { return null; }
}
