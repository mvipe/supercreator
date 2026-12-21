import { NextResponse } from "next/server";
import { getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { getPayoutFees, proMap } from "@/lib/payoutFees";

export const dynamic = "force-dynamic";

/** The payout fee that applies to the signed-in creator right now. */
export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);
  const [fees, pro] = await Promise.all([getPayoutFees(), proMap([ownerId])]);
  const isPro = !!pro[ownerId];
  return NextResponse.json({ isPro, plan: isPro ? "pro" : "free", feePercent: isPro ? fees.pro : fees.free, fees });
}
