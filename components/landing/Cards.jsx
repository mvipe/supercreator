"use client";
/**
 * Admin-driven landing cards. The landing page AND the admin preview render
 * these same components, so whatever an admin uploads always lands in the
 * exact same frame — they control content, never layout.
 *
 * Item shape (table mp_landing_items):
 *   { id, section: 'creator'|'review'|'hero', kind, name, handle, avatar_url,
 *     media_url, poster_url, body, tag, followers, link_url, accent, sample? }
 */
import { useEffect, useRef } from "react";
import { PhoneShell, SocialDots } from "./Art";

/** Free Unsplash photos (Unsplash License) used for sample content. */
export const stock = (id, w = 800, faces = false) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80${faces ? "&crop=faces&h=" + w : ""}`;
export const STOCK = {
  hero: "photo-1789500381106-ba13068a6520",
  fit: "photo-1750698545009-679820502908",
  edu: "photo-1725033489648-a819750348eb",
  edit: "photo-1577760960310-c49bbb09161e",
  design: "photo-1706943262459-3ef6ce03305c",
  fin: "photo-1778692258270-bc0e80e975c0",
  saree: "photo-1793024981458-3b3773613794",
  sari2: "photo-1719266307151-c07fadbee416",
  glasses: "photo-1734764627105-b5ff03f02b2d",
  red: "photo-1774437678715-fb40846dc252",
  gym: "photo-1693214099505-aadb39c60c90",
  reel: "photo-1671477827846-927b29b635bd",
  reel2: "photo-1669255034447-92a04063c6b8",
  laptop: "photo-1743865319702-f01078a80822",
  laptop2: "photo-1663524789625-b8d2ed6cac2b"
};

export const ACCENTS = ["#5B4CFF", "#FF4F8B", "#F2994A", "#16A37F", "#2E6EF7", "#B9776E", "#8B5CF6", "#0F172A"];

/** "Title | ₹499" lines → [{ title, price }] (max 4) */
export function parseProducts(body) {
  return String(body || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 4).map((l) => {
    const [title, price] = l.split("|").map((s) => (s || "").trim());
    return { title: title || "Product", price: price || "" };
  });
}

const initials = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "SC";

function SampleChip({ className = "" }) {
  return <span className={`rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur ${className}`}>Sample</span>;
}

/* ------------------------------------------------------------------ */
/* Placeholder portrait art (used until the admin uploads a photo)     */
/* ------------------------------------------------------------------ */
function PortraitArt({ name, accent = "#5B4CFF" }) {
  return (
    <div className="absolute inset-0" style={{ background: `radial-gradient(120% 90% at 30% 10%, ${accent}55 0%, transparent 60%), linear-gradient(160deg, ${accent} 0%, #14122b 100%)` }}>
      <svg viewBox="0 0 360 400" className="absolute inset-0 h-full w-full opacity-[0.18]" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 9 }).map((_, i) => <circle key={i} cx="250" cy="120" r={40 + i * 34} fill="none" stroke="#fff" strokeWidth="1" />)}
      </svg>
      {/* stylised bust */}
      <svg viewBox="0 0 360 400" className="absolute bottom-0 left-1/2 h-[88%] -translate-x-1/2" preserveAspectRatio="xMidYMax meet">
        <ellipse cx="180" cy="140" rx="62" ry="70" fill="#ffffff" opacity=".16" />
        <path d="M60 400c4-90 56-150 120-150s116 60 120 150z" fill="#ffffff" opacity=".14" />
      </svg>
      <div className="absolute left-1/2 top-[30%] grid h-24 w-24 -translate-x-1/2 place-items-center rounded-full border border-white/30 bg-white/10 text-3xl font-extrabold text-white backdrop-blur-sm">{initials(name)}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mini store (rendered inside the creator phone when no screenshot)   */
/* ------------------------------------------------------------------ */
export function MiniStore({ name, accent = "#5B4CFF", avatar, products, dark = false }) {
  const list = products?.length ? products : [{ title: "My signature course", price: "₹999" }, { title: "1:1 call", price: "₹499" }, { title: "Free guide", price: "Free" }];
  const [first, ...rest] = list;
  return (
    <div className={`h-full px-3.5 pb-4 pt-11 ${dark ? "bg-[#0F1020] text-white" : "bg-white text-[#14152B]"}`}>
      <div className="flex items-center gap-2.5">
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full" style={{ background: accent }}>
          {avatar ? <img draggable={false} src={avatar} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-xs font-extrabold text-white">{initials(name)}</span>}
        </span>
        <div className="min-w-0">
          <div className="truncate text-[12px] font-extrabold">{name}</div>
          <div className="mt-0.5 opacity-70"><SocialDots color={dark ? "#fff" : "#14152B"} size={10} gap={5} /></div>
        </div>
      </div>
      <div className="mt-3 rounded-xl border border-black/[0.07] p-2.5 shadow-[0_6px_16px_-8px_rgba(0,0,0,0.2)]" style={dark ? { borderColor: "#ffffff1a", background: "#ffffff08" } : {}}>
        <div className="flex gap-2.5">
          <span className="h-12 w-12 shrink-0 rounded-lg" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}88)` }} />
          <div className="min-w-0">
            <div className="line-clamp-2 text-[10.5px] font-extrabold uppercase leading-tight">{first.title}</div>
            <div className="mt-1 text-[10px] font-bold" style={{ color: accent }}>{first.price}</div>
          </div>
        </div>
        <div className="mt-2.5 rounded-lg py-1.5 text-center text-[9px] font-extrabold uppercase tracking-wide text-white" style={{ background: accent }}>Get it now →</div>
      </div>
      {rest.map((p, i) => (
        <div key={i} className="mt-2 flex items-center gap-2 rounded-xl border border-black/[0.07] px-2.5 py-2" style={dark ? { borderColor: "#ffffff1a" } : {}}>
          <span className="h-6 w-6 shrink-0 rounded-md" style={{ background: `${accent}${i % 2 ? "55" : "99"}` }} />
          <span className="min-w-0 flex-1 truncate text-[10px] font-bold">{p.title}</span>
          <span className="text-[9.5px] font-bold opacity-70">{p.price}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Creator showcase card — fixed 560×480 frame, scaled on mobile        */
/* ------------------------------------------------------------------ */
export function CreatorCard({ c }) {
  const accent = c.accent || "#5B4CFF";
  const Wrap = c.link_url ? "a" : "div";
  return (
    <div className="relative h-[298px] w-[347px] shrink-0 sm:h-[480px] sm:w-[560px]">
      <Wrap {...(c.link_url ? (c.link_url.startsWith("/") ? { href: c.link_url } : { href: c.link_url, target: "_blank", rel: "noopener noreferrer" }) : {})}
        className="group absolute left-0 top-0 block h-[480px] w-[560px] origin-top-left scale-[0.62] sm:scale-100">
        {/* photo panel */}
        <div className="absolute left-0 top-[34px] h-[400px] w-[360px] overflow-hidden rounded-[22px] shadow-[0_30px_60px_-30px_rgba(20,16,70,0.55)]">
          {c.media_url ? <img draggable={false} src={c.media_url} alt={c.name || ""} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : <PortraitArt name={c.name} accent={accent} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
          {c.sample && <SampleChip className="absolute left-4 top-4" />}
          <div className="absolute bottom-6 left-6 right-24 text-white">
            <div className="text-[27px] font-extrabold leading-tight tracking-[-0.02em]">{c.name || "Creator name"}</div>
            {c.handle && <div className="mt-0.5 text-[15px] text-white/70">{c.template || c.handle.startsWith("@") ? c.handle : `@${c.handle}`}</div>}
            {c.followers && (
              <div className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3.2-6 6.5-6s6 2.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .6 3.3 2.8 3.5 6" /></svg>
                {c.followers}
              </div>
            )}
            {c.tag && <span className="mt-4 inline-flex items-center rounded-full bg-white px-4 py-2 text-[14px] font-bold text-[#14152B] shadow-md">{c.tag}</span>}
          </div>
        </div>
        {/* store phone */}
        <div className="absolute right-[6px] top-0 transition-transform duration-500 group-hover:-translate-y-2">
        <PhoneShell className="h-[460px] w-[224px]">
          {c.poster_url
            ? <img draggable={false} src={c.poster_url} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
            : <MiniStore name={c.store || c.name || "Creator"} accent={accent} avatar={c.avatar_url} products={parseProducts(c.body)} />}
        </PhoneShell>
        </div>
      </Wrap>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Review cards                                                        */
/* ------------------------------------------------------------------ */
function Avatar({ src, name, size = 40, accent = "#5B4CFF" }) {
  return (
    <span className="relative shrink-0 overflow-hidden rounded-full ring-2 ring-white" style={{ width: size, height: size, background: accent }}>
      {src ? <img draggable={false} src={src} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[13px] font-extrabold text-white">{initials(name)}</span>}
    </span>
  );
}

function AutoVideo({ src, poster }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    const io = new IntersectionObserver(([e]) => { e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: 0.35 });
    io.observe(v); return () => io.disconnect();
  }, []);
  return <video ref={ref} src={src} poster={poster || undefined} muted loop playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />;
}

function StoryFrame({ r, children }) {
  return (
    <div className="rounded-[20px] p-4 shadow-[0_24px_50px_-28px_rgba(20,16,70,0.45)]" style={{ background: r.accent || "#B9776E" }}>
      <div className="relative overflow-hidden rounded-[14px] bg-[#111]">
        {children}
        {(r.name || r.handle) && (
          <div className="absolute left-3 top-3 z-10 flex items-center gap-2">
            <Avatar src={r.avatar_url} name={r.name} size={30} accent={r.accent} />
            <span className="text-[13px] font-bold text-white drop-shadow">{(r.handle || r.name || "").replace(/^@/, "")}</span>
          </div>
        )}
        {r.sample && <SampleChip className="absolute right-3 top-3 z-10" />}
      </div>
    </div>
  );
}

export function ReviewCard({ r }) {
  const kind = r.kind || "tweet";

  if (kind === "video") {
    return (
      <StoryFrame r={r}>
        <div className="relative aspect-[9/16]">
          {r.media_url ? <AutoVideo src={r.media_url} poster={r.poster_url} />
            : r.poster_url ? <><img draggable={false} src={r.poster_url} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/40" /></>
            : <DemoStory accent={r.accent} />}
          {r.body && (
            <div className="absolute inset-x-4 bottom-8 z-10 text-center">
              <span className="box-decoration-clone bg-black/85 px-2 py-0.5 font-serif text-[19px] leading-[1.45] text-white" style={{ WebkitBoxDecorationBreak: "clone" }}>{r.body}</span>
            </div>
          )}
          {!r.media_url && <PlayBadge />}
        </div>
      </StoryFrame>
    );
  }

  if (kind === "image") {
    return (
      <StoryFrame r={r}>
        <div className="relative aspect-[4/5]">
          {r.media_url ? <img draggable={false} src={r.media_url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <DemoStory accent={r.accent} />}
          {r.body && (
            <div className="absolute inset-x-5 top-14 z-10 text-center">
              <span className="inline-block rounded-xl bg-[#BFE6FF] px-4 py-2 text-[22px] font-black leading-tight text-[#1677D2] shadow-lg">{r.body}</span>
            </div>
          )}
        </div>
      </StoryFrame>
    );
  }

  if (kind === "chat") {
    return (
      <div className="relative rounded-[20px] bg-white p-6 shadow-[0_24px_50px_-28px_rgba(20,16,70,0.35)]">
        {r.sample && <SampleChip className="absolute right-4 top-4" />}
        <div className="overflow-hidden rounded-2xl border border-[#E8E8F0]">
          {r.media_url ? <img draggable={false} src={r.media_url} alt="" className="aspect-[16/10] w-full object-cover" /> : <DemoChart accent={r.accent} />}
        </div>
        <div className="mt-4 flex items-end gap-2.5">
          <Avatar src={r.avatar_url} name={r.name} size={30} accent={r.accent} />
          <div className="rounded-2xl rounded-bl-md bg-[#EFEFF3] px-4 py-3 text-[16px] leading-snug text-[#111]">{r.body || "Your review here"}</div>
        </div>
      </div>
    );
  }

  // tweet / text post
  return (
    <div className="relative rounded-[20px] bg-white p-5 shadow-[0_24px_50px_-28px_rgba(20,16,70,0.35)]">
      <div className="flex items-start gap-3">
        <Avatar src={r.avatar_url} name={r.name} accent={r.accent} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-extrabold text-[#0F1419]">{r.name || "Creator"}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" className="shrink-0"><path fill="#1D9BF0" d="m12 1.5 2.4 1.8 3-.2.9 2.9 2.5 1.7-.9 2.9.9 2.9-2.5 1.7-.9 2.9-3-.2L12 19.5l-2.4-1.8-3 .2-.9-2.9-2.5-1.7.9-2.9-.9-2.9 2.5-1.7.9-2.9 3 .2z" /><path d="m8 12 2.6 2.6L16.5 9" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          {r.handle && <div className="truncate text-[14px] text-[#536471]">{r.handle.startsWith("@") ? r.handle : `@${r.handle}`}</div>}
        </div>
        {r.sample ? <span className="rounded-full bg-[#F1F0FB] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6B6A85]">Sample</span>
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="#8B98A5"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>}
      </div>
      <p className="mt-3 whitespace-pre-line text-[16px] leading-[1.45] text-[#0F1419]">{r.body || "Your review here"}</p>
      {r.tag && <div className="mt-3 text-[14px] text-[#536471]">{r.tag}</div>}
    </div>
  );
}

function PlayBadge() {
  return (
    <span className="absolute left-1/2 top-1/2 z-10 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/25 backdrop-blur">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
    </span>
  );
}

function DemoStory({ accent = "#5B4CFF" }) {
  return (
    <div className="absolute inset-0" style={{ background: `linear-gradient(170deg, ${accent} 0%, #1b1530 85%)` }}>
      <div className="absolute inset-x-6 top-[22%] rounded-2xl bg-white/95 p-4 shadow-2xl">
        <div className="flex items-center gap-2"><span className="h-4 w-4 rounded-full" style={{ background: accent }} /><span className="text-[11px] font-extrabold text-[#14152B]">SuperCreators</span></div>
        <div className="mt-3 text-[10px] font-semibold text-[#8A8AA0]">Sales this week</div>
        <svg viewBox="0 0 200 60" className="mt-1 w-full"><path d="M0 52 C30 50 40 40 60 42 S100 30 120 24 160 14 200 6" fill="none" stroke={accent} strokeWidth="3" /><path d="M0 52 C30 50 40 40 60 42 S100 30 120 24 160 14 200 6 V60 H0z" fill={accent} opacity=".12" /></svg>
      </div>
    </div>
  );
}

function DemoChart({ accent = "#5B4CFF" }) {
  return (
    <div className="aspect-[16/10] w-full bg-white p-4">
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#14152B]"><span className="h-3.5 w-3.5 rounded-full" style={{ background: accent }} />SuperCreators</div>
      <div className="mt-3 text-[10px] font-semibold text-[#8A8AA0]">Total revenue</div>
      <div className="mt-1 h-3 w-24 rounded bg-[#ECECF4]" />
      <svg viewBox="0 0 200 70" className="mt-3 w-full"><path d="M0 64 C25 62 40 56 60 52 S95 40 115 34 150 20 200 8" fill="none" stroke={accent} strokeWidth="2.5" /><path d="M0 64 C25 62 40 56 60 52 S95 40 115 34 150 20 200 8 V70 H0z" fill={accent} opacity=".14" /></svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dummy content — shown only until an admin publishes real items.     */
/* Every dummy card carries a visible "Sample" chip.                   */
/* ------------------------------------------------------------------ */
/* Store templates by niche — shown until real creators are published.
   These are honest examples ("a store like this"), not claimed users. */
export const DUMMY_CREATORS = [
  { id: "dc1", template: true, name: "Fitness Coaches", handle: "Programs · diet plans · 1:1 calls", store: "Your Fitness Store", tag: "💪 Start a fitness store →", link_url: "/signup", accent: "#F2994A", media_url: stock(STOCK.fit, 900), avatar_url: stock(STOCK.fit, 160, true), body: "12-Week Shred Program | ₹1,499\n1:1 Diet Consultation | ₹499\nHome Workout PDF | ₹199" },
  { id: "dc2", template: true, name: "Educators", handle: "Courses · notes · doubt sessions", store: "Your Classroom", tag: "📚 Start teaching →", link_url: "/signup", accent: "#16A37F", media_url: stock(STOCK.edu, 900), avatar_url: stock(STOCK.edu, 160, true), body: "Class 12 Physics Crash Course | ₹799\nHandwritten Notes | ₹149\nDoubt Session | ₹249" },
  { id: "dc3", template: true, name: "Video Editors", handle: "Presets · packs · masterclasses", store: "Your Editing Studio", tag: "🎬 Sell your presets →", link_url: "/signup", accent: "#5B4CFF", media_url: stock(STOCK.edit, 900), avatar_url: stock(STOCK.edit, 160, true), body: "Premiere Pro Masterclass | ₹1,999\n300+ Transitions Pack | ₹299\nLive Editing Workshop | ₹99" },
  { id: "dc4", template: true, name: "Designers", handle: "Templates · kits · brand calls", store: "Your Design Shop", tag: "🎨 Sell your templates →", link_url: "/signup", accent: "#FF4F8B", media_url: stock(STOCK.design, 900), avatar_url: stock(STOCK.design, 160, true), body: "Canva Template Kit | ₹399\nBrand Identity Call | ₹999\nFree Colour Guide | Free" },
  { id: "dc5", template: true, name: "Finance Creators", handle: "Courses · sheets · consultations", store: "Your Money Hub", tag: "📈 Start a finance store →", link_url: "/signup", accent: "#2E6EF7", media_url: stock(STOCK.fin, 900), avatar_url: stock(STOCK.fin, 160, true), body: "Personal Finance 101 | ₹999\nBudget Sheet | ₹149\n1:1 Money Review | ₹699" }
];

export const DUMMY_REVIEWS = [
  { id: "dr1", sample: true, kind: "tweet", name: "Creator name", handle: "yourhandle", accent: "#5B4CFF", avatar_url: stock(STOCK.red, 120, true), body: "Sample review — this is where a creator's post about SuperCreators will appear. Add real ones from Admin → Landing page.", tag: "Sample · Dec 2026" },
  { id: "dr2", sample: true, kind: "video", name: "Creator name", handle: "creator.reel", accent: "#7A5C55", avatar_url: stock(STOCK.reel, 120, true), poster_url: stock(STOCK.reel, 700), body: "Sample reel — upload a creator video from Admin" },
  { id: "dr3", sample: true, kind: "tweet", name: "Creator name", handle: "yourhandle", accent: "#16A37F", avatar_url: stock(STOCK.glasses, 120, true), body: "Sample review — short and sweet works best here. One or two lines from a real creator.", tag: "Sample · Dec 2026" },
  { id: "dr4", sample: true, kind: "chat", name: "Creator name", accent: "#5B4CFF", avatar_url: stock(STOCK.saree, 120, true), media_url: stock(STOCK.laptop2, 800), body: "Sample message — paste a creator's DM or WhatsApp reply here 🙏" },
  { id: "dr5", sample: true, kind: "image", name: "Creator name", handle: "creator.story", accent: "#C88B7C", avatar_url: stock(STOCK.laptop, 120, true), media_url: stock(STOCK.laptop, 800), body: "Sample story caption ✨" },
  { id: "dr6", sample: true, kind: "tweet", name: "Creator name", handle: "yourhandle", accent: "#F2994A", avatar_url: stock(STOCK.gym, 120, true), body: "Sample review — replace me with a real testimonial and I'll disappear automatically.", tag: "Sample · Dec 2026" }
];
