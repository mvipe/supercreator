import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { grantPro, orderDays } from "@/lib/subscription";
import { awardReferral } from "@/lib/referrals";
import { sendCapiEvent } from "@/lib/metaCapi";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Incomplete payment details." }, { status: 400 });
    }

    // 1. Signature check — never trust the client.
    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    const ok = expected.length === razorpay_signature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay_signature));
    if (!ok) return NextResponse.json({ error: "Payment verification failed." }, { status: 400 });

    // 2. The order must be ours.
    const { data: order, error: orderErr } = await supabaseAdmin.from("mp_sub_orders").select("*")
      .eq("razorpay_order_id", razorpay_order_id).eq("user_id", user.id).maybeSingle();
    if (orderErr) throw orderErr;
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    // 3. Idempotency: a replay of an order we already *applied* is a no-op.
    //    An order marked paid but never applied still needs granting — that's
    //    exactly the case that used to strand people on the free plan.
    if (order.status === "paid" && order.applied_at) {
      const { data: prof } = await supabaseAdmin.from("mp_profiles")
        .select("plan, plan_expires_at").eq("user_id", user.id).maybeSingle();
      // Return whatever the profile says now. Granting again here would let one
      // old payment be replayed for free days after the plan had expired.
      return NextResponse.json({ ok: true, plan: prof?.plan || "free", planExpiresAt: prof?.plan_expires_at || null, alreadyApplied: true });
    }

    // 4. Grant Pro FIRST. If this throws we leave the order un-applied so a
    //    retry (or /api/me's reconcile) can pick it up — money is never taken
    //    without the plan eventually landing.
    const { plan, planExpiresAt } = await grantPro(user, { days: orderDays(order) });

    // 5. Only now mark the order settled.
    const { error: updErr } = await supabaseAdmin.from("mp_sub_orders").update({
      status: "paid",
      razorpay_payment_id,
      applied_at: new Date().toISOString()
    }).eq("id", order.id);
    if (updErr) throw updErr;

    // 6. Refer & Earn — reward whoever referred this creator, if the admin's
    //    settings say a Pro payment earns one. Never blocks the response.
    await awardReferral({ referredUserId: user.id, event: "subscription", orderId: order.id, paymentPaise: order.amount });

    // 7. Meta Conversions API — server copy of the Pixel "Purchase" (same event id).
    await sendCapiEvent(req, { name: "Purchase", eventId: razorpay_order_id, value: (order.amount || 0) / 100, user, contentName: "SuperCreators Pro" });

    return NextResponse.json({ ok: true, plan, planExpiresAt });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}