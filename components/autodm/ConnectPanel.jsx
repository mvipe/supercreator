"use client";
/**
 * Connect Instagram — one button, Instagram's own login screen, back here.
 * No tokens, no developer settings: creators only ever see Instagram's
 * consent screen and their connected account.
 */
import { useState } from "react";
import { apiFetch } from "@/lib/supabase";

const IG_GRADIENT = "linear-gradient(45deg,#FEDA75 0%,#FA7E1E 25%,#D62976 50%,#962FBF 75%,#4F5BD5 100%)";

function IgGlyph({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);

const BEFORE = [
  {
    t: "Use a Creator or Business account",
    d: "AutoDM works with Instagram professional accounts.",
    how: "Instagram → Settings → Account type and tools → Switch to professional account."
  },
  {
    t: "Allow access to messages",
    d: "Lets AutoDM send the DM when someone comments.",
    how: "Instagram → Settings → Messages and story replies → Message controls → Connected tools → turn on “Allow access to messages”."
  },
  {
    t: "Log in with the account you want to automate",
    d: "You'll pick the account on Instagram's screen.",
    how: "If Instagram shows a different account, tap “Switch accounts” on the login screen."
  }
];

const ACCESS = [
  ["Your profile & posts", "Show your username and let you pick which post or reel to automate."],
  ["Comments on your posts", "Spot your keyword and post the public reply you set."],
  ["Messages", "Send the DM to people who comment your keyword — nothing else."]
];

export default function ConnectPanel({ status, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(-1);
  const account = status?.account;

  async function connect() {
    setBusy(true); setErr("");
    try {
      const res = await apiFetch("/api/instagram/connect", undefined, "GET");
      window.location.href = res.url; // Instagram login → back to /dashboard/autodm
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  async function disconnect() {
    if (!confirm(`Disconnect @${account?.username || "this account"}? Your automations stop until you connect again.`)) return;
    setBusy(true);
    try { await apiFetch("/api/instagram/account", undefined, "DELETE"); onChange(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  /* ---------------- connected ---------------- */
  if (account) {
    const expires = account.token_expires_at ? new Date(account.token_expires_at) : null;
    const daysLeft = expires ? Math.round((expires - Date.now()) / 86400000) : null;
    const needsReconnect = !!account.last_error || (daysLeft != null && daysLeft <= 7);

    return (
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 p-5">
          <span className="rounded-full p-[2.5px]" style={{ background: IG_GRADIENT }}>
            {account.profile_picture_url
              ? <img src={account.profile_picture_url} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} className="h-14 w-14 rounded-full border-[3px] border-white object-cover" />
              : <span className="flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-white bg-ink text-lg font-bold text-white">{(account.username || "i")[0].toUpperCase()}</span>}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg font-bold">@{account.username || account.ig_user_id}</span>
              {needsReconnect
                ? <span className="pill bg-danger/10 text-danger">Action needed</span>
                : <span className="pill bg-teal-soft text-teal"><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-teal align-middle" />Connected</span>}
            </div>
            <p className="mt-0.5 text-sm text-inkmuted">
              {account.followers_count != null ? `${Number(account.followers_count).toLocaleString("en-IN")} followers · ` : ""}
              {needsReconnect ? "Reconnect to keep your automations running." : "AutoDM is watching your comments."}
            </p>
          </div>
          <div className="flex gap-2">
            {needsReconnect && <button onClick={connect} disabled={busy} className="btn text-white" style={{ background: IG_GRADIENT }}>{busy ? "Opening…" : "Reconnect"}</button>}
            <button onClick={disconnect} disabled={busy} className="btn-ghost">Disconnect</button>
          </div>
        </div>
        {account.last_error && <div className="border-t border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{account.last_error}</div>}
        {err && <p className="border-t border-line px-5 py-3 text-sm text-danger">{err}</p>}
      </div>
    );
  }

  /* ---------------- not connected ---------------- */
  return (
    <div className="card overflow-hidden">
      <div className="grid lg:grid-cols-[1.15fr_1fr]">
        <div className="p-6 sm:p-8">
          <span className="grid h-14 w-14 place-items-center rounded-2xl text-white shadow-[0_12px_28px_-10px_rgba(214,41,118,0.6)]" style={{ background: IG_GRADIENT }}><IgGlyph size={28} /></span>
          <h2 className="mt-5 font-display text-2xl font-bold">Connect your Instagram</h2>
          <p className="mt-1.5 max-w-md text-sm text-inkmuted">
            Log in with Instagram and allow access — it takes about 30 seconds. After that, anyone who comments your keyword gets your link in their DMs instantly.
          </p>

          {status?.oauthProblem ? (
            <div className="mt-5 rounded-[10px] border border-line bg-paper p-4 text-sm">
              <div className="font-semibold">Instagram connection is being set up</div>
              <p className="mt-1 text-inkmuted">Please try again in a little while.</p>
              <details className="mt-2 text-xs text-inkmuted">
                <summary className="cursor-pointer font-semibold">Technical details (for the site admin)</summary>
                <p className="mt-1 break-words">{status.oauthProblem}</p>
              </details>
            </div>
          ) : (
            <button onClick={connect} disabled={busy || status?.oauth === false}
              className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_14px_30px_-12px_rgba(150,47,191,0.7)] transition-transform hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
              style={{ background: IG_GRADIENT }}>
              <IgGlyph size={20} />{busy ? "Opening Instagram…" : "Connect Instagram"}
            </button>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-inkmuted">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            You log in on Instagram. SuperCreators never sees your password.
          </p>
          {err && <p className="mt-3 text-sm text-danger">{err}</p>}

          <div className="mt-7">
            <div className="text-[11px] font-bold uppercase tracking-widest text-inkmuted">Before you connect</div>
            <ol className="mt-3 space-y-2">
              {BEFORE.map((b, i) => (
                <li key={b.t} className="rounded-xl border border-line">
                  <button type="button" onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-start gap-3 p-3 text-left">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{b.t}</span>
                      <span className="block text-xs text-inkmuted">{b.d}</span>
                    </span>
                    <span className="text-xs font-semibold text-brand">{open === i ? "Hide" : "How?"}</span>
                  </button>
                  {open === i && <p className="border-t border-line bg-paper px-3 py-2.5 text-xs leading-relaxed text-inkmuted">{b.how}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="border-t border-line bg-paper p-6 sm:p-8 lg:border-l lg:border-t-0">
          <div className="text-[11px] font-bold uppercase tracking-widest text-inkmuted">What AutoDM will use</div>
          <ul className="mt-3 space-y-3">
            {ACCESS.map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-soft text-teal"><Check /></span>
                <span><span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-inkmuted">{d}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-inkmuted">
            We never post, follow or read your other chats. Disconnect any time — your token is deleted. <a href="/privacy" className="font-semibold text-brand">Privacy policy</a>
          </p>

          {/* how it looks */}
          <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-start gap-2.5">
              <span className="h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-[#FDC4A5] to-[#E07A5F]" />
              <div className="rounded-2xl bg-[#F1F1F4] px-3 py-2 text-[13px]"><b>riya.k</b> LINK please 🙌</div>
            </div>
            <div className="my-2 text-center text-[10px] font-semibold uppercase tracking-widest text-inkmuted">1 second later · in DMs</div>
            <div className="ml-auto w-[85%] rounded-2xl rounded-br-md px-3 py-2 text-[13px] text-white" style={{ background: "linear-gradient(135deg,#7B3FE4,#D62976)" }}>
              Hey! Here&rsquo;s the link you asked for 👇
              <div className="mt-2 rounded-lg bg-white/20 py-1.5 text-center text-xs font-bold">Open link</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
