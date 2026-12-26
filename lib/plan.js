import { apiFetch } from "@/lib/supabase";
import { buildPlans, rupees } from "@/lib/plans";

/**
 * Fetch the current user's plan/admin status.
 * Returns {signedIn, admin, superAdmin, isPro, plan, planExpiresAt, blocked}.
 *
 * Always cache-busted: a stale read here is what made a fresh Pro upgrade
 * look like it had reverted to free.
 */
export async function fetchMe() {
  try {
    const me = await apiFetch(`/api/me?t=${Date.now()}`, undefined, "GET");
    // Make a missing migration loud instead of letting it look like "Free".
    if (me?.warning) console.warn("[plan] /api/me degraded:", me.warning);
    return me;
  } catch (e) {
    // Returning a fake "free" here is why a Pro account could still render as
    // Free: any 500 became a silent downgrade. Keep the safe default, but flag
    // it so callers (and the console) can tell "unknown" from "actually free".
    console.warn("[plan] fetchMe failed:", e.message);
    return {
      signedIn: false, admin: false, superAdmin: false, isPro: false,
      plan: "free", planExpiresAt: null, commissionPercentage: 30,
      error: e.message
    };
  }
}

/** Plans, prices and commission. Falls back to the defaults if the API is down. */
export async function getPlanDetails() {
  try {
    const r = await apiFetch("/api/plans", undefined, "GET");
    if (Array.isArray(r.plans) && r.plans.length) return r;
    throw new Error("No plans returned.");
  } catch (e) {
    console.warn("[plan] getPlanDetails failed:", e.message);
    return DEFAULT_PLAN_DETAILS;
  }
}

const defaults = buildPlans(null);
export const DEFAULT_PLAN_DETAILS = {
  plans: defaults,
  freePlanCommission: defaults[0].commission,
  proPlanCommission: defaults[1].commission,
  proPlanPriceRupees: defaults[1].price,
  proPlanPricePaise: defaults[1].price * 100,
  proPlanPriceDisplay: rupees(defaults[1].price)
};

/** Calculate earnings after commission for a given amount */
export function calculateEarnings(amount, commissionPercentage) {
  const commission = (amount * commissionPercentage) / 100;
  const earnings = amount - commission;
  return { commission, earnings, commissionPercentage };
}