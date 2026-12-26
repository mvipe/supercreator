import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { ensureProfile, isProProfile, reconcilePro } from "@/lib/subscription";
import { buildPlans } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

    // Which plan? Only the id comes from the browser; the price never does.
    const { plan: planId = "monthly", extend = false } = await req.json().catch(() => ({}));

    // Make sure the profile exists BEFORE taking money, so the grant on the
    // way back out can never no-op.
    const prof = await ensureProfile(user);

    // Someone who already paid but was stranded on free shouldn't be charged
    // twice — settle it here and short-circuit.
    try { await reconcilePro(user, prof); } catch { /* non-fatal */ }

    const { data: fresh } = await supabaseAdmin.from("mp_profiles")
      .select("plan, plan_expires_at").eq("user_id", user.id).maybeSingle();
    // `extend` = a Premium creator renewing early or moving to a longer plan;
    // the new days are added after their current expiry.
    if (isProProfile(fresh) && !extend) {
      return NextResponse.json({ alreadyPro: true, planExpiresAt: fresh.plan_expires_at });
    }

    const { data: settings, error: settingsErr } = await supabaseAdmin
      .from("mp_platform_settings").select("*").maybeSingle();
    if (settingsErr) throw settingsErr; // never charge a guessed price

    const plan = buildPlans(settings).find((p) => p.id === planId && p.paid);
    if (!plan) return NextResponse.json({ error: "This plan isn't available right now. Please choose another one." }, { status: 400 });
    // Longer plans need supabase/pricing_plans.sql, or the order couldn't
    // remember how many days were paid for. Stop before any money moves.
    if (planId !== "monthly" && !(settings && "plans" in settings)) {
      console.error("[subscription] run supabase/pricing_plans.sql to sell the quarterly and annual plans");
      return NextResponse.json({ error: "This plan is being set up. Please choose the monthly plan or try again later." }, { status: 503 });
    }

    const amountPaise = Math.round(plan.price * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return NextResponse.json({ error: "Subscription price is misconfigured. Please contact support." }, { status: 500 });
    }

    const rzp = new Razorpay({ key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const order = await rzp.orders.create({ amount: amountPaise, currency: "INR", receipt: `sub_${Date.now()}`, notes: { plan: planId, days: String(plan.days) } });

    const row = { user_id: user.id, razorpay_order_id: order.id, amount: amountPaise, status: "created" };
    let { error } = await supabaseAdmin.from("mp_sub_orders").insert({ ...row, plan: planId, plan_days: plan.days });
    // Before the migration a monthly order is still fine: 30 days is the default.
    if (error && planId === "monthly" && /plan|schema cache/i.test(error.message || "")) ({ error } = await supabaseAdmin.from("mp_sub_orders").insert(row));
    if (error) throw error;

    return NextResponse.json({ orderId: order.id, amount: amountPaise, plan: planId, planName: plan.name, days: plan.days, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}