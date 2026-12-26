import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { supabaseAdmin, getUserFromRequest, isBlocked } from "@/lib/supabaseAdmin";
import { productPrice, productChargeRupees, findProductCoupon, isDigital, requiredTerms } from "@/lib/products";
import { realEmail, tenDigitPhone } from "@/lib/contact";
import { recordPurchase, alreadyOwns } from "@/lib/purchases";
import { normalizePhone } from "@/lib/msg91";
import { verifyPhoneToken } from "@/lib/phoneToken";
import { findUserIdByPhone, findUserIdByEmail, emailOfUser } from "@/lib/authUsers";

// =============================================================
// Guest-capable checkout for COURSES (+ one optional add-on product) and for
// standalone PRODUCTS (book / event / locked / payment). Pass body.productType.
//
// Unlike /api/checkout/order this does NOT require an authenticated session:
// a buyer can pay with just email + phone + state. We create (or reuse) an
// email-based auth user for them so the existing purchase/access model keeps
// working, and hand back a magic-link token so the client can sign them in
// on-screen straight after payment. No email is sent (deferred).
//
// A logged-in buyer hitting this endpoint is used as-is (no guest account).
// =============================================================

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

/**
 * Resolve (or create) the account for a buyer whose phone was just verified
 * by OTP. The VERIFIED PHONE decides the account:
 *   • an account with this phone already exists  -> use it
 *   • the email belongs to an account with this same phone -> use it
 *   • the email belongs to any OTHER account -> refuse and ask them to log in
 *     (typing someone's email used to sign you into their account after paying)
 *   • otherwise create a new email account carrying the verified phone
 * Returns { id, loginEmail } — loginEmail is what the post-purchase sign-in
 * link is minted for.
 */
async function resolveBuyer(email, phone) {
  let byPhone = null;
  try { byPhone = await findUserIdByPhone(phone); } catch { /* auth-pack.sql not run — fall back to email */ }
  if (byPhone) return { id: byPhone, loginEmail: await emailOfUser(byPhone) };

  if (!isEmail(email)) return { error: "Enter a valid email address." };
  const clean = email.trim().toLowerCase();

  let byEmail = null;
  try { byEmail = await findUserIdByEmail(clean); } catch { /* ignore */ }
  if (byEmail) {
    const { data } = await supabaseAdmin.auth.admin.getUserById(byEmail);
    const u = data?.user;
    const theirs = normalizePhone(u?.phone || u?.user_metadata?.phone || "");
    if (theirs !== phone) {
      return { error: "This email already has an account. Log in with it first, or use a different email.", status: 409, needLogin: true };
    }
    return { id: byEmail, loginEmail: clean };
  }

  const created = await supabaseAdmin.auth.admin.createUser({
    email: clean, email_confirm: true, user_metadata: { phone, guest: true }
  });
  if (created?.data?.user) return { id: created.data.user.id, loginEmail: clean };
  // Lost a race with another request — resolve the id via a magic link.
  const link = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email: clean });
  if (link?.data?.user) return { id: link.data.user.id, loginEmail: clean };
  throw new Error(link?.error?.message || created?.error?.message || "Could not prepare your account.");
}

/** Rupees for the course itself, honouring pwyw + an active coupon. */
function courseAmountPaise(course, body) {
  const pr = course.pricing || {};
  let rupees;
  if (pr.mode === "free") rupees = 0;
  else if (pr.mode === "pwyw") rupees = Math.max(Number(pr.minPrice) || 1, Number(body.pwywAmount) || 0);
  else rupees = pr.discountEnabled && Number(pr.discountPrice) > 0 ? Number(pr.discountPrice) : Number(pr.price) || 0;
  let applied = null;
  if (body.coupon && rupees > 0) {
    const c = (course.settings?.coupons || []).find((x) => x.code === body.coupon && x.active);
    if (!c) return { error: "That coupon code isn't valid." };
    rupees = Math.round(rupees * (1 - c.percentOff / 100));
    applied = c.code;
  }
  return { paise: Math.round(rupees * 100), applied };
}

/** Rupees->paise for a standalone product, honouring free/pwyw/discount. */
function productAmountPaise(type, d, body) {
  return Math.round(productChargeRupees(type, d, { pwywAmount: body.pwywAmount }) * 100);
}

/** Resolve the configured add-on product (owned by the same creator). */
async function resolveAddon(course, ownerId) {
  const a = course.settings?.addon;
  if (!a?.id) return null;
  if (a.type === "course") {
    const { data } = await supabaseAdmin.from("mp_courses").select("id,title,pricing")
      .eq("id", a.id).eq("owner_id", ownerId).eq("status", "published").maybeSingle();
    if (!data) return null;
    const pr = data.pricing || {};
    const rupees = pr.mode === "free" ? 0
      : (pr.discountEnabled && Number(pr.discountPrice) > 0 ? Number(pr.discountPrice) : Number(pr.price) || 0);
    return { type: "course", id: data.id, title: data.title, paise: Math.round(rupees * 100) };
  }
  const { data } = await supabaseAdmin.from("mp_products").select("id,type,title,data")
    .eq("id", a.id).eq("owner_id", ownerId).eq("status", "published").maybeSingle();
  if (!data) return null;
  const rupees = productPrice(data.type, data.data || {});
  return { type: data.type, id: data.id, title: data.title, paise: Math.round((Number(rupees) || 0) * 100) };
}

async function grantOne({ productType, productId, ownerId, buyerId, amount, coupon, buyerPhone, answers, orderId, expiresAt, commissionPercentage }) {
  const commissionAmount = Math.round((amount * commissionPercentage) / 100);
  await recordPurchase({
    product_type: productType, product_id: productId, owner_id: ownerId, buyer_id: buyerId,
    order_id: orderId || null, amount, coupon: coupon || null, buyer_phone: buyerPhone || null,
    answers: answers || [], expires_at: expiresAt || null,
    commission_percentage: commissionPercentage, commission_amount: commissionAmount,
    creator_amount: amount - commissionAmount
  });
}

function expiryForCourse(course) {
  const v = course.validity || {};
  if (v.mode !== "limited") return null;
  const d = new Date(); d.setDate(d.getDate() + (Number(v.days) || 365));
  return d.toISOString();
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { productId, email, phone, state, gstin, addon: wantAddon } = body;
    const productType = body.productType || "course";
    const isCourse = productType === "course";
    if (!productId) return NextResponse.json({ error: "Missing product." }, { status: 400 });

    // ---- Phone OTP ----------------------------------------------------
    // Every buyer's mobile number must be verified by OTP (/api/checkout/otp)
    // before an order is created. A signed-in buyer paying with the phone
    // already on their account doesn't need to re-verify.
    const authed = await getUserFromRequest(req);
    const givenPhone = normalizePhone(phone);
    const verifiedPhone = verifyPhoneToken(body.phoneToken);
    const accountPhone = normalizePhone(authed?.user_metadata?.phone || authed?.phone || "");
    if (!givenPhone) return NextResponse.json({ error: "Enter your 10-digit mobile number.", needOtp: true }, { status: 400 });
    const phoneOk = verifiedPhone === givenPhone || (authed && accountPhone && accountPhone === givenPhone);
    if (!phoneOk) {
      return NextResponse.json({ error: "Please verify your phone number with the OTP before paying.", needOtp: true }, { status: 400 });
    }

    // ---- Buyer identity -------------------------------------------------
    let buyerId, buyerEmail, loginEmail = null, isGuest;
    if (authed) {
      // A phone-login account's auth email is an internal alias — prefer the
      // real address the buyer typed, if any.
      buyerId = authed.id; buyerEmail = realEmail(email) || realEmail(authed.email) || ""; isGuest = false;
    } else {
      const who = await resolveBuyer(email, givenPhone);
      if (who.error) return NextResponse.json({ error: who.error, needLogin: !!who.needLogin }, { status: who.status || 400 });
      buyerId = who.id; loginEmail = who.loginEmail;
      buyerEmail = realEmail(email) || realEmail(loginEmail) || ""; isGuest = true;
    }
    const buyerPhone = tenDigitPhone(phone || authed?.user_metadata?.phone || "") || null;

    // Load the product being bought — a course, or a standalone product.
    let courseRow = null, productRow = null, ownerId = null, basePaise = 0, applied = null;
    if (isCourse) {
      const { data } = await supabaseAdmin.from("mp_courses").select("*")
        .eq("id", productId).eq("status", "published").maybeSingle();
      if (!data) return NextResponse.json({ error: "Course not found." }, { status: 404 });
      courseRow = data; ownerId = data.owner_id;
      const amt = courseAmountPaise(courseRow, body);
      if (amt.error) return NextResponse.json({ error: amt.error }, { status: 400 });
      basePaise = amt.paise; applied = amt.applied;
    } else {
      const { data } = await supabaseAdmin.from("mp_products").select("*")
        .eq("id", productId).eq("type", productType).eq("status", "published").maybeSingle();
      if (!data) return NextResponse.json({ error: "Product not found." }, { status: 404 });
      productRow = data; ownerId = data.owner_id;
      basePaise = productAmountPaise(productType, data.data || {}, body);
      // Apply a product coupon if the buyer entered a valid one.
      if (body.coupon && basePaise > 0) {
        const c = findProductCoupon(data.data || {}, body.coupon);
        if (!c) return NextResponse.json({ error: "That coupon code isn't valid." }, { status: 400 });
        basePaise = Math.round(basePaise * (1 - c.percentOff / 100));
        applied = c.code;
      }
    }
    if (await isBlocked(ownerId)) return NextResponse.json({ error: "This store is currently unavailable." }, { status: 403 });

    // Don't charge someone twice for something they already own (payment
    // pages are the exception — those are meant to be paid repeatedly).
    if (await alreadyOwns(productType, productId, buyerId, { buyOnce: isDigital(productRow) })) {
      // The phone is OTP-verified, so it's safe to sign the owner straight in.
      let tokenHash = null;
      if (isGuest && loginEmail) {
        const link = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email: loginEmail });
        tokenHash = link?.data?.properties?.hashed_token || null;
      }
      return NextResponse.json({ free: true, alreadyOwned: true, guest: isGuest, tokenHash });
    }

    // Products with terms & conditions can't be bought without accepting them.
    const mustAccept = !!requiredTerms(productRow?.data);
    if (mustAccept && body.acceptedTerms !== true) {
      return NextResponse.json({ error: "Please accept the terms & conditions to continue." }, { status: 400 });
    }

    // Answers capture the SuperProfile-style fields for the creator's records.
    const answers = [
      { label: "Email", value: buyerEmail || "" },
      { label: "Phone", value: buyerPhone || "" },
      { label: "State", value: state || "" }
    ];
    if (gstin) answers.push({ label: "GSTIN", value: gstin });
    if (mustAccept) answers.push({ label: "Terms & conditions", value: "Accepted" });

    // Add-ons are a course-only feature.
    const addon = (isCourse && wantAddon) ? await resolveAddon(courseRow, ownerId) : null;
    const total = basePaise + (addon?.paise || 0);

    // Commission %: same rule as the authed checkout.
    const { data: ownerProfile } = await supabaseAdmin.from("mp_profiles")
      .select("plan, plan_expires_at").eq("user_id", ownerId).maybeSingle();
    const isProOwner = ownerProfile?.plan === "pro" && ownerProfile?.plan_expires_at && new Date(ownerProfile.plan_expires_at) > new Date();
    const { data: settings } = await supabaseAdmin.from("mp_platform_settings")
      .select("free_plan_commission, pro_plan_commission").maybeSingle();
    const commissionPercentage = isProOwner ? (settings?.pro_plan_commission ?? 10) : (settings?.free_plan_commission ?? 30);

    const expiresAt = isCourse ? expiryForCourse(courseRow) : null;
    const meta = {
      guest: isGuest, email: buyerEmail, loginEmail: loginEmail || null, state: state || "", gstin: gstin || "",
      productType,
      addon: addon ? { type: addon.type, id: addon.id, amount: addon.paise } : null,
      courseAmount: basePaise
    };

    // Free product + no paid add-on: grant immediately, no Razorpay.
    if (total === 0) {
      await grantOne({ productType, productId, ownerId, buyerId, amount: 0, coupon: applied, buyerPhone, answers, expiresAt, commissionPercentage });
      let tokenHash = null;
      if (isGuest) {
        const link = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email: loginEmail || buyerEmail });
        tokenHash = link?.data?.properties?.hashed_token || null;
      }
      return NextResponse.json({ free: true, guest: isGuest, tokenHash, email: buyerEmail });
    }

    const rzp = new Razorpay({ key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const order = await rzp.orders.create({ amount: total, currency: "INR", receipt: `mp_${Date.now()}` });
    const commissionAmount = Math.round((total * commissionPercentage) / 100);
    await supabaseAdmin.from("mp_orders").insert({
      product_type: productType, product_id: productId, owner_id: ownerId, buyer_id: buyerId,
      razorpay_order_id: order.id, amount: total, coupon: applied, buyer_phone: buyerPhone,
      answers, meta, status: "created",
      commission_percentage: commissionPercentage, commission_amount: commissionAmount,
      creator_amount: total - commissionAmount, owner_plan: isProOwner ? "pro" : "free"
    });

    return NextResponse.json({ orderId: order.id, amount: total, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, guest: isGuest, email: buyerEmail });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
