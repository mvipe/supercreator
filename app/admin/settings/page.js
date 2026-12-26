"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { PlanCard, planCta, CommissionTable } from "@/components/landing/PlanCards";
import { buildPlans, cleanPlans, rupees, DEFAULT_SETTINGS, PLAN_IDS, FREE_ID } from "@/lib/plans";

// What each card is called in this form, whatever the admin names the plan.
const SLOT = { free: "Free plan", monthly: "Monthly plan", quarterly: "Quarterly plan", yearly: "Annual plan" };
const toForm = (s) => ({ ...s, plans: cleanPlans(s.plans) });

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [setup, setSetup] = useState("");   // SQL still to be run
  const [loadError, setLoadError] = useState("");
  const [settings, setSettings] = useState(toForm({ ...DEFAULT_SETTINGS, free_payout_fee: 8, pro_payout_fee: 4 }));

  useEffect(() => {
    checkSuperAdmin();
  }, [user]);

  const checkSuperAdmin = async () => {
    try {
      if (!user) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const me = await res.json();

      if (!me.superAdmin) {
        window.location.href = "/dashboard";
        return;
      }

      setIsSuperAdmin(true);
      loadSettings();
    } catch (error) {
      console.error("Superadmin check failed:", error);
      window.location.href = "/dashboard";
    }
  };

  const loadSettings = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch("/api/admin/settings", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not load settings.");
      setSettings(toForm(result.settings));
      setSetup(result.warning || "");
    } catch (error) {
      console.error("Error loading settings:", error);
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setMessage("Session expired. Please refresh.");
        setSaving(false);
        return;
      }

      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(settings),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to save");
      }

      setSetup(result.warning || "");
      if (result.warning) {
        // Keep what was typed: only part of it reached the database.
        setMessage(`✕ ${result.warning}`);
      } else {
        setSettings(toForm(result.settings));
        setMessage("✓ Saved. The home page and upgrade popup now show these plans.");
        setTimeout(() => setMessage(""), 4000);
      }
    } catch (error) {
      setMessage(`✕ ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center">Loading...</div>;
  }

  if (!isSuperAdmin) return null;

  if (loadError) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Couldn&apos;t load your plans</h1>
        <p className="mt-2 text-sm text-danger">{loadError}</p>
        <button onClick={() => { setLoadError(""); setLoading(true); loadSettings(); }} className="btn-brand mt-5">Try again</button>
      </main>
    );
  }

  const set = (key, value) => setSettings((s) => ({ ...s, [key]: value }));
  const setPlan = (id, key, value) => setSettings((s) => ({ ...s, plans: { ...s.plans, [id]: { ...s.plans[id], [key]: value } } }));
  // Same function the live site uses, so savings and the preview can't differ.
  const all = buildPlans(settings, { includeDisabled: true });
  const shown = all.filter((p) => p.enabled);
  const feeMismatch = settings.free_payout_fee !== settings.free_plan_commission || settings.pro_payout_fee !== settings.pro_plan_commission;

  return (
    <main className="min-h-screen bg-paper pb-28">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <a href="/admin" className="text-sm font-semibold text-inkmuted hover:text-ink">← Admin</a>
        <h1 className="mt-2 font-display text-3xl font-bold">Plans &amp; pricing</h1>
        <p className="mt-1 text-inkmuted">Plans, prices and commission for the home page, the upgrade popup and Billing.</p>

        {setup && <div className="mt-5 rounded-[8px] bg-[#FEF3C7] p-4 text-sm font-semibold text-[#92600A]">{setup}</div>}

        {/* Commission */}
        <section className="card mt-6 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Commission</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div>
              <div className="text-sm font-semibold">Commission shown on plans and recorded on each sale</div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <NumberField label="Free (%)" max="100" step="1" value={settings.free_plan_commission} onChange={(v) => set("free_plan_commission", v)} />
                <NumberField label="Premium (%)" max="100" step="1" value={settings.pro_plan_commission} onChange={(v) => set("pro_plan_commission", v)} />
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold">Payout fee deducted when a creator withdraws</div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <NumberField label="Free (%)" max="50" step="0.5" value={settings.free_payout_fee} onChange={(v) => set("free_payout_fee", v)} />
                <NumberField label="Premium (%)" max="50" step="0.5" value={settings.pro_payout_fee} onChange={(v) => set("pro_payout_fee", v)} />
              </div>
            </div>
          </div>
          {feeMismatch && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-[#FEF3C7] p-3.5 text-sm text-[#92600A]">
              <span>The payout fee is what creators actually pay. It doesn&apos;t match the commission on your plans, so the home page would show the wrong rate.</span>
              <button onClick={() => setSettings((s) => ({ ...s, free_payout_fee: s.free_plan_commission, pro_payout_fee: s.pro_plan_commission }))} className="btn-ghost shrink-0">Match payout fee</button>
            </div>
          )}
        </section>

        {/* Plans */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {PLAN_IDS.map((id) => {
            const p = settings.plans[id], live = all.find((x) => x.id === id);
            const priceKey = id === "monthly" ? settings.pro_plan_price : p.price;
            return (
              <section key={id} className={`card p-5 sm:p-6 ${p.enabled ? "" : "bg-paper"}`}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold">{SLOT[id]}</h2>
                  {id === FREE_ID ? <span className="text-xs font-semibold text-inkmuted">Always on</span> : (
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                      {p.enabled ? "On" : "Off"}
                      <button type="button" role="switch" aria-checked={p.enabled} aria-label={`Show ${SLOT[id]}`} className="switch" data-on={p.enabled} onClick={() => setPlan(id, "enabled", !p.enabled)}><span className="knob" /></button>
                    </label>
                  )}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <TextField label="Plan name" max={40} value={p.name} onChange={(v) => setPlan(id, "name", v)} />
                  {id === FREE_ID
                    ? <div><span className="label">Price</span><div className="py-2.5 text-sm text-inkmuted">₹0, always free</div></div>
                    : <NumberField label={`Price for ${live.length} (₹)`} step="1" min="1" value={priceKey}
                        onChange={(v) => (id === "monthly" ? set("pro_plan_price", v) : setPlan(id, "price", v))} />}
                </div>
                {id !== FREE_ID && live.months > 1 && (
                  <p className={`mt-2 text-sm font-semibold ${live.savePercent > 0 ? "text-teal" : "text-[#92600A]"}`}>
                    {live.savePercent > 0
                      ? `Saves ${live.savePercent}% against ${live.months} monthly payments (${rupees(live.compareAt)}). ${rupees(live.perMonth)}/month.`
                      : `No saving: ${live.months} monthly payments cost ${rupees(settings.pro_plan_price * live.months)}.`}
                  </p>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <TextField label="Short line under the name" max={120} value={p.tagline} onChange={(v) => setPlan(id, "tagline", v)} />
                  <TextField label="Badge (optional)" max={24} placeholder="Best value" value={p.badge} onChange={(v) => setPlan(id, "badge", v)} />
                </div>
                <label className="mt-4 block">
                  <span className="label">Features, one per line (up to 8)</span>
                  <textarea rows={4} className="input" value={p.features.join("\n")} onChange={(e) => setPlan(id, "features", e.target.value.split("\n"))} />
                </label>
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={settings.plans.highlight === id}
                    onChange={(e) => setSettings((s) => ({ ...s, plans: { ...s.plans, highlight: e.target.checked ? id : "" } }))} />
                  Highlight this plan
                </label>
              </section>
            );
          })}
        </div>

        {/* Preview */}
        <h2 className="mt-10 font-display text-lg font-bold">Home page preview</h2>
        <div className="mt-4 overflow-x-auto rounded-[8px] border border-line bg-white p-5" style={{ fontFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif" }}>
          <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(262px, 1fr))` }}>
            {shown.map((p) => <PlanCard key={p.id} plan={p} cta={planCta(p)} />)}
          </div>
          <div className="mt-6 min-w-[520px] max-w-[820px]"><CommissionTable free={shown.find((p) => !p.paid)} premium={shown.find((p) => p.paid)} /></div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-3 px-4 py-3 sm:px-6">
          {message && <span role="status" className={`mr-auto text-sm font-semibold ${message.startsWith("✓") ? "text-teal" : "text-danger"}`}>{message}</span>}
          <button onClick={handleSave} disabled={saving} className="btn-brand px-8">{saving ? "Saving…" : "Save changes"}</button>
        </div>
      </div>
    </main>
  );
}

function TextField({ label, value, onChange, max, placeholder }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" maxLength={max} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Lets the box be empty while typing; an empty box counts as 0. */
function NumberField({ label, value, onChange, ...rest }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type="number" min="0" inputMode="decimal" className="input" {...rest} value={value === 0 ? "" : value} placeholder="0" onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
