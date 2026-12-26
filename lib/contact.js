// =============================================================
// Buyer contact helpers — shared by every checkout.
//
// Phone-OTP accounts have an INTERNAL alias email like
// "918317712361@phone.supercreators.app". It is not a real inbox. It was
// being pre-filled into the checkout "Email address" box and sent to
// Razorpay, and the stored phone ("918317712361", country code included,
// no "+") was sent as the contact. Razorpay rejects both, so it popped its
// own "Contact details — enter mobile & email" screen in the middle of
// paying. These helpers clean both before they're shown or sent anywhere.
// =============================================================

/** True for the internal phone-login alias addresses (never a real inbox). */
export const isAliasEmail = (email) => /@phone\.[a-z0-9.-]+$/i.test(String(email || "").trim());

/** A real email to show/prefill, or "" for alias/invalid ones. */
export function realEmail(email) {
  const e = String(email || "").trim();
  if (!e || isAliasEmail(e)) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : "";
}

/** Indian mobile as the 10 digits the "+91" input expects ("918317712361" -> "8317712361"). */
export function tenDigitPhone(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

/** For phone inputs: digits only, never more than 10 (a pasted +91 / 0 prefix is dropped). */
export const phoneInput = (value) => tenDigitPhone(value).slice(0, 10);

/** Contact in the format Razorpay accepts without asking again ("+918317712361"). */
export function razorpayContact(phone) {
  const d = tenDigitPhone(phone);
  return d.length === 10 ? `+91${d}` : (d ? `+${d}` : "");
}

/** Razorpay `prefill` with only valid values (an invalid value makes Razorpay re-ask). */
export function razorpayPrefill({ email, phone, name } = {}) {
  const p = {};
  const e = realEmail(email);
  const c = razorpayContact(phone);
  if (e) p.email = e;
  if (c) p.contact = c;
  if (name) p.name = String(name).trim();
  return p;
}

/** Signed-in user's defaults for a checkout form. */
export function userContactDefaults(user) {
  return {
    email: realEmail(user?.email) || realEmail(user?.user_metadata?.email),
    phone: tenDigitPhone(user?.user_metadata?.phone || user?.phone || "")
  };
}
