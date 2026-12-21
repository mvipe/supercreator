import { supabaseAdmin, getUserFromRequest, isStaff } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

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
    const { data: settings } = await supabaseAdmin
      .from("mp_platform_settings")
      .select("*")
      .maybeSingle();

    const defaultSettings = {
      free_plan_commission: 30,
      pro_plan_commission: 10,
      pro_plan_price: 4.99,
    };

    const settingsObj = settings || defaultSettings;
    return NextResponse.json({
      settings: {
        free_plan_commission: Number(settingsObj.free_plan_commission ?? 30),
        pro_plan_commission: Number(settingsObj.pro_plan_commission ?? 10),
        pro_plan_price: Number(settingsObj.pro_plan_price ?? 4.99),
        free_payout_fee: Number(settingsObj.free_payout_fee ?? 8),
        pro_payout_fee: Number(settingsObj.pro_payout_fee ?? 4),
      },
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

    const { free_plan_commission, pro_plan_commission, pro_plan_price, free_payout_fee, pro_payout_fee } = await req.json();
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

    // Upsert settings (if exists, update; if not, insert)
    const base = {
      id: 1, // Single settings record
      free_plan_commission,
      pro_plan_commission,
      pro_plan_price,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    };
    const save = (row) => supabaseAdmin.from("mp_platform_settings").upsert(row, { onConflict: "id" }).select().single();
    let { data: settings, error } = await save({ ...base, free_payout_fee: fee(free_payout_fee, 8), pro_payout_fee: fee(pro_payout_fee, 4) });
    let warning = null;
    if (error && /payout_fee|schema cache/i.test(error.message || "")) {
      ({ data: settings, error } = await save(base));
      warning = "Saved, but payout fees need supabase/payout_fees_and_ads.sql — run it in Supabase.";
    }

    if (error) throw error;

    return NextResponse.json({
      success: true,
      warning,
      settings: {
        free_plan_commission: Number(settings.free_plan_commission ?? 30),
        pro_plan_commission: Number(settings.pro_plan_commission ?? 10),
        pro_plan_price: Number(settings.pro_plan_price ?? 4.99),
        free_payout_fee: Number(settings.free_payout_fee ?? 8),
        pro_payout_fee: Number(settings.pro_payout_fee ?? 4),
      },
    });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
