"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { heroSurface, SHEEN } from "@/lib/texture";
import ConnectPanel from "@/components/autodm/ConnectPanel";
import RuleModal from "@/components/autodm/RuleModal";

const TABS = ["automations", "activity", "insights"];

// One-tap starting points — the creator only adds their link.
const PRESETS = [
  { icon: "🔗", title: "Send my link", sub: "Comment LINK → get your store link", preset: { name: "LINK → my link", keywords: ["LINK"], match_mode: "contains", dm_text: "Hey! 👋 Here's the link you asked for:", button_label: "Open link" } },
  { icon: "📘", title: "Free guide", sub: "Comment GUIDE → get the PDF", preset: { name: "GUIDE → free guide", keywords: ["GUIDE"], match_mode: "contains", dm_text: "Here's your free guide 📘 Enjoy!", button_label: "Get the guide" } },
  { icon: "🎓", title: "Course enrolment", sub: "Comment COURSE → get the course page", preset: { name: "COURSE → course page", keywords: ["COURSE"], match_mode: "contains", dm_text: "Thanks for your interest! 🎓 Everything about the course is here:", button_label: "View course" } },
  { icon: "📅", title: "Book a call", sub: "Comment CALL → get your booking link", preset: { name: "CALL → booking", keywords: ["CALL"], match_mode: "contains", dm_text: "Let's talk! Pick a slot that works for you 📅", button_label: "Book a call" } }
];

const fmtNum = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("en-IN"));

const INSIGHT_LABELS = {
  reach: "Reach",
  accounts_engaged: "Accounts engaged",
  total_interactions: "Total interactions",
  profile_views: "Profile views",
  follower_count: "Followers"
};

const MEDIA_LABELS = {
  reach: "Reach",
  likes: "Likes",
  comments: "Comments",
  saved: "Saves",
  shares: "Shares",
  total_interactions: "Interactions"
};

const fmtWhen = (d) => {
  if (!d) return "—";
  const diff = (Date.now() - new Date(d)) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const STATUS_STYLE = {
  sent: "bg-teal-soft text-teal",
  replied: "bg-teal-soft text-teal",
  skipped: "bg-paper text-inkmuted",
  failed: "bg-danger/10 text-danger"
};

export default function AutoDM() {
  const { user } = useAuth();

  const [status, setStatus] = useState(null);
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ sent: 0, failed: 0, skipped: 0 });
  const [tab, setTab] = useState("automations");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, rule: null, preset: null });
  const [justConnected, setJustConnected] = useState(false);
  const [notice, setNotice] = useState({ text: "", ok: true });
  const [test, setTest] = useState({ comment: "", result: null, busy: false });
  const [insights, setInsights] = useState({ data: null, busy: false, loaded: false, error: "" });
  const [apiTest, setApiTest] = useState({ busy: false, data: null, error: "" });
  async function runApiTest() {
    setApiTest({ busy: true, data: null, error: "" });
    try { setApiTest({ busy: false, data: await apiFetch("/api/autodm/test-calls", {}), error: "" }); }
    catch (e) { setApiTest({ busy: false, data: null, error: e.message }); }
  }

  const load = useCallback(async () => {
    try {
      const [s, r, l] = await Promise.all([
        apiFetch("/api/instagram/account", undefined, "GET"),
        apiFetch("/api/autodm/rules", undefined, "GET").catch(() => ({ rules: [] })),
        apiFetch("/api/autodm/logs", undefined, "GET").catch(() => ({ logs: [], stats: {} }))
      ]);
      setStatus(s);
      setRules(r.rules || []);
      setLogs(l.logs || []);
      setStats(l.stats || { sent: 0, failed: 0, skipped: 0 });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (user) load(); }, [user, load]);

  // Read the OAuth callback result off the URL, then clean it up. Done on the
  // client (not useSearchParams) so the route still prerenders.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const connected = p.get("connected");
    const error = p.get("error");
    if (connected) { setNotice({ text: `Instagram connected${connected !== "1" ? ` as @${connected}` : ""} 🎉 Now create your first automation.`, ok: true }); setJustConnected(true); }
    if (error) setNotice({ text: error, ok: false });
    if (connected || error) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  const account = status?.account;
  const liveCount = useMemo(() => rules.filter((r) => r.active).length, [rules]);
  const totalSent = useMemo(() => rules.reduce((a, r) => a + (r.sent_count || 0), 0), [rules]);

  async function toggle(rule) {
    setRules((rs) => rs.map((r) => (r.id === rule.id ? { ...r, active: !r.active } : r)));
    try { await apiFetch(`/api/autodm/rules/${rule.id}`, { active: !rule.active }, "PATCH"); }
    catch { load(); }
  }

  async function remove(rule) {
    if (!confirm(`Delete "${rule.name}"? Its activity history is kept.`)) return;
    setRules((rs) => rs.filter((r) => r.id !== rule.id));
    try { await apiFetch(`/api/autodm/rules/${rule.id}`, undefined, "DELETE"); }
    catch { load(); }
  }

  function saved(rule) {
    setRules((rs) => (rs.some((r) => r.id === rule.id) ? rs.map((r) => (r.id === rule.id ? rule : r)) : [rule, ...rs]));
  }

  const loadInsights = useCallback(async () => {
    setInsights((s) => ({ ...s, busy: true, error: "" }));
    try {
      const res = await apiFetch("/api/instagram/insights", undefined, "GET");
      setInsights({ data: res, busy: false, loaded: true, error: res?.error || "" });
    } catch (e) {
      setInsights({ data: null, busy: false, loaded: true, error: e.message || "Could not load insights." });
    }
  }, []);

  // Pull insights the first time the tab is opened (and let it be refreshed).
  useEffect(() => {
    if (tab === "insights" && account && !insights.loaded && !insights.busy) loadInsights();
  }, [tab, account, insights.loaded, insights.busy, loadInsights]);

  async function runTest() {
    setTest((t) => ({ ...t, busy: true, result: null }));
    try {
      const res = await apiFetch("/api/autodm/simulate", { comment: test.comment });
      setTest((t) => ({ ...t, busy: false, result: res }));
    } catch (e) {
      setTest((t) => ({ ...t, busy: false, result: { matched: false, error: e.message } }));
    }
  }

  return (
    <main>
      <section className="relative overflow-hidden px-6 pb-10 pt-8 text-white sm:px-8" style={heroSurface({ base: "#6228D7", tint: "#EE2A7B", accent: "#F9CE34", warm: "#EE2A7B" })}>
        <div className="pointer-events-none absolute inset-0" style={SHEEN} />
        <h1 className="relative font-display text-3xl font-bold drop-shadow-sm sm:text-4xl">AutoDM</h1>
        <p className="relative mt-1 max-w-lg text-sm text-white/75">
          Someone comments your keyword on Instagram — they get the link in their DMs a second later. No app for them to install.
        </p>
        <div className="relative mt-8 grid max-w-2xl gap-4 sm:grid-cols-3">
          <div className="rounded-card bg-white p-5 text-ink"><div className="text-xs font-semibold uppercase text-inkmuted">Live automations</div><div className="mt-1 font-display text-3xl font-bold">{liveCount}</div></div>
          <div className="rounded-card bg-white p-5 text-ink"><div className="text-xs font-semibold uppercase text-inkmuted">DMs sent</div><div className="mt-1 font-display text-3xl font-bold">{totalSent}</div></div>
          <div className="rounded-card bg-white p-5 text-ink"><div className="text-xs font-semibold uppercase text-inkmuted">Last 30 days</div><div className="mt-1 font-display text-3xl font-bold">{stats.sent || 0}</div></div>
        </div>
      </section>

      <section className="px-4 py-6 sm:px-8 sm:py-8">
        {notice.text && (
          <div className={`mb-5 flex items-start justify-between gap-3 rounded-card border p-4 text-sm ${notice.ok ? "border-teal/30 bg-teal-soft text-ink" : "border-danger/30 bg-danger/5 text-danger"}`}>
            <span>{notice.text}</span>
            <button onClick={() => setNotice({ text: "", ok: true })} className="text-inkmuted">✕</button>
          </div>
        )}

        {loading ? (
          <div className="card p-16 text-center text-sm text-inkmuted">Loading…</div>
        ) : (
          <>
            <ConnectPanel status={status} onChange={load} />

            {account && (
              <>
                <div className="mt-8 flex flex-wrap items-center gap-2">
                  {TABS.map((t) => (
                    <button key={t} onClick={() => setTab(t)}
                      className={`rounded-full border px-4 py-1.5 text-sm font-semibold capitalize ${tab === t ? "border-ink bg-ink text-white" : "border-line bg-white text-inkmuted hover:text-ink"}`}>
                      {t === "activity" ? `Activity (${logs.length})` : t === "insights" ? "Insights" : `Automations (${rules.length})`}
                    </button>
                  ))}
                  <button onClick={() => setModal({ open: true, rule: null, preset: null })} className="btn-brand ml-auto">New automation</button>
                </div>

                {tab === "automations" && (
                  <div className="mt-5 space-y-3">
                    {rules.length === 0 && (
                      <div className={`card p-6 sm:p-8 ${justConnected ? "ring-2 ring-brand/40" : ""}`}>
                        <h3 className="font-display text-lg font-bold">Create your first automation</h3>
                        <p className="mt-1 text-sm text-inkmuted">Pick a starting point — you&rsquo;ll just add your link and choose the post.</p>
                        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {PRESETS.map((p) => (
                            <button key={p.title} onClick={() => setModal({ open: true, rule: null, preset: p.preset })}
                              className="group rounded-xl border border-line bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
                              <span className="text-2xl">{p.icon}</span>
                              <span className="mt-2 block font-semibold">{p.title}</span>
                              <span className="mt-0.5 block text-xs text-inkmuted">{p.sub}</span>
                              <span className="mt-3 block text-xs font-bold text-brand">Use this →</span>
                            </button>
                          ))}
                        </div>
                        <button onClick={() => setModal({ open: true, rule: null, preset: null })} className="mt-4 text-sm font-semibold text-inkmuted hover:text-ink">Or start from scratch</button>
                      </div>
                    )}

                    {rules.map((r) => (
                      <div key={r.id} className="card flex flex-wrap items-center gap-4 p-4">
                        {r.media_thumbnail
                          ? <img src={r.media_thumbnail} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                          : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#F3E8FF] text-xl">💬</span>}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-[15px] font-bold">{r.name}</span>
                            <span className={`pill ${r.active ? "bg-teal-soft text-teal" : "bg-paper text-inkmuted"}`}>{r.active ? "Live" : "Paused"}</span>
                            {!r.media_id && <span className="pill bg-paper text-inkmuted">All posts</span>}
                          </div>
                          <p className="mt-1 truncate text-sm text-inkmuted">
                            {r.match_mode === "any" ? "Any comment" : (r.keywords || []).map((k) => `“${k}”`).join(", ")}
                            {" → "}{r.button_url ? r.button_url : (r.dm_text || "").slice(0, 60)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-inkmuted">{r.sent_count || 0} sent{r.last_sent_at ? ` · last ${fmtWhen(r.last_sent_at)}` : ""}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <button className="switch" data-on={r.active} onClick={() => toggle(r)}><span className="knob" /></button>
                          <button onClick={() => setModal({ open: true, rule: r, preset: null })} className="btn-ghost !px-3 !py-2 text-sm">Edit</button>
                          <button onClick={() => remove(r)} className="text-sm font-semibold text-inkmuted hover:text-danger">Delete</button>
                        </div>
                      </div>
                    ))}

                    {rules.length > 0 && (
                      <div className="card mt-6 p-5">
                        <h3 className="font-display text-base font-bold">Test a comment</h3>
                        <p className="mt-0.5 text-sm text-inkmuted">Runs the real matcher without sending anything on Instagram.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <input className="input max-w-sm" placeholder='e.g. "send me the LINK please"'
                            value={test.comment} onChange={(e) => setTest((t) => ({ ...t, comment: e.target.value }))} />
                          <button onClick={runTest} disabled={test.busy || !test.comment.trim()} className="btn-ghost">{test.busy ? "Checking…" : "Test"}</button>
                        </div>
                        {test.result && (
                          <div className="mt-3 rounded-[10px] bg-paper p-3.5 text-sm">
                            {test.result.matched ? (
                              <>
                                <div className="font-semibold text-teal">Matches “{test.result.rule.name}” on keyword “{test.result.keyword}”</div>
                                <div className="mt-1.5 whitespace-pre-wrap text-inkmuted">{test.result.dm.text}{test.result.dm.button_url ? `\n[${test.result.dm.button_label}] ${test.result.dm.button_url}` : ""}</div>
                                {test.result.comment_reply && <div className="mt-1.5 text-inkmuted">Public reply: {test.result.comment_reply}</div>}
                              </>
                            ) : (
                              <span className="text-inkmuted">{test.result.error || "No automation matches that comment."}</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="card mt-6 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold">Instagram connection check</h3>
                      <p className="mt-0.5 text-sm text-inkmuted">Checks profile, comments and messages access for @{account?.username}. Nothing is posted or sent.</p>
                    </div>
                    <button onClick={runApiTest} disabled={apiTest.busy} className="btn-ghost">{apiTest.busy ? "Checking…" : "Run check"}</button>
                  </div>
                  {apiTest.error && <p className="mt-3 text-sm text-danger">{apiTest.error}</p>}
                  {apiTest.data && (
                    <ul className="mt-3 space-y-2">
                      {apiTest.data.results.map((r) => (
                        <li key={r.permission} className="flex items-start gap-3 rounded-[10px] bg-paper p-3 text-sm">
                          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white ${r.ok ? "bg-teal" : "bg-danger"}`}>{r.ok ? "✓" : "!"}</span>
                          <span className="min-w-0"><b>{r.label}</b> <code className="text-[11px] text-inkmuted">{r.permission}</code><span className={`block text-xs ${r.ok ? "text-inkmuted" : "text-danger"}`}>{r.detail}</span></span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {tab === "activity" && (
                  <div className="card mt-5 overflow-x-auto">
                    <div className="grid min-w-[720px] grid-cols-12 gap-4 border-b border-line px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-inkmuted">
                      <div className="col-span-3">Who</div><div className="col-span-4">Comment</div>
                      <div className="col-span-2">Keyword</div><div className="col-span-2">Status</div><div className="col-span-1 text-right">When</div>
                    </div>
                    {logs.length === 0 && <div className="px-5 py-16 text-center text-sm text-inkmuted">Nothing yet. Activity shows up here the moment someone comments.</div>}
                    {logs.map((l) => (
                      <div key={l.id} className="grid min-w-[720px] grid-cols-12 items-center gap-4 border-b border-line px-5 py-3 text-sm last:border-0">
                        <div className="col-span-3 truncate font-semibold">{l.commenter_username ? `@${l.commenter_username}` : "Someone"}</div>
                        <div className="col-span-4 truncate text-inkmuted">{l.comment_text || "—"}</div>
                        <div className="col-span-2 truncate text-inkmuted">{l.matched_keyword || "—"}</div>
                        <div className="col-span-2">
                          <span className={`pill ${STATUS_STYLE[l.status] || "bg-paper text-inkmuted"}`} title={l.error || ""}>{l.status}</span>
                        </div>
                        <div className="col-span-1 text-right text-[11px] text-inkmuted">{fmtWhen(l.created_at)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "insights" && (
                  <div className="mt-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-bold">Account insights</h3>
                        <p className="mt-0.5 text-sm text-inkmuted">
                          Pulled live from Instagram for @{account?.username || "your account"}
                          {insights.data?.insights?.period_days ? ` · last ${insights.data.insights.period_days} days` : ""}.
                        </p>
                      </div>
                      <button onClick={loadInsights} disabled={insights.busy} className="btn-ghost">
                        {insights.busy ? "Refreshing…" : "Refresh"}
                      </button>
                    </div>

                    {insights.busy && !insights.data && (
                      <div className="card p-12 text-center text-sm text-inkmuted">Loading insights…</div>
                    )}

                    {insights.error && (
                      /permission|scope|insights/i.test(insights.error)
                        ? <div className="card p-5 text-sm text-inkmuted">Detailed insights will appear here once Instagram enables insights access for SuperCreators. Your AutoDM activity is in the <b>Activity</b> tab.</div>
                        : <div className="card p-5 text-sm text-danger">{insights.error}</div>
                    )}

                    {insights.data?.insights?.metrics && (
                      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
                        {Object.keys(INSIGHT_LABELS).map((key) => (
                          <div key={key} className="card p-5">
                            <div className="text-xs font-semibold uppercase text-inkmuted">{INSIGHT_LABELS[key]}</div>
                            <div className="mt-1 font-display text-2xl font-bold">{fmtNum(insights.data.insights.metrics[key])}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {insights.data?.media?.metrics && (
                      <div className="card p-5">
                        <h3 className="font-display text-base font-bold">Latest post</h3>
                        <p className="mt-0.5 text-sm text-inkmuted">Insights for your most recent post.</p>
                        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
                          {Object.keys(MEDIA_LABELS)
                            .filter((k) => insights.data.media.metrics[k] !== undefined)
                            .map((k) => (
                              <div key={k}>
                                <div className="text-xs font-semibold uppercase text-inkmuted">{MEDIA_LABELS[k]}</div>
                                <div className="mt-0.5 font-display text-xl font-bold">{fmtNum(insights.data.media.metrics[k])}</div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {insights.loaded && !insights.error && insights.data?.errors?.length > 0 && (
                      <div className="card p-4 text-[13px] text-inkmuted">
                        Some metrics weren’t available for this account: {insights.data.errors.map((e) => e.metric || e.scope).filter(Boolean).join(", ")}.
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>

      <RuleModal
        open={modal.open}
        rule={modal.rule}
        preset={modal.preset}
        account={account}
        onClose={() => setModal({ open: false, rule: null, preset: null })}
        onSaved={saved}
      />
    </main>
  );
}
