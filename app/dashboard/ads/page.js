"use client";
/**
 * Meta Ads — per-product ad spend, sales and profit for the creator's own
 * Facebook / Instagram ads, plus their Pixel + Conversions API setup.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { heroSurface, SHEEN } from "@/lib/texture";

const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["this_month", "This month"], ["custom", "Custom"]];
const rs = (n) => (n < 0 ? "−" : "") + "₹" + Math.round(Math.abs(Number(n) || 0)).toLocaleString("en-IN");
const num = (n) => (Number(n) || 0).toLocaleString("en-IN");
const FB_BLUE = "#1877F2";

function FbGlyph({ size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" /></svg>;
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-card bg-white p-5 text-ink shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-inkmuted">{label}</div>
      <div className={`mt-1 font-display text-3xl font-bold ${tone === "good" ? "text-teal" : tone === "bad" ? "text-danger" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-inkmuted">{sub}</div>}
    </div>
  );
}

export default function MetaAds() {
  const { user } = useAuth();
  const [acct, setAcct] = useState(null);
  const [range, setRange] = useState("7d");
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ text: "", ok: true });
  const [capi, setCapi] = useState("");

  const loadAccount = useCallback(async () => {
    try { setAcct(await apiFetch("/api/meta-ads/account", undefined, "GET")); }
    catch (e) { setNotice({ text: e.message, ok: false }); }
  }, []);

  const loadReport = useCallback(async () => {
    if (range === "custom" && (!since || !until)) return;
    setBusy("report");
    try {
      const q = new URLSearchParams({ range, ...(range === "custom" ? { since, until } : {}) });
      setReport(await apiFetch(`/api/meta-ads/report?${q}`, undefined, "GET"));
    } catch (e) { setNotice({ text: e.message, ok: false }); }
    setBusy("");
  }, [range, since, until]);

  useEffect(() => { if (user) loadAccount(); }, [user, loadAccount]);
  useEffect(() => { if (user) loadReport(); }, [user, loadReport]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("connected")) setNotice({ text: "Facebook connected 🎉 Your ad spend now shows next to each product.", ok: true });
    if (p.get("error")) setNotice({ text: p.get("error"), ok: false });
    if (p.get("connected") || p.get("error")) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  async function connect() {
    setBusy("connect");
    try { window.location.href = (await apiFetch("/api/meta-ads/connect", undefined, "GET")).url; }
    catch (e) { setNotice({ text: e.message, ok: false }); setBusy(""); }
  }
  async function pickAccount(id) {
    setBusy("acct");
    try { await apiFetch("/api/meta-ads/account", { adAccountId: id }); await loadAccount(); await loadReport(); }
    catch (e) { setNotice({ text: e.message, ok: false }); }
    setBusy("");
  }
  async function disconnect() {
    if (!confirm("Disconnect your Facebook ad account?")) return;
    await apiFetch("/api/meta-ads/account", undefined, "DELETE").catch(() => {});
    await loadAccount(); await loadReport();
  }
  async function assign(campaignId, productKey) {
    setBusy(`map-${campaignId}`);
    try { await apiFetch("/api/meta-ads/map", { campaignId, productKey }); await loadReport(); }
    catch (e) { setNotice({ text: e.message, ok: false }); }
    setBusy("");
  }
  async function saveCapi(remove = false) {
    setBusy("capi");
    try {
      await apiFetch("/api/meta-ads/capi", { token: remove ? "" : capi });
      setCapi(""); await loadAccount();
      setNotice({ text: remove ? "Conversions API token removed." : "Conversions API token saved — sales are now also sent to Meta from our server.", ok: true });
    } catch (e) { setNotice({ text: e.message, ok: false }); }
    setBusy("");
  }

  const t = report?.totals;
  const connected = acct?.connected && !acct?.expired;
  const titleOf = (key) => report?.catalog?.find((c) => c.key === key)?.title || (key === "ignore" ? "Ignored" : "—");

  return (
    <main>
      <section className="relative overflow-hidden px-6 pb-10 pt-8 text-white sm:px-8" style={heroSurface({ base: "#1D4ED8", tint: FB_BLUE, accent: "#60A5FA", warm: "#7C3AED" })}>
        <div className="pointer-events-none absolute inset-0" style={SHEEN} />
        <h1 className="relative font-display text-3xl font-bold drop-shadow-sm sm:text-4xl">Meta Ads</h1>
        <p className="relative mt-1 max-w-xl text-sm text-white/80">See what you spent on Facebook &amp; Instagram ads for each product, what it sold, and your real profit.</p>
        {t && (
          <div className="relative mt-7 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Ad spend" value={rs(t.spend)} sub={connected ? report.ads.adAccount?.name || "" : "Connect Facebook to see spend"} />
            <Stat label="Sales" value={rs(t.gross)} sub={`${num(t.sales)} orders`} />
            <Stat label={t.profit >= 0 ? "Profit" : "Loss"} value={rs(t.profit)} tone={t.profit >= 0 ? "good" : "bad"} sub="Your earnings − ad spend" />
            <Stat label="ROAS" value={t.roas != null ? `${t.roas.toFixed(2)}×` : "—"} sub={t.roas != null ? `₹${t.roas.toFixed(2)} sales per ₹1 spent` : "No ad spend in this period"} />
          </div>
        )}
      </section>

      <section className="space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        {notice.text && (
          <div className={`flex items-start justify-between gap-3 rounded-card border p-4 text-sm ${notice.ok ? "border-teal/30 bg-teal-soft" : "border-danger/30 bg-danger/5 text-danger"}`}>
            <span>{notice.text}</span><button onClick={() => setNotice({ text: "", ok: true })} className="text-inkmuted">✕</button>
          </div>
        )}
        {acct?.tableMissing && <div className="card p-4 text-sm text-danger">Setup pending: run <code>supabase/creator_meta_ads.sql</code> in Supabase.</div>}

        {/* ---------- connection ---------- */}
        {acct && !connected && (
          <div className="card grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: FB_BLUE }}><FbGlyph size={26} /></span>
              <h2 className="mt-4 font-display text-xl font-bold">{acct.expired ? "Reconnect your ad account" : "Connect your Facebook ad account"}</h2>
              <p className="mt-1 max-w-md text-sm text-inkmuted">Log in with the Facebook profile that runs your ads. We only <b>read</b> ad spend and results — we never create, edit or pay for ads.</p>
              {acct.configured ? (
                <button onClick={connect} disabled={busy === "connect"} className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white disabled:opacity-60" style={{ background: FB_BLUE }}>
                  <FbGlyph size={18} />{busy === "connect" ? "Opening Facebook…" : "Continue with Facebook"}
                </button>
              ) : <p className="mt-4 rounded-xl bg-paper p-3 text-sm text-inkmuted">Meta Ads connection is being set up. Please check back soon.</p>}
            </div>
            <ul className="space-y-3 rounded-2xl bg-paper p-5 text-sm">
              {[["Spend per product", "We match each ad's link to your course, event or page automatically."],
                ["Real profit", "Your earnings after platform fee, minus what the ads cost."],
                ["Any date", "Today, yesterday, last 7/30 days or your own dates."]].map(([a, b]) => (
                <li key={a} className="flex gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-soft text-[11px] font-bold text-teal">✓</span><span><b>{a}</b><span className="block text-xs text-inkmuted">{b}</span></span></li>
              ))}
            </ul>
          </div>
        )}

        {connected && (
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-full text-white" style={{ background: FB_BLUE }}><FbGlyph /></span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{acct.fbName || "Facebook"} <span className="pill ml-1 bg-teal-soft text-teal">Connected</span></div>
              <div className="text-xs text-inkmuted">Ad account</div>
            </div>
            <select className="input !w-auto" value={acct.adAccountId || ""} disabled={busy === "acct"} onChange={(e) => pickAccount(e.target.value)}>
              {!acct.adAccountId && <option value="">Choose an ad account…</option>}
              {acct.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency}){a.active ? "" : " · inactive"}</option>)}
            </select>
            <button onClick={disconnect} className="btn-ghost">Disconnect</button>
          </div>
        )}
        {report?.ads?.error && <div className="card border-danger/30 p-4 text-sm text-danger">{report.ads.error}</div>}

        {/* ---------- range ---------- */}
        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map(([id, l]) => (
            <button key={id} onClick={() => setRange(id)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${range === id ? "border-ink bg-ink text-white" : "border-line bg-white text-inkmuted hover:text-ink"}`}>{l}</button>
          ))}
          {range === "custom" && (
            <span className="flex items-center gap-2">
              <input type="date" className="input !w-auto !py-1.5" value={since} onChange={(e) => setSince(e.target.value)} />
              <span className="text-inkmuted">to</span>
              <input type="date" className="input !w-auto !py-1.5" value={until} onChange={(e) => setUntil(e.target.value)} />
            </span>
          )}
          {busy === "report" && <span className="text-sm text-inkmuted">Loading…</span>}
        </div>

        {/* ---------- per product ---------- */}
        {report && (
          <div className="card overflow-x-auto">
            <div className="flex items-center justify-between px-5 pt-5">
              <h3 className="font-display text-base font-bold">By product</h3>
              {t?.unassignedSpend > 0 && <span className="text-xs font-semibold text-[#B45309]">{rs(t.unassignedSpend)} of spend isn&rsquo;t linked to a product — assign it below</span>}
            </div>
            <table className="mt-3 w-full min-w-[820px] text-sm">
              <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-inkmuted">
                <th className="px-5 py-2.5">Product</th><th className="px-3 py-2.5 text-right">Ad spend</th><th className="px-3 py-2.5 text-right">Clicks</th>
                <th className="px-3 py-2.5 text-right">Orders</th><th className="px-3 py-2.5 text-right">Sales</th><th className="px-3 py-2.5 text-right">You earned</th>
                <th className="px-3 py-2.5 text-right">Profit</th><th className="px-3 py-2.5 text-right">ROAS</th><th className="px-5 py-2.5 text-right">Cost / order</th>
              </tr></thead>
              <tbody>
                {report.products.length === 0 && <tr><td colSpan={9} className="px-5 py-12 text-center text-inkmuted">No ad spend or sales in this period.</td></tr>}
                {report.products.map((p) => (
                  <tr key={p.key} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><div className="font-semibold">{p.title}</div><div className="text-xs text-inkmuted">{p.typeLabel}{p.metaPurchases ? ` · Pixel: ${num(p.metaPurchases)} purchases` : ""}</div></td>
                    <td className="px-3 py-3 text-right">{p.spend ? rs(p.spend) : "—"}</td>
                    <td className="px-3 py-3 text-right">{p.clicks ? num(p.clicks) : "—"}</td>
                    <td className="px-3 py-3 text-right">{num(p.sales)}</td>
                    <td className="px-3 py-3 text-right">{rs(p.gross)}</td>
                    <td className="px-3 py-3 text-right">{rs(p.net)}</td>
                    <td className={`px-3 py-3 text-right font-bold ${p.profit >= 0 ? "text-teal" : "text-danger"}`}>{rs(p.profit)}</td>
                    <td className="px-3 py-3 text-right">{p.roas != null ? `${p.roas.toFixed(2)}×` : "—"}</td>
                    <td className="px-5 py-3 text-right">{p.costPerSale != null ? rs(p.costPerSale) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-5 pb-4 pt-2 text-[11px] text-inkmuted">Sales &amp; earnings come from SuperCreators (exact). Spend comes from Meta for the same dates. “You earned” is after the platform fee.</p>
          </div>
        )}

        {/* ---------- day by day ---------- */}
        {report?.daily?.length > 0 && (() => {
          const max = Math.max(1, ...report.daily.map((d) => Math.max(d.gross, d.spend)));
          return (
            <div className="card overflow-x-auto p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">Day by day</h3>
                <span className="flex gap-3 text-xs text-inkmuted"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-teal" />Sales</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#1877F2]" />Ad spend</span></span>
              </div>
              <table className="mt-3 w-full min-w-[720px] text-sm">
                <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-inkmuted">
                  <th className="py-2">Date</th><th className="py-2">Ad spend</th><th className="py-2">Sales</th><th className="py-2 text-right">Orders</th><th className="py-2 text-right">You earned</th><th className="py-2 text-right">Profit</th><th className="py-2 text-right">ROAS</th>
                </tr></thead>
                <tbody>
                  {[...report.daily].reverse().map((d) => (
                    <tr key={d.date} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-3 font-semibold">{new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", weekday: "short" })}</td>
                      <td className="py-2.5 pr-3"><div className="flex items-center gap-2"><span className="h-2 rounded-full bg-[#1877F2]" style={{ width: `${(d.spend / max) * 110}px` }} />{d.spend ? rs(d.spend) : "—"}</div></td>
                      <td className="py-2.5 pr-3"><div className="flex items-center gap-2"><span className="h-2 rounded-full bg-teal" style={{ width: `${(d.gross / max) * 110}px` }} />{rs(d.gross)}</div></td>
                      <td className="py-2.5 text-right">{num(d.orders)}</td>
                      <td className="py-2.5 text-right">{rs(d.net)}</td>
                      <td className={`py-2.5 text-right font-bold ${d.profit >= 0 ? "text-teal" : "text-danger"}`}>{rs(d.profit)}</td>
                      <td className="py-2.5 text-right">{d.roas != null ? `${d.roas.toFixed(2)}×` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}

        {/* ---------- campaigns ---------- */}
        {report?.campaigns?.length > 0 && (
          <div className="card overflow-x-auto p-5">
            <h3 className="font-display text-base font-bold">Campaigns</h3>
            <p className="mt-0.5 text-sm text-inkmuted">We link ads to products from their website link. If one is wrong or not matched, pick the product here.</p>
            <table className="mt-3 w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-inkmuted"><th className="py-2">Campaign</th><th className="py-2 text-right">Spend</th><th className="py-2 text-right">Clicks</th><th className="py-2 pl-4">Product</th></tr></thead>
              <tbody>
                {report.campaigns.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3"><div className="font-semibold">{c.name}</div><div className="text-xs text-inkmuted">{c.manual ? "Set by you" : c.autoKey ? `Auto-matched: ${titleOf(c.autoKey)}` : c.autoKeys.length > 1 ? "Ads link to different products" : "Not matched"}</div></td>
                    <td className="py-2.5 text-right">{rs(c.spend)}</td>
                    <td className="py-2.5 text-right">{num(c.clicks)}</td>
                    <td className="py-2.5 pl-4">
                      <select className="input !py-1.5 text-sm" value={c.manual || ""} disabled={busy === `map-${c.id}`} onChange={(e) => assign(c.id, e.target.value || null)}>
                        <option value="">{c.autoKey ? `Automatic (${titleOf(c.autoKey)})` : "Automatic"}</option>
                        {report.catalog.map((p) => <option key={p.key} value={p.key}>{p.typeLabel}: {p.title}</option>)}
                        <option value="ignore">Not for my products (ignore)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ---------- tracking ---------- */}
        <div className="card grid gap-6 p-6 lg:grid-cols-2">
          <div>
            <h3 className="font-display text-base font-bold">Meta Pixel</h3>
            <p className="mt-1 text-sm text-inkmuted">Add your Pixel ID once in <Link href="/dashboard/store" className="font-semibold text-brand">Store settings</Link> and it runs on every product — store page, courses, events, locked content, payment pages, books and bookings. A course or product with its own Pixel ID uses that one instead.</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {["PageView & ViewContent when someone opens a product", "InitiateCheckout when they start paying", "Purchase with the exact ₹ amount after payment"].map((x) => (
                <li key={x} className="flex gap-2"><span className="text-teal">✓</span>{x}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-display text-base font-bold">Conversions API <span className="pill ml-1 bg-paper text-inkmuted">Recommended</span></h3>
            <p className="mt-1 text-sm text-inkmuted">Sends every sale to Meta from our server too, so purchases still count when a buyer&rsquo;s browser blocks the pixel. Meta counts each sale once.</p>
            {acct?.hasCapiToken ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-teal-soft p-3 text-sm"><span className="font-semibold text-teal">✓ Token saved</span><button onClick={() => saveCapi(true)} disabled={busy === "capi"} className="ml-auto text-xs font-semibold text-danger">Remove</button></div>
            ) : (
              <div className="mt-3 flex gap-2">
                <input className="input" type="password" autoComplete="off" placeholder="Paste Conversions API token" value={capi} onChange={(e) => setCapi(e.target.value)} />
                <button onClick={() => saveCapi(false)} disabled={busy === "capi" || !capi.trim()} className="btn-brand shrink-0">Save</button>
              </div>
            )}
            <p className="mt-2 text-[11px] text-inkmuted">Events Manager → your pixel → Settings → Conversions API → Generate access token.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
