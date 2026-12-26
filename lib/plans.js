// =============================================================
// SuperCreators — one place that defines the subscription plans.
//
// Everything a visitor or creator sees about plans (home page pricing, the
// upgrade popup, Billing) and what they're charged comes from here:
//
//   • defaults below                       → used until an admin edits them
//   • mp_platform_settings.plans (jsonb)   → admin edits (Admin → Plans & pricing)
//   • mp_platform_settings.pro_plan_price  → the monthly price (unchanged column)
//   • mp_platform_settings.*_commission    → Free / Premium commission
//
// Savings are always calculated from the monthly price, never typed in, so
// "Save 30%" can't disagree with the prices. No imports: safe on client + server.
// =============================================================

export const FREE_ID = "free";
export const PAID_IDS = ["monthly", "quarterly", "yearly"];
export const PLAN_IDS = [FREE_ID, ...PAID_IDS];

/** Fixed per plan: how long one payment lasts and how it's worded. */
export const PLAN_TERMS = {
  monthly: { days: 30, months: 1, per: "month", length: "1 month" },
  quarterly: { days: 90, months: 3, per: "3 months", length: "3 months" },
  yearly: { days: 365, months: 12, per: "year", length: "12 months" }
};

export const DEFAULT_SETTINGS = { free_plan_commission: 8, pro_plan_commission: 4, pro_plan_price: 299 };

export const DEFAULT_PLANS = {
  highlight: "yearly",
  free: {
    name: "Free", enabled: true, badge: "",
    tagline: "Start selling today, pay nothing upfront.",
    features: ["Unlimited products, no listing charge", "Courses, ebooks, webinars and 1:1 calls", "UPI and card checkout", "Withdraw to bank or UPI within 24 hours"]
  },
  monthly: {
    name: "Premium Monthly", enabled: true, badge: "",
    tagline: "Lower commission, one month at a time.",
    features: ["Everything in Free", "Lower commission on every sale", "No auto-debit, renew when you want"]
  },
  quarterly: {
    name: "Premium Quarterly", enabled: true, badge: "", price: 799,
    tagline: "Three months of Premium in one payment.",
    features: ["Everything in Free", "Lower commission on every sale", "One payment for 3 months"]
  },
  yearly: {
    name: "Gold Annual", enabled: true, badge: "Best value", price: 2499,
    tagline: "A full year of Premium at the lowest price.",
    features: ["Everything in Free", "Lower commission on every sale", "One payment for 12 months"]
  }
};

const text = (v, max, fallback) => (typeof v === "string" ? v.trim().slice(0, max) : fallback);
const price = (v, fallback) => { const n = Number(v); return v != null && v !== "" && Number.isFinite(n) && n >= 0 && n <= 1000000 ? Math.round(n * 100) / 100 : fallback; };
const percent = (v, fallback) => { const n = Number(v); return v != null && Number.isFinite(n) && n >= 0 && n <= 100 ? n : fallback; };

/** Clean a raw `plans` value (from the DB or the admin form) onto the defaults. */
export function cleanPlans(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const id of PLAN_IDS) {
    const d = DEFAULT_PLANS[id], p = src[id] && typeof src[id] === "object" ? src[id] : {};
    out[id] = {
      name: text(p.name, 40, "") || d.name,
      enabled: id === FREE_ID ? true : p.enabled !== false,
      badge: text(p.badge, 24, d.badge),
      tagline: text(p.tagline, 120, d.tagline),
      features: Array.isArray(p.features) ? p.features.map((f) => text(f, 90, "")).filter(Boolean).slice(0, 8) : d.features
    };
    if (d.price != null) out[id].price = price(p.price, d.price);
  }
  out.highlight = PLAN_IDS.includes(src.highlight) || src.highlight === "" ? src.highlight : DEFAULT_PLANS.highlight;
  return out;
}

/** Settings row (or null) → the full, ready-to-show list of plans. */
export function buildPlans(settings, { includeDisabled = false } = {}) {
  const s = settings || {};
  const plans = cleanPlans(s.plans);
  const freeCommission = percent(s.free_plan_commission, DEFAULT_SETTINGS.free_plan_commission);
  const paidCommission = percent(s.pro_plan_commission, DEFAULT_SETTINGS.pro_plan_commission);
  const monthly = price(s.pro_plan_price, DEFAULT_SETTINGS.pro_plan_price);

  return PLAN_IDS.map((id) => {
    const p = plans[id];
    const base = { id, name: p.name, tagline: p.tagline, badge: p.badge, features: p.features, enabled: p.enabled, highlight: plans.highlight === id };
    if (id === FREE_ID) return { ...base, paid: false, price: 0, commission: freeCommission, compareAt: null, savePercent: 0, perMonth: 0 };
    const t = PLAN_TERMS[id];
    const amount = id === "monthly" ? monthly : p.price;
    const full = monthly * t.months;
    const savePercent = t.months > 1 && full > amount ? Math.round((1 - amount / full) * 100) : 0;
    return {
      ...base, paid: true, price: amount, commission: paidCommission, ...t,
      compareAt: savePercent > 0 ? full : null, savePercent,
      perMonth: Math.round(amount / t.months)
    };
  }).filter((p) => includeDisabled || p.enabled);
}

/** ₹2,499 (paise shown only when there are any). */
export const rupees = (n) => {
  const v = Number(n) || 0;
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
