// =============================================================
// SuperCreators — record a sale in mp_purchases WITHOUT ever overwriting an
// earlier one (server only).
//
// The bug this fixes: every checkout wrote purchases with
//   upsert(..., { onConflict: "product_type,product_id,buyer_id" })
// so when the SAME buyer paid for the SAME payment page / product a second
// time, the new row REPLACED the old one. A ₹399 sale followed by a
// 100%-coupon ₹0 sale left a single ₹0 row — the ₹399 vanished from the
// creator's earnings, sales count and withdrawable balance. That is the
// "money getting deducted" creators saw.
//
// Now:
//   • payment pages (meant to be paid again and again) get a NEW row per
//     payment (needs supabase/purchases_fix.sql, which allows that);
//   • other products keep one row per buyer, but a repeat payment is ADDED
//     to that row instead of replacing it — money is never lost;
//   • the same Razorpay order is never recorded twice.
// =============================================================

import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MULTI_BUY = new Set(["payment"]);
const isUniqueViolation = (e) => e && (e.code === "23505" || /duplicate key|unique constraint/i.test(e.message || ""));

/**
 * @param {object} row  mp_purchases columns: product_type, product_id, owner_id,
 *   buyer_id, order_id, amount, coupon, buyer_phone, answers, expires_at,
 *   commission_percentage, commission_amount, creator_amount (all money in paise)
 * @returns {Promise<{ mode: "inserted"|"merged"|"duplicate"|"kept", id?: string }>}
 */
export async function recordPurchase(row) {
  const r = {
    ...row,
    amount: Number(row.amount) || 0,
    commission_amount: Number(row.commission_amount) || 0,
    creator_amount: row.creator_amount ?? ((Number(row.amount) || 0) - (Number(row.commission_amount) || 0))
  };

  // Idempotency: this Razorpay order is already recorded.
  if (r.order_id) {
    // (one order can cover a course + its add-on, so match the product too)
    const { data: dupe } = await supabaseAdmin.from("mp_purchases").select("id")
      .eq("order_id", r.order_id).eq("product_type", r.product_type).eq("product_id", r.product_id).limit(1);
    if (dupe?.length) return { mode: "duplicate", id: dupe[0].id };
  }

  const { data: existing } = await supabaseAdmin.from("mp_purchases")
    .select("*").eq("product_type", r.product_type).eq("product_id", r.product_id).eq("buyer_id", r.buyer_id)
    .order("created_at", { ascending: false }).limit(1);
  const prev = existing?.[0] || null;

  // Payment pages: always a fresh row (one per payment).
  if (MULTI_BUY.has(r.product_type) || !prev) {
    const { data, error } = await supabaseAdmin.from("mp_purchases").insert(r).select("id").single();
    if (!error) return { mode: "inserted", id: data.id };
    if (!isUniqueViolation(error)) throw error;
    // purchases_fix.sql not run yet (one row per buyer still enforced) —
    // fall through and ADD to that row so the money is kept.
  }

  const { data: cur } = prev ? { data: prev } : await supabaseAdmin.from("mp_purchases")
    .select("*").eq("product_type", r.product_type).eq("product_id", r.product_id).eq("buyer_id", r.buyer_id).maybeSingle();
  if (!cur) throw new Error("Could not record the purchase.");

  // A free (₹0) re-claim of something already owned changes nothing.
  if (r.amount === 0) return { mode: "kept", id: cur.id };

  const later = (a, b) => (!a || !b ? null : (new Date(a) > new Date(b) ? a : b));
  const patch = {
    amount: (Number(cur.amount) || 0) + r.amount,
    commission_amount: (Number(cur.commission_amount) || 0) + r.commission_amount,
    creator_amount: (Number(cur.creator_amount ?? cur.amount) || 0) + (Number(r.creator_amount) || 0),
    order_id: r.order_id || cur.order_id,
    coupon: r.coupon || cur.coupon,
    expires_at: r.product_type === "course" ? later(cur.expires_at, r.expires_at) : cur.expires_at
  };
  const { error: uErr } = await supabaseAdmin.from("mp_purchases").update(patch).eq("id", cur.id);
  if (uErr) throw uErr;
  return { mode: "merged", id: cur.id };
}

/**
 * Does this buyer already own a (non-payment-page) product?
 * `buyOnce` is for digital products: they are stored as payment pages but are
 * bought once, so a buyer who already paid must not be charged again.
 */
export async function alreadyOwns(productType, productId, buyerId, { buyOnce = false } = {}) {
  if ((MULTI_BUY.has(productType) && !buyOnce) || !buyerId) return false;
  const { data } = await supabaseAdmin.from("mp_purchases").select("id, expires_at")
    .eq("product_type", productType).eq("product_id", productId).eq("buyer_id", buyerId).limit(1);
  const p = data?.[0];
  if (!p) return false;
  return !p.expires_at || new Date(p.expires_at) > new Date();
}
