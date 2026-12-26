import { supabaseAdmin, getUserFromRequest, isStaff } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";
import { cleanPlans, buildPlans, DEFAULT_SETTINGS } from "@/lib/plans";

/** DB row → what the admin form edits. */
const forForm = (row) => ({
  free_plan_commission: Number(row?.free_plan_commission ?? DEFAULT_SETTINGS.free_plan_commission),
  pro_plan_commission: Number(row?.pro_plan_commission ?? DEFAULT_SETTINGS.pro_plan_commission),
  pro_plan_price: Number(row?.pro_plan_price ?? DEFAULT_SETTINGS.pro_plan_price),
  free_payout_fee: Number(row?.free_payout_fee ?? 8),
  pro_payout_fee: Number(row?.pro_payout_fee ?? 4),
  plans: cleanPlans(row?.plans),
});

// Which SQL file adds a column that isn't in the database yet.
const COLUMN_SQL = { plans: "pricing_plans.sql", free_payout_fee: "payout_fees_and_ads.sql", pro_payout_fee: "payout_fees_and_ads.sql" };

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is superadmin
    const { data: profile } = await supabaseAdmin
      .from("mp_profiles")
      .select("plan")
      .eq("user_id", user.id)
      .single();

    const superAdmin = profile?.plan === "superadmin" || await isStaff(user);
    if (!superAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Get platform settings
    const { data: settings, error } = await supabaseAdmin
      .from("mp_platform_settings")
      .select("*")
      .maybeSingle();
    // Don't show defaults as if they were the saved values: saving that form
    // would overwrite the real prices.
    if (error) throw error;

    return NextResponse.json({
      settings: forForm(settings),
      // The new plan fields can't be saved until this SQL has been run.
      warning: settings && !("plans" in settings) ? "Run supabase/pricing_plans.sql in Supabase to turn on the quarterly and annual plans." : null,
    });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is superadmin
    const { data: profile } = await supabaseAdmin
      .from("mp_profiles")
      .select("plan")
      .eq("user_id", user.id)
      .single();

    const superAdmin = profile?.plan === "superadmin" || await isStaff(user);
    if (!superAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { free_plan_commission, pro_plan_commission, pro_plan_price, free_payout_fee, pro_payout_fee, plans: rawPlans } = await req.json();
    const fee = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 50 ? Number(v) : d);

    // Validate commission rates
    if (
      typeof free_plan_commission !== "number" ||
      typeof pro_plan_commission !== "number" ||
      free_plan_commission < 0 ||
      free_plan_commission > 100 ||
      pro_plan_commission < 0 ||
      pro_plan_commission > 100 ||
      typeof pro_plan_price !== "number" ||
      pro_plan_price < 0
    ) {
      return NextResponse.json(
        { error: "Invalid settings values" },
        { status: 400 }
      );
    }

    const plans = rawPlans ? cleanPlans(rawPlans) : null;
    if (plans) {
      // Razorpay can't charge less than ₹1, so an enabled plan needs a real price.
      const bad = buildPlans({ pro_plan_price, plans }).find((p) => p.paid && !(p.price >= 1));
      if (bad) return NextResponse.json({ error: `Set a price of at least ₹1 for ${bad.name}, or turn it off.` }, { status: 400 });
    }

    // Upsert settings (if exists, update; if not, insert)
    const row = {
      id: 1, // Single settings record
      free_plan_commission,
      pro_plan_commission,
      pro_plan_price,
      free_payout_fee: fee(free_payout_fee, 8),
      pro_payout_fee: fee(pro_payout_fee, 4),
      ...(plans ? { plans } : {}),
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    };
    const save = () => supabaseAdmin.from("mp_platform_settings").upsert(row, { onConflict: "id" }).select().single();
    let { data: settings, error } = await save();
    // A column that isn't migrated yet: save everything else and say what to run.
    const missing = new Set();
    for (let i = 0; error && i < 3; i++) {
      const col = Object.keys(COLUMN_SQL).find((c) => c in row && new RegExp(`\\b${c}\\b`).test(error.message || ""));
      if (!col) break;
      missing.add(COLUMN_SQL[col]);
      delete row[col];
      ({ data: settings, error } = await save());
    }
    const warning = missing.size ? `Only part of this was saved. Run ${[...missing].map((f) => `supabase/${f}`).join(" and ")} in Supabase, then save again.` : null;

    if (error) throw error;

    return NextResponse.json({
      success: true,
      warning,
      settings: forForm(settings),
    });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
