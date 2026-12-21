"use client";
/** Admin → Ads & Profit: Meta ad spend vs SuperCreators revenue for any date range. */
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/supabase";

const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["this_month", "This month"], ["custom", "Custom"]];
const rs = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const signed = (n) => (n < 0 ? "−" : "") + rs(Math.abs(n));
const rs2 = (n) => "₹" + (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const num = (n) => (Number(n) || 0).toLocaleString("en-IN");
const fmtDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Stat({ label, value, sub, tone }) {
  const color = tone === "good" ? "text-teal" : tone === "bad" ? "text-danger" : "text-ink";
  return (
    <div className="card p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-inkmuted">{label}</div>
      <div className={`mt-1 font-display text-3xl font-bold ${color}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-inkmuted">{sub}</div>}
    </div>
  );
}

export default function ProfitPanel() {
  const [range, setRange] = useState("today");
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (range === "custom" && (!since || !until)) return;
    setBusy(true); setErr("");
    try {
      const q = new URLSearchParams({ range, ...(range === "custom" ? { since, until } : {}) });
      setData(await apiFetch(`/api/admin/profit?${q}`, undefined, "GET"));
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }, [range, since, until]);

  useEffect(() => { load(); }, [load]);

  const d = data;
  const profitTone = d ? (d.profit >= 0 ? "good" : "bad") : undefined;
  const maxBar = d ? Math.max(1, ...d.daily.map((x) => Math.max(x.revenue, x.spend))) : 1;

  return (
    <section className="px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Ads &amp; Profit</h1>
          <p className="mt-1 text-sm text-inkmuted">Meta ad spend vs what SuperCreators earned. Dates are India time.</p>
        </div>
        <button onClick={load} disabled={busy} className="btn-ghost">{busy ? "Refreshing…" : "Refresh"}</button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {RANGES.map(([id, l]) => (
          <button key={id} onClick={() => setRange(id)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${range === id ? "border-ink bg-ink text-white" : "border-line bg-white text-inkmuted hover:text-ink"}`}>{l}</button>
        ))}
        {range === "custom" && (
          <span className="flex items-center gap-2">
            <input type="date" className="input !w-auto !py-1.5" value={since} onChange={(e) => setSince(e.target.value)} />
            <span className="text-inkmuted">to</span>
            <input type="date" className="input !w-auto !py-1.5" value={until} onChange={(e) => setUntil(e.target.value)} />
          </span>
        )}
      </div>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{err}</div>}
      {!d && !err && <div className="card mt-6 p-16 text-center text-sm text-inkmuted">{range === "custom" ? "Pick a start and end date." : "Loading…"}</div>}

      {d && (
        <>
          {!d.adsConfigured && (
            <div className="mt-5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92600A]">
              <b>Connect your Meta ad account to see ad spend.</b> Add <code>META_ADS_ACCESS_TOKEN</code> (system-user token with <code>ads_read</code>) and <code>META_AD_ACCOUNT_ID</code> in your hosting environment variables, then redeploy. Revenue below is already live.
            </div>
          )}
          {d.adsError && <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-danger"><b>Meta Ads error:</b> {d.adsError}</div>}
          {d.ads?.fxMissing && <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-danger">Your ad account is in {d.ads.currency}. Set <code>META_ADS_FX_INR</code> (rupees per 1 {d.ads.currency}) so spend converts to ₹.</div>}

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Ad spend" value={rs(d.spend)} sub={d.ads ? `${num(d.ads.impressions)} impressions · ${num(d.ads.clicks)} clicks` : "Meta not connected"} />
            <Stat label="SuperCreators revenue" value={rs(d.revenue)} sub={`${num(d.counts.sales)} sales · ${num(d.counts.subscriptions)} Pro`} />
            <Stat label={d.profit >= 0 ? "Profit" : "Loss"} value={rs(Math.abs(d.profit))} tone={profitTone} sub="Revenue − ad spend" />
            <Stat label="ROAS" value={d.roas != null ? `${d.roas.toFixed(2)}×` : "—"} sub={d.roas != null ? `₹${d.roas.toFixed(2)} back per ₹1 spent` : "No spend in this period"} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="font-display text-base font-bold">Where the revenue came from</h3>
              <div className="mt-3 space-y-2 text-sm">
                {[["Platform fee on sales", d.breakdown.salesFees, `${num(d.counts.sales)} sales · ${rs(d.gmv)} sold by creators`],
                  ["Pro subscriptions", d.breakdown.subscriptions, `${num(d.counts.subscriptions)} payments`],
                  ["Payout fees", d.breakdown.payoutFees, `${num(d.counts.payouts)} payouts paid`],
                  ["AI credit packs", d.breakdown.aiCredits, `${num(d.counts.aiCredits)} packs`]].map(([l, v, s]) => (
                  <div key={l} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2.5">
                    <span><span className="font-semibold">{l}</span><span className="block text-xs text-inkmuted">{s}</span></span>
                    <span className="font-bold">{rs2(v)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="font-display text-base font-bold">Meta Pixel results (from your ads)</h3>
              {d.ads ? (
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  {[["Sign-ups", num(d.ads.pixel.registrations), d.costPerSignup != null ? `${rs2(d.costPerSignup)} per sign-up` : ""],
                    ["Pro purchases", num(d.ads.pixel.purchases), d.costPerPurchase != null ? `${rs2(d.costPerPurchase)} per purchase` : ""],
                    ["Purchase value", rs(d.ads.pixel.purchaseValue), "as reported by Meta"],
                    ["Reach", num(d.ads.reach), `CTR ${d.ads.ctr.toFixed(2)}% · CPM ${rs2(d.ads.cpm)}`]].map(([l, v, s]) => (
                    <div key={l} className="rounded-lg bg-paper p-3">
                      <div className="text-xs font-semibold uppercase text-inkmuted">{l}</div>
                      <div className="mt-0.5 font-display text-xl font-bold">{v}</div>
                      {s && <div className="text-[11px] text-inkmuted">{s}</div>}
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-inkmuted">Shows sign-ups and Pro purchases your ads brought in, once the ad account is connected.</p>}
              <p className="mt-3 text-[11px] text-inkmuted">Meta reports these by attribution and can lag a few hours. “SuperCreators revenue” comes from your own database and is exact.</p>
            </div>
          </div>

          <div className="card mt-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Day by day</h3>
              <span className="flex gap-3 text-xs text-inkmuted"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-teal" />Revenue</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#F97316]" />Ad spend</span></span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="text-left text-[11px] uppercase tracking-wide text-inkmuted"><th className="pb-2">Date</th><th className="pb-2">Revenue</th><th className="pb-2">Ad spend</th><th className="pb-2 text-right">Profit</th></tr></thead>
                <tbody>
                  {[...d.daily].reverse().map((x) => (
                    <tr key={x.date} className="border-t border-line">
                      <td className="py-2 pr-3 font-semibold">{fmtDay(x.date)}</td>
                      <td className="py-2 pr-3"><div className="flex items-center gap-2"><span className="h-2 rounded-full bg-teal" style={{ width: `${(x.revenue / maxBar) * 120}px` }} />{rs(x.revenue)}</div></td>
                      <td className="py-2 pr-3"><div className="flex items-center gap-2"><span className="h-2 rounded-full bg-[#F97316]" style={{ width: `${(x.spend / maxBar) * 120}px` }} />{rs(x.spend)}</div></td>
                      <td className={`py-2 text-right font-bold ${x.revenue - x.spend >= 0 ? "text-teal" : "text-danger"}`}>{signed(x.revenue - x.spend)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
