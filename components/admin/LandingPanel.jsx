"use client";
/**
 * Admin → Landing page.
 * Admins add creator showcase cards, reviews (text post / video / image / chat)
 * and the hero phone photo. They only fill content fields + uploads; the
 * frame each item renders in is fixed (same components as the live page),
 * and the live preview on the right shows exactly what visitors will see.
 */
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/supabase";
import { uploadImage, uploadVideo } from "@/lib/courseModel";
import { useAuth } from "@/components/AuthProvider";
import { CreatorCard, ReviewCard, ACCENTS } from "@/components/landing/Cards";

const SECTIONS = [["creator", "Creator showcase"], ["review", "Reviews"], ["hero", "Hero photo"]];
const REVIEW_KINDS = [
  ["tweet", "Text post", "Name, handle and the review text — styled like a social post."],
  ["video", "Video / reel", "Vertical 9:16 video (MP4, under 40 MB). Plays muted on loop."],
  ["image", "Image / story", "Screenshot or story, shown 4:5. Optional caption on top."],
  ["chat", "Chat / DM", "Screenshot on top + the message in a chat bubble."]
];
const EMPTY = { id: null, section: "creator", kind: "card", name: "", handle: "", avatar_url: "", media_url: "", poster_url: "", body: "", tag: "", followers: "", link_url: "", accent: "#5B4CFF", position: 0, published: true };

const IMG_MAX = 8 * 1024 * 1024, VID_MAX = 40 * 1024 * 1024;

export default function LandingPanel() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState("creator");
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ t: "", err: false });

  const load = async () => {
    try { const d = await apiFetch("/api/admin/landing", undefined, "GET"); setItems(d.items || []); if (d.error) setMsg({ t: d.error, err: true }); }
    catch (e) { setMsg({ t: e.message, err: true }); }
  };
  useEffect(() => { if (user) load(); }, [user]);

  const reset = (section = tab) => setF({ ...EMPTY, section, kind: section === "review" ? "tweet" : section === "hero" ? "photo" : "card" });
  useEffect(() => { reset(tab); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));

  async function upload(field, file, video = false) {
    if (!file) return;
    if (video ? !/^video\/(mp4|webm|quicktime)$/.test(file.type) : !/^image\//.test(file.type))
      return setMsg({ t: video ? "Use an MP4, WebM or MOV video." : "Use a JPG, PNG or WebP image.", err: true });
    if (file.size > (video ? VID_MAX : IMG_MAX))
      return setMsg({ t: video ? "Video must be under 40 MB — compress it for fast loading." : "Image must be under 8 MB.", err: true });
    setBusy(field); setMsg({ t: "", err: false });
    try {
      const url = video ? await uploadVideo(`${user.id}/landing`, file) : await uploadImage(`${user.id}/landing`, file);
      setF((p) => ({ ...p, [field]: url }));
    } catch (e) { setMsg({ t: `Upload failed: ${e.message}`, err: true }); }
    setBusy("");
  }

  async function save() {
    setBusy("save"); setMsg({ t: "", err: false });
    try {
      const pos = f.id ? f.position : Math.max(-1, ...items.filter((i) => i.section === f.section).map((i) => i.position || 0)) + 1;
      await apiFetch("/api/admin/landing", { ...f, position: pos });
      setMsg({ t: f.id ? "Saved." : "Added — it's live on the home page.", err: false });
      reset(f.section); await load();
    } catch (e) { setMsg({ t: e.message, err: true }); }
    setBusy("");
  }
  async function act(body) {
    try { await apiFetch("/api/admin/landing", body); await load(); } catch (e) { setMsg({ t: e.message, err: true }); }
  }
  async function move(id, dir) {
    const list = items.filter((i) => i.section === tab);
    const i = list.findIndex((x) => x.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await act({ action: "reorder", ids: list.map((x) => x.id) });
  }

  const list = items.filter((i) => i.section === tab);
  const isReview = f.section === "review", isCreator = f.section === "creator", isHero = f.section === "hero";
  const k = f.kind;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Landing page</h1>
          <p className="mt-1 text-sm text-inkmuted">Upload creators, reviews and the hero photo. The design is locked — you only add content. Until you add creators, the home page shows niche store templates; the Reviews section stays hidden until you publish your first real review.</p>
        </div>
        <a href="/" target="_blank" className="btn-ghost text-sm">View home page ↗</a>
      </div>

      <div className="mt-6 flex gap-2">
        {SECTIONS.map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${tab === id ? "border-ink bg-ink text-white" : "border-line bg-white text-inkmuted hover:text-ink"}`}>
            {l} <span className="ml-1 opacity-60">{items.filter((i) => i.section === id).length}</span>
          </button>
        ))}
      </div>

      {msg.t && <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${msg.err ? "bg-red-50 text-danger" : "bg-teal-soft text-teal"}`}>{msg.t}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        {/* ---------- form ---------- */}
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">{f.id ? "Edit item" : isHero ? "Hero phone photo" : isCreator ? "Add a creator" : "Add a review"}</h2>
            {f.id && <button onClick={() => reset()} className="text-sm font-semibold text-inkmuted hover:text-ink">Cancel edit</button>}
          </div>

          {isReview && (
            <div className="grid gap-2 sm:grid-cols-2">
              {REVIEW_KINDS.map(([id, l, d]) => (
                <button key={id} onClick={() => setF((p) => ({ ...p, kind: id }))}
                  className={`rounded-xl border p-3 text-left ${k === id ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-ink/30"}`}>
                  <div className="text-sm font-bold">{l}</div><div className="mt-0.5 text-xs text-inkmuted">{d}</div>
                </button>
              ))}
            </div>
          )}

          {isHero && <p className="text-sm text-inkmuted">A portrait photo (ideally 3:4, person centred) shown at the top of the phone in the purple hero. Leave empty to use the illustration.</p>}

          {/* uploads */}
          <div className="grid gap-3 sm:grid-cols-2">
            {(isCreator || isHero || k === "image" || k === "chat") && (
              <UploadBox label={isCreator ? "Creator photo (portrait)" : isHero ? "Hero photo" : k === "chat" ? "Screenshot (optional)" : "Image / story"} hint={isCreator ? "Shown 9:10, cropped to fill" : k === "image" ? "Shown 4:5" : isHero ? "Shown 3:4" : "Shown 16:10"}
                url={f.media_url} busy={busy === "media_url"} onFile={(file) => upload("media_url", file)} onClear={() => setF((p) => ({ ...p, media_url: "" }))} />
            )}
            {k === "video" && (
              <UploadBox video label="Video / reel" hint="9:16 vertical · MP4 · < 40 MB" url={f.media_url} busy={busy === "media_url"} onFile={(file) => upload("media_url", file, true)} onClear={() => setF((p) => ({ ...p, media_url: "" }))} />
            )}
            {(isCreator || k === "video") && (
              <UploadBox label={isCreator ? "Store screenshot (optional)" : "Video cover (optional)"} hint={isCreator ? "Phone screenshot of their store — else we draw one" : "Shown before the video loads"}
                url={f.poster_url} busy={busy === "poster_url"} onFile={(file) => upload("poster_url", file)} onClear={() => setF((p) => ({ ...p, poster_url: "" }))} />
            )}
            {!isHero && (
              <UploadBox small label="Profile picture (optional)" hint="Square" url={f.avatar_url} busy={busy === "avatar_url"} onFile={(file) => upload("avatar_url", file)} onClear={() => setF((p) => ({ ...p, avatar_url: "" }))} />
            )}
          </div>

          {/* fields */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={isHero ? "Name shown on the phone" : "Name"} value={f.name} onChange={set("name")} max={isCreator ? 22 : 40} placeholder={isHero ? "Ananya Rao" : "Creator name"} />
            {!isHero && <Field label="Handle" value={f.handle} onChange={set("handle")} max={30} placeholder="@handle" />}
            {isCreator && <Field label="Role pill (emoji + role)" value={f.tag} onChange={set("tag")} max={24} placeholder="💪 Fitness Coach" />}
            {isCreator && <Field label="Followers line" value={f.followers} onChange={set("followers")} max={24} placeholder="150K+ Followers" />}
            {isCreator && <Field label="Store link" value={f.link_url} onChange={set("link_url")} max={300} placeholder="https://supercreators.in/username" />}
            {k === "tweet" && <Field label="Date line (optional)" value={f.tag} onChange={set("tag")} max={30} placeholder="Dec 6, 2026" />}
          </div>
          {!isHero && (
            <Field area label={isCreator ? "Products in their phone (one per line: Title | Price) — used when no screenshot" : k === "tweet" ? "Review text" : k === "chat" ? "Message text" : "Caption (optional)"}
              value={f.body} onChange={set("body")} max={isCreator ? 200 : k === "tweet" ? 280 : k === "chat" ? 160 : 60}
              placeholder={isCreator ? "12-Week Program | ₹1,499\n1:1 Call | ₹499" : k === "tweet" ? "What did the creator say?" : "Short caption"} />
          )}

          {!isHero && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-inkmuted">{isCreator ? "Card colour" : "Frame colour"}</div>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((c) => <button key={c} onClick={() => setF((p) => ({ ...p, accent: c }))} className={`h-8 w-8 rounded-full ring-offset-2 ${f.accent === c ? "ring-2 ring-ink" : ""}`} style={{ background: c }} aria-label={c} />)}
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={f.published} onChange={(e) => setF((p) => ({ ...p, published: e.target.checked }))} /> Published (visible on the home page)
          </label>
          <button onClick={save} disabled={!!busy} className="btn-ink w-full">{busy === "save" ? "Saving…" : f.id ? "Save changes" : isHero ? "Set hero photo" : "Add to home page"}</button>
        </div>

        {/* ---------- live preview ---------- */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="mb-2 text-xs font-bold uppercase tracking-widest text-inkmuted">Live preview</div>
          <div className="overflow-hidden rounded-2xl border border-line bg-[#EEEDF8] p-5">
            {isCreator && <div className="origin-top-left scale-[0.68]" style={{ height: 480 * 0.68, width: 560 * 0.68 }}><CreatorCard c={f} /></div>}
            {isReview && <div className="mx-auto max-w-[340px]"><ReviewCard r={f} /></div>}
            {isHero && (
              <div className="mx-auto h-[300px] w-[180px] overflow-hidden rounded-[28px] border-[6px] border-[#0E0F1A] bg-[#EFE7DC]">
                {f.media_url ? <img src={f.media_url} alt="" className="h-[60%] w-full object-cover" /> : <div className="grid h-[60%] place-items-center text-xs text-inkmuted">Illustration</div>}
                <div className="p-2 text-center text-xs font-bold">{f.name || "Ananya Rao"}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---------- list ---------- */}
      <h3 className="mt-10 font-display text-lg font-bold">On the home page</h3>
      {list.length === 0 && <div className="card mt-3 px-5 py-12 text-center text-sm text-inkmuted">Nothing here yet{tab === "creator" ? " — the home page is showing niche store templates." : tab === "review" ? " — the Reviews section is hidden on the home page." : " — a stock photo is shown."}</div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((it, i) => (
          <div key={it.id} className={`card flex gap-3 p-3 ${it.published ? "" : "opacity-60"}`}>
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-paper">
              {it.kind === "video" ? <video src={it.media_url} poster={it.poster_url || undefined} muted className="h-full w-full object-cover" />
                : (it.media_url || it.avatar_url) ? <img src={it.media_url || it.avatar_url} alt="" className="h-full w-full object-cover" />
                : <div className="grid h-full place-items-center text-[10px] font-bold text-white" style={{ background: it.accent || "#5B4CFF" }}>{it.kind}</div>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{it.name || "Untitled"}</div>
              <div className="text-xs capitalize text-inkmuted">{it.section === "review" ? it.kind : it.section}{it.published ? "" : " · hidden"}</div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
                <button onClick={() => { setF({ ...EMPTY, ...it }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-brand">Edit</button>
                <button onClick={() => act({ action: "toggle", id: it.id, published: !it.published })} className="text-inkmuted hover:text-ink">{it.published ? "Hide" : "Publish"}</button>
                {tab !== "hero" && <button disabled={i === 0} onClick={() => move(it.id, -1)} className="text-inkmuted disabled:opacity-30">↑</button>}
                {tab !== "hero" && <button disabled={i === list.length - 1} onClick={() => move(it.id, 1)} className="text-inkmuted disabled:opacity-30">↓</button>}
                <button onClick={() => confirm("Delete this item?") && act({ action: "delete", id: it.id })} className="text-danger">Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, max, placeholder, area }) {
  const C = area ? "textarea" : "input";
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-semibold text-inkmuted"><span>{label}</span>{max && <span>{(value || "").length}/{max}</span>}</span>
      <C value={value || ""} onChange={onChange} maxLength={max} placeholder={placeholder} rows={area ? 4 : undefined}
        className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-brand" />
    </label>
  );
}

function UploadBox({ label, hint, url, busy, onFile, onClear, video, small }) {
  return (
    <div className={`rounded-xl border border-dashed border-line p-3 ${small ? "" : ""}`}>
      <div className="text-xs font-semibold">{label}</div>
      <div className="text-[11px] text-inkmuted">{hint}</div>
      {url ? (
        <div className="mt-2 flex items-center gap-2">
          {video ? <video src={url} muted className="h-14 w-10 rounded object-cover" /> : <img src={url} alt="" className="h-14 w-14 rounded object-cover" />}
          <button onClick={onClear} className="text-xs font-semibold text-danger">Remove</button>
        </div>
      ) : (
        <label className="mt-2 inline-flex cursor-pointer items-center rounded-lg bg-paper px-3 py-1.5 text-xs font-bold hover:bg-line">
          {busy ? "Uploading…" : "Choose file"}
          <input type="file" hidden accept={video ? "video/mp4,video/webm,video/quicktime" : "image/*"} disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      )}
    </div>
  );
}
