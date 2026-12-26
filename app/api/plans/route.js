import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { buildPlans, rupees } from "@/lib/plans";

export const dynamic = "force-dynamic";

// Public: plans, prices and commission for the home page, upgrade popup and
// Billing. Edited in Admin → Plans & pricing.
export async function GET() {
  let settings = null;
  try {
    // "*" so a column that hasn't been migrated yet can't fail the whole read.
    const { data, error } = await supabaseAdmin.from("mp_platform_settings").select("*").maybeSingle();
    if (error) console.error("[plans] settings read failed:", error.message);
    settings = data;
  } catch (e) { console.error("[plans] settings read failed:", e.message); }

  const all = buildPlans(settings, { includeDisabled: true });
  const free = all.find((p) => p.id === "free"), monthly = all.find((p) => p.id === "monthly");
  return NextResponse.json({
    plans: all.filter((p) => p.enabled),
    freePlanCommission: free.commission,
    proPlanCommission: monthly.commission,
    proPlanPriceRupees: monthly.price,
    proPlanPricePaise: Math.round(monthly.price * 100),
    proPlanPriceDisplay: rupees(monthly.price)
  });
}
