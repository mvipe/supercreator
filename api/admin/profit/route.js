import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, isStaff } from "@/lib/supabaseAdmin";
import { feePaise, grossPaise } from "@/lib/earnings";
import { adsConfigured, fetchAdInsights } from "@/lib/metaAds";
import { getPayoutFees, proMap, splitPayout } from "@/lib/payoutFees";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// All dates are India time (IST, +05:30).
const istDate = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (ymd, n) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function resolveRange(p) {
  const today = istDate();
  const r = p.get("range") || "today";
  if (r === "custom" && ISO.test(p.get("since") || "") && ISO.test(p.get("until") || "")) {
    let [since, until] = [p.get("since"), p.get("until")];
    if (since > until) [since, until] = [until, since];
    return { range: r, since, until };
  }
  if (r === "yesterday") return { range: r, since: addDays(today, -1), until: addDays(today, -1) };
  if (r === "7d") return { range: r, since: addDays(today, -6), until: today };
  if (r === "30d") return { range: r, since: addDays(today, -29), until: today };
  if (r === "this_month") return { range: r, since: `${today.slice(0, 8)}01`, until: today };
  return { range: "today", since: today, until: today };
}

async function rows(table, filter) {
  try {
    let q = supabaseAdmin.from(table).select("*");
    q = filter(q);
    const { data, error } = await q.limit(20000);
    if (error) throw error;
    return data || [];
  } catch { return []; }
}

export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!(await isStaff(user))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const { range, since, until } = resolveRange(new URL(req.url).searchParams);
  const from = `${since}T00:00:00+05:30`;
  const to = `${addDays(until, 1)}T00:00:00+05:30`;
  const inRange = (col) => (q) => q.gte(col, from).lt(col, to);

  const [orders, subs, credits, payouts] = await Promise.all([
    rows("mp_orders", (q) => inRange("created_at")(q.eq("status", "paid"))),
    rows("mp_sub_orders", (q) => inRange("created_at")(q.eq("status", "paid"))),
    rows("mp_ai_credit_orders", (q) => inRange("created_at")(q.eq("status", "paid"))),
    rows("mp_payouts", (q) => inRange("processed_at")(q.eq("status", "paid")))
  ]);

  // Payout fees: saved snapshot, else today's fee for the creator's plan.
  const missing = payouts.filter((p) => p.fee_amount == null);
  const [fees, pro] = missing.length ? await Promise.all([getPayoutFees(), proMap(missing.map((p) => p.creator_id))]) : [null, {}];
  const payoutFee = (p) => (p.fee_amount != null ? Number(p.fee_amount) : splitPayout(p.amount, !!pro[p.creator_id], fees).feeAmount);

  // Daily buckets (IST) for the chart.
  const days = {};
  for (let d = since; d <= until; d = addDays(d, 1)) days[d] = { date: d, revenue: 0, spend: 0 };
  const bump = (iso, paise) => { const k = istDate(new Date(iso)); if (days[k]) days[k].revenue += paise / 100; };

  const sum = (list, fn, dateCol) => list.reduce((a, r) => { const v = fn(r); bump(r[dateCol], v); return a + v; }, 0);
  const salesFees = sum(orders, feePaise, "created_at");
  const subscriptions = sum(subs, (r) => Number(r.amount) || 0, "created_at");
  const aiCredits = sum(credits, (r) => Number(r.amount) || 0, "created_at");
  const payoutFees = sum(payouts, payoutFee, "processed_at");
  const gmv = orders.reduce((a, r) => a + grossPaise(r), 0);

  const revenue = (salesFees + subscriptions + aiCredits + payoutFees) / 100;

  let ads = null, adsError = null;
  if (adsConfigured()) {
    try {
      ads = await fetchAdInsights(since, until);
      for (const d of ads.daily) if (days[d.date]) days[d.date].spend = d.spend;
    } catch (e) { adsError = e.message; }
  }
  const spend = ads?.spend || 0;

  return NextResponse.json({
    range, since, until,
    revenue,
    breakdown: { salesFees: salesFees / 100, subscriptions: subscriptions / 100, aiCredits: aiCredits / 100, payoutFees: payoutFees / 100 },
    counts: { sales: orders.length, subscriptions: subs.length, aiCredits: credits.length, payouts: payouts.length },
    gmv: gmv / 100,
    adsConfigured: adsConfigured(), adsError, ads,
    spend,
    profit: revenue - spend,
    roas: spend > 0 ? revenue / spend : null,
    costPerSignup: spend > 0 && ads?.pixel?.registrations ? spend / ads.pixel.registrations : null,
    costPerPurchase: spend > 0 && ads?.pixel?.purchases ? spend / ads.pixel.purchases : null,
    daily: Object.values(days)
  });
}
