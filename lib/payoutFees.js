// Payout fee by plan. Free creators pay FREE% on each withdrawal, Pro creators
// PRO% (defaults 8% / 4%, editable in Admin → Settings). Server only.
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isProProfile } from "@/lib/subscription";

export const DEFAULT_PAYOUT_FEES = { free: 8, pro: 4 };

export async function getPayoutFees() {
  try {
    const { data, error } = await supabaseAdmin.from("mp_platform_settings")
      .select("free_payout_fee, pro_payout_fee").eq("id", 1).maybeSingle();
    if (error) throw error;
    return {
      free: Number(data?.free_payout_fee ?? DEFAULT_PAYOUT_FEES.free),
      pro: Number(data?.pro_payout_fee ?? DEFAULT_PAYOUT_FEES.pro)
    };
  } catch {
    return { ...DEFAULT_PAYOUT_FEES }; // columns not migrated yet
  }
}

const PROFILE_COLS = ["user_id, plan, plan_expires_at, is_admin, is_super_admin", "user_id, plan, plan_expires_at, is_super_admin", "user_id, plan, plan_expires_at"];

/** { [user_id]: true|false } — true when the creator is on an active Pro plan. */
export async function proMap(userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length) return {};
  for (const cols of PROFILE_COLS) {
    const { data, error } = await supabaseAdmin.from("mp_profiles").select(cols).in("user_id", ids);
    if (!error) return Object.fromEntries((data || []).map((p) => [p.user_id, isProProfile(p)]));
  }
  return {};
}

/** Split a payout (paise) into fee + net for a plan. */
export function splitPayout(paise, isPro, fees) {
  const feePercent = Number(isPro ? fees.pro : fees.free) || 0;
  const feeAmount = Math.round((Number(paise) || 0) * feePercent / 100);
  return { plan: isPro ? "pro" : "free", feePercent, feeAmount, netAmount: Math.max(0, (Number(paise) || 0) - feeAmount) };
}
