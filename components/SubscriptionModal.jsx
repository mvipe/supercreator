"use client";
import { useState, useEffect } from "react";
import { trackPlatform } from "@/lib/metaPixel";
import { apiFetch } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { getPlanDetails, DEFAULT_PLAN_DETAILS } from "@/lib/plan";
import { rupees } from "@/lib/plans";
import { heroSurface } from "@/lib/texture";

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * @param {string}  [initialPlan]  plan id to preselect ("monthly" | "quarterly" | "yearly")
 * @param {boolean} [extend]       already on Premium: add the new days after the current expiry
 */
export default function SubscriptionModal({ onClose, onSuccess, onFree, initialPlan, extend = false }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState("");
  const [plans, setPlans] = useState(DEFAULT_PLAN_DETAILS.plans);
  const [picked, setPicked] = useState(initialPlan || "");

  useEffect(() => {
    let mounted = true;
    async function loadDetails() {
      try {
        const details = await getPlanDetails();
        if (mounted) setPlans(details.plans);
      } catch (error) {
        console.error("Failed to load plan details:", error);
      }
    }
    loadDetails();
    return () => { mounted = false; };
  }, []);

  /**
   * Verify with retries. The payment is already captured by the time this
   * runs, so a flaky network must not strand the user on the free plan —
   * back off and try again before surfacing anything.
   */
  async function verifyWithRetry(resp, attempts = 4) {
    let lastErr;
    for (let i = 0; i < attempts; i++) {
      try {
        return await apiFetch("/api/subscription/verify", resp);
      } catch (ex) {
        lastErr = ex;
        // A rejected signature is final — don't hammer it.
        if (/verification failed/i.test(ex.message)) throw ex;
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
    throw lastErr;
  }

  async function upgrade() {
    setBusy(true); setErr("");
    try {
      const res = await apiFetch("/api/subscription/order", { plan: selected.id, extend });
      if (res.alreadyPro) {
        onSuccess?.();
        return;
      }
      const ok = await loadRazorpay();
      if (!ok) throw new Error("Could not load Razorpay. Check your connection.");
      const rzp = new window.Razorpay({
        key: res.keyId,
        order_id: res.orderId,
        amount: res.amount,
        currency: "INR",
        name: "SuperCreators Premium",
        description: `${res.planName}, ${res.days} days`,
        prefill: { contact: user?.user_metadata?.phone || "" },
        theme: { color: "#2E6EF7" },
        handler: async (resp) => {
          setStatus("Confirming your payment…");
          try {
            await verifyWithRetry(resp);
            // Meta Pixel: Pro purchase. Same event id as the server (CAPI) → counted once.
            trackPlatform("Purchase", { value: (res.amount || 0) / 100, currency: "INR", content_name: "SuperCreators Pro", content_type: "product", content_ids: ["pro"] }, resp.razorpay_order_id);
            setStatus("");
            onSuccess?.();
          } catch (ex) {
            setStatus("");
            // Money is taken but the plan didn't land. Give them the payment
            // ID and tell them a refresh will pick it up — /api/me reconciles
            // paid-but-ungranted orders on its own.
            setErr(
              `${ex.message} Your payment (${resp.razorpay_payment_id}) went through — ` +
              `refresh this page in a moment and your Premium plan should appear. ` +
              `If it doesn't, contact support with that payment ID.`
            );
            setBusy(false);
          }
        },
        modal: { ondismiss: () => { setBusy(false); setStatus(""); } },
      });
      rzp.on("payment.failed", (r) => { setErr(r.error?.description || "Payment failed."); setBusy(false); setStatus(""); });
      rzp.open();
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
      setStatus("");
    }
  }

  const publishFree = () => {
    onFree?.();
  };

  const free = plans.find((p) => !p.paid);
  const paid = plans.filter((p) => p.paid);
  // The plan they picked, else the one the admin highlights, else the first.
  const selected = paid.find((p) => p.id === picked) || paid.find((p) => p.highlight) || paid[0];

  return (
    <div className="fixed inset-0 z-[60] !m-0 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-2xl bg-white sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative overflow-hidden px-6 pb-5 pt-7 text-white" style={heroSurface()}>
          <div className="flex items-start justify-between">
            <div className="font-display text-3xl font-bold">{extend ? "Extend your Premium plan" : "Choose your creator plan"}</div>
            <button onClick={onClose} className="rounded-lg p-1 text-white/70 hover:bg-white/10" aria-label="Close">✕</button>
          </div>
          <p className="mt-2 text-sm text-white/80">
            {extend ? "The new days are added after your current plan ends."
              : selected ? `Publish free with ${free.commission}% commission, or go Premium and pay ${selected.commission}%.`
              : `Publish free with ${free.commission}% commission.`}
          </p>
        </div>

        <div className={`grid gap-4 p-6 ${extend || !selected ? "" : "sm:grid-cols-[1fr_1.35fr]"}`}>
          {!extend && (
            <div className="flex flex-col rounded-2xl border border-line p-5">
              <div className="text-base font-bold text-ink">{free.name}</div>
              <div className="mt-1 text-sm text-inkmuted">{free.tagline}</div>
              <PlanFacts plan={free} />
              <div className="mt-auto pt-6">
                {onFree ? (
                  <button onClick={() => onFree()} disabled={busy} className="btn-ghost w-full py-3">Publish as Free</button>
                ) : (
                  <div className="w-full rounded-[8px] border border-line py-3 text-center text-sm font-semibold text-inkmuted">You're on this plan</div>
                )}
              </div>
            </div>
          )}

          {selected && (
            <div className="order-first flex flex-col rounded-2xl border-2 border-brand p-5 sm:order-none">
              <div role="radiogroup" aria-label="Premium plan" className="space-y-2.5">
                {paid.map((p) => {
                  const on = p.id === selected.id;
                  return (
                    <button key={p.id} type="button" role="radio" aria-checked={on} disabled={busy} onClick={() => setPicked(p.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${on ? "border-brand bg-brand-soft" : "border-line hover:border-brand/50"}`}>
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-brand" : "border-line"}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink">{p.name}</span>
                        <span className="block text-xs text-inkmuted">{p.length}{p.savePercent > 0 ? ` · ${rupees(p.perMonth)}/month` : ""}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-base font-bold text-ink">{rupees(p.price)}</span>
                        {p.savePercent > 0 && <span className="block text-xs font-bold text-teal">Save {p.savePercent}%</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <PlanFacts plan={selected} />
              <div className="mt-auto pt-6">
                <button onClick={upgrade} disabled={busy} className="btn-brand w-full py-3">
                  {busy ? (status || "Processing…") : `${extend ? "Extend with" : "Get"} ${selected.name} for ${rupees(selected.price)}`}
                </button>
              </div>
            </div>
          )}
        </div>
        {err && <div className="border-t border-line px-6 py-4 text-sm text-danger">{err}</div>}
      </div>
    </div>
  );
}

function PlanFacts({ plan }) {
  return (
    <div className="mt-4 text-sm">
      <div className="flex items-center justify-between border-t border-line py-2.5"><span className="text-inkmuted">Commission</span><b>{plan.commission}%</b></div>
      <div className="flex items-center justify-between border-t border-line py-2.5"><span className="text-inkmuted">You keep on ₹1,000</span><b>{rupees(1000 - plan.commission * 10)}</b></div>
      <ul className="space-y-1.5 border-t border-line pt-3 text-inkmuted">
        {plan.features.map((f, i) => <li key={i} className="flex gap-2"><span className="text-teal">✓</span>{f}</li>)}
      </ul>
    </div>
  );
}
