"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/supabase";
import { tenDigitPhone } from "@/lib/contact";

// =============================================================
// Phone OTP for checkout. The buyer types their mobile number, gets a
// 4-digit OTP by SMS, verifies it, and only then can pay. The server checks
// the resulting token, so this can't be skipped by calling the API directly.
//
//   const otp = usePhoneOtp(user);                // state lives in the parent
//   <PhoneOtpControls otp={otp} phone={form.phone} accent={…} />
//   otp.isVerified(form.phone)  /  otp.tokenFor(form.phone)
//
// A signed-in buyer whose account phone matches doesn't need an OTP.
// =============================================================

export function usePhoneOtp(user) {
  const [s, setS] = useState({ sentTo: "", code: "", token: "", verified: "", busy: "", err: "", cooldown: 0 });
  const set = (p) => setS((v) => ({ ...v, ...p }));
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);
  const startCooldown = (sec) => {
    clearInterval(timer.current);
    set({ cooldown: sec });
    timer.current = setInterval(() => setS((v) => {
      if (v.cooldown <= 1) { clearInterval(timer.current); return { ...v, cooldown: 0 }; }
      return { ...v, cooldown: v.cooldown - 1 };
    }), 1000);
  };

  const accountPhone = tenDigitPhone(user?.user_metadata?.phone || user?.phone || "");

  const isVerified = useCallback((phone) => {
    const d = tenDigitPhone(phone);
    if (d.length !== 10) return false;
    if (accountPhone && d === accountPhone) return true;
    return !!s.token && s.verified === d;
  }, [s.token, s.verified, accountPhone]);

  const tokenFor = useCallback((phone) => (s.verified === tenDigitPhone(phone) ? s.token : null), [s.verified, s.token]);

  async function send(phone, resend = false) {
    const d = tenDigitPhone(phone);
    if (!/^[6-9]\d{9}$/.test(d)) { set({ err: "Enter a valid 10-digit mobile number." }); return; }
    set({ busy: "send", err: "" });
    try {
      const res = await apiFetch("/api/checkout/otp", { action: resend ? "resend" : "send", phone: d });
      set({ sentTo: d, code: "", busy: "" });
      startCooldown(res.cooldown || 30);
    } catch (e) {
      const m = /(\d+)s/.exec(e.message || "");
      if (m) startCooldown(Number(m[1]));
      set({ busy: "", err: e.message });
    }
  }

  async function verify(phone) {
    const d = tenDigitPhone(phone);
    if (!/^\d{4,6}$/.test(s.code.trim())) { set({ err: "Enter the OTP sent to your phone." }); return; }
    set({ busy: "verify", err: "" });
    try {
      const res = await apiFetch("/api/checkout/otp", { action: "verify", phone: d, otp: s.code.trim() });
      if (!res?.phoneToken) throw new Error("Couldn't verify the OTP. Please try again.");
      set({ token: res.phoneToken, verified: d, busy: "", err: "" });
    } catch (e) {
      set({ busy: "", err: e.message });
    }
  }

  return { s, set, send, verify, isVerified, tokenFor, accountPhone };
}

/** Send / enter / verify controls, shown under the phone field. */
export function PhoneOtpControls({ otp, phone, accent = "#2E6EF7", inputCls = "input", inputStyle, muted = "#6B7280", disabled = false }) {
  const d = tenDigitPhone(phone);
  if (disabled) return null;
  if (otp.isVerified(phone)) {
    return <p className="text-xs font-semibold text-teal">✓ Phone number verified</p>;
  }
  const valid = /^[6-9]\d{9}$/.test(d);
  const sentHere = valid && otp.s.sentTo === d;

  return (
    <div className="space-y-2">
      {!sentHere ? (
        <button type="button" onClick={() => otp.send(d)} disabled={!valid || otp.s.busy === "send" || otp.s.cooldown > 0}
          className="w-full rounded-[10px] border px-3 py-2.5 text-sm font-semibold transition-opacity disabled:opacity-50"
          style={{ borderColor: accent, color: accent }}>
          {otp.s.busy === "send" ? "Sending OTP…" : otp.s.cooldown > 0 ? `Send OTP (${otp.s.cooldown}s)` : "Send OTP to verify number"}
        </button>
      ) : (
        <>
          <div className="flex gap-2">
            <input className={`${inputCls} text-center tracking-[0.4em]`} style={inputStyle} inputMode="numeric" maxLength={6}
              placeholder="Enter OTP" value={otp.s.code} autoFocus
              onChange={(e) => otp.set({ code: e.target.value.replace(/\D/g, ""), err: "" })}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); otp.verify(d); } }} />
            <button type="button" onClick={() => otp.verify(d)} disabled={otp.s.busy === "verify"}
              className="shrink-0 rounded-[10px] px-4 text-sm font-bold text-white disabled:opacity-60" style={{ background: accent }}>
              {otp.s.busy === "verify" ? "…" : "Verify"}
            </button>
          </div>
          <p className="flex items-center justify-between text-[11px]" style={{ color: muted }}>
            <span>OTP sent to +91 {d}</span>
            <button type="button" onClick={() => otp.send(d, true)} disabled={otp.s.cooldown > 0 || otp.s.busy === "send"}
              className="font-semibold disabled:opacity-50" style={{ color: accent }}>
              {otp.s.cooldown > 0 ? `Resend in ${otp.s.cooldown}s` : "Resend OTP"}
            </button>
          </p>
        </>
      )}
      {otp.s.err && <p className="text-xs text-red-500">{otp.s.err}</p>}
    </div>
  );
}
