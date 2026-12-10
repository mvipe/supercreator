"use client";
/**
 * Hand-built illustration kit for the landing page.
 * Every icon here is an original SVG drawing (no brand logos, no stock art),
 * shaded with gradients so it reads as "3D sticker" art rather than flat icons.
 */
import { useId } from "react";

/* ------------------------------------------------------------------ */
/* Device shells                                                       */
/* ------------------------------------------------------------------ */
export function PhoneShell({ children, className = "", style, screenClass = "bg-white", island = true }) {
  return (
    <div className={`relative rounded-[2.6rem] bg-[#0E0F1A] p-[9px] shadow-[0_2px_0_1px_#3a3b48_inset,0_40px_80px_-20px_rgba(16,12,60,0.55)] ${className}`} style={style}>
      {/* side buttons */}
      <span className="absolute -left-[3px] top-[22%] h-12 w-[3px] rounded-l bg-[#2a2b36]" />
      <span className="absolute -left-[3px] top-[34%] h-12 w-[3px] rounded-l bg-[#2a2b36]" />
      <span className="absolute -right-[3px] top-[28%] h-16 w-[3px] rounded-r bg-[#2a2b36]" />
      <div className={`relative h-full w-full overflow-hidden rounded-[2.05rem] ${screenClass}`}>
        {island && <span className="absolute left-1/2 top-2.5 z-30 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#0E0F1A]" />}
        <StatusBar />
        {children}
      </div>
    </div>
  );
}

function StatusBar({ dark = false }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-between px-6 text-[10px] font-bold ${dark ? "text-white" : "text-[#0E0F1A]"}`}>
      <span>9:41</span>
      <span className="flex items-center gap-1">
        <svg width="14" height="9" viewBox="0 0 14 9"><rect x="0" y="6" width="2.4" height="3" rx=".6" fill="currentColor" /><rect x="3.6" y="4" width="2.4" height="5" rx=".6" fill="currentColor" /><rect x="7.2" y="2" width="2.4" height="7" rx=".6" fill="currentColor" /><rect x="10.8" y="0" width="2.4" height="9" rx=".6" fill="currentColor" /></svg>
        <svg width="18" height="9" viewBox="0 0 18 9"><rect x=".5" y=".5" width="15" height="8" rx="2.2" stroke="currentColor" fill="none" opacity=".5" /><rect x="2" y="2" width="11" height="5" rx="1.2" fill="currentColor" /><rect x="16.3" y="3" width="1.2" height="3" rx=".6" fill="currentColor" opacity=".5" /></svg>
      </span>
    </div>
  );
}

export function Laptop({ children, className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <div className="rounded-t-[18px] border-[10px] border-b-[14px] border-[#16171f] bg-[#16171f] shadow-[0_40px_80px_-30px_rgba(16,12,60,0.5)]">
        <div className="relative aspect-[16/10] overflow-hidden rounded-[4px] bg-white">{children}</div>
      </div>
      <div className="relative mx-[-7%] h-[14px] rounded-b-[14px] bg-gradient-to-b from-[#d9dae3] via-[#b9bac6] to-[#8d8e9b]">
        <span className="absolute left-1/2 top-0 h-[6px] w-[16%] -translate-x-1/2 rounded-b-lg bg-[#9c9daa]" />
      </div>
      <div className="mx-auto h-4 w-[90%] rounded-[50%] bg-[#0E0F1A]/15 blur-md" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Orbit badge — glassy circle with a curved label                     */
/* ------------------------------------------------------------------ */
export function OrbitBadge({ label, children, size = 150, curved = true, tone = "glass", className = "", style }) {
  const id = useId().replace(/:/g, "");
  const glass = tone === "glass";
  return (
    <div className={`relative grid place-items-center rounded-full ${className}`} style={{ width: size, height: size, ...style }}>
      <div className={`absolute inset-0 rounded-full ${glass
        ? "border border-white/40 bg-white/[0.16] shadow-[inset_0_1px_18px_rgba(255,255,255,0.25),0_20px_40px_-12px_rgba(20,10,90,0.45)]"
        : "bg-[#E7E4FF] shadow-[0_0_0_10px_rgba(231,228,255,0.55)]"}`} />
      <div className="relative -mt-[14%]" style={{ width: size * 0.5, height: size * 0.5 }}>{children}</div>
      {curved ? (
        <svg viewBox="0 0 160 160" className="pointer-events-none absolute inset-0 h-full w-full">
          <defs><path id={`arc${id}`} d="M 26 84 A 54 54 0 0 0 134 84" /></defs>
          <text className="uppercase" fill={glass ? "#fff" : "#1A1F5C"} style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: "0.06em" }}>
            <textPath href={`#arc${id}`} startOffset="50%" textAnchor="middle">{label}</textPath>
          </text>
        </svg>
      ) : (
        <span className={`absolute bottom-[17%] w-full px-3 text-center text-[13px] font-extrabold uppercase leading-[1.05] tracking-wide ${glass ? "text-white" : "text-[#1A1F5C]"}`}>{label}</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sticker icons                                                       */
/* ------------------------------------------------------------------ */
export function CalendarArt() {
  const g = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.22)]">
      <defs>
        <linearGradient id={`cb${g}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#E9ECF5" /></linearGradient>
        <linearGradient id={`ct${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF6B5E" /><stop offset="1" stopColor="#E23B4E" /></linearGradient>
      </defs>
      <rect x="10" y="14" width="56" height="54" rx="10" fill="#C9CEE0" transform="translate(4 4)" />
      <rect x="10" y="14" width="56" height="54" rx="10" fill={`url(#cb${g})`} />
      <path d="M10 24a10 10 0 0 1 10-10h36a10 10 0 0 1 10 10v6H10z" fill={`url(#ct${g})`} />
      <rect x="22" y="8" width="5" height="12" rx="2.5" fill="#3B3F57" />
      <rect x="49" y="8" width="5" height="12" rx="2.5" fill="#3B3F57" />
      <text x="38" y="58" textAnchor="middle" fontSize="24" fontWeight="800" fill="#2B3A8C" fontFamily="system-ui">12</text>
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={20 + i * 12} cy="38" r="1.8" fill="#AEB5CF" />)}
    </svg>
  );
}

export function CapArt() {
  const g = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.25)]">
      <defs>
        <linearGradient id={`ca${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4A4E63" /><stop offset="1" stopColor="#14151E" /></linearGradient>
        <linearGradient id={`cg${g}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD56B" /><stop offset="1" stopColor="#E39A1B" /></linearGradient>
      </defs>
      <path d="M22 38v14c0 6 8 10 18 10s18-4 18-10V38" fill="#22232F" />
      <path d="M40 16 4 32l36 16 36-16z" fill={`url(#ca${g})`} />
      <path d="M40 16 4 32l36 16" fill="none" stroke="#6A6F88" strokeWidth="1" opacity=".6" />
      <path d="M40 32 62 40v20" stroke={`url(#cg${g})`} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M58 58h8l-1 12h-6z" fill={`url(#cg${g})`} />
      <circle cx="40" cy="32" r="3" fill={`url(#cg${g})`} />
    </svg>
  );
}

export function DownloadArt() {
  const g = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.22)]">
      <defs><linearGradient id={`dy${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE25A" /><stop offset="1" stopColor="#F7B500" /></linearGradient></defs>
      <rect x="10" y="10" width="34" height="44" rx="5" fill="#DCDFF0" transform="rotate(-10 27 32)" />
      <rect x="14" y="12" width="34" height="44" rx="5" fill="#fff" />
      {[22, 29, 36].map((y) => <rect key={y} x="20" y={y} width="20" height="3" rx="1.5" fill="#C7CCE2" />)}
      <circle cx="52" cy="52" r="20" fill={`url(#dy${g})`} />
      <path d="M52 41v19M44 52l8 8 8-8M43 64h18" stroke="#1C1D29" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BookArt() {
  const g = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.25)]">
      <defs><linearGradient id={`bk${g}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B4161F" /><stop offset=".25" stopColor="#E8323C" /><stop offset="1" stopColor="#C8202A" /></linearGradient></defs>
      <path d="M20 10h40a4 4 0 0 1 4 4v54a4 4 0 0 1-4 4H20z" fill="#EDE6DA" />
      <path d="M16 8h40a4 4 0 0 1 4 4v54a4 4 0 0 1-4 4H16z" fill={`url(#bk${g})`} />
      <rect x="16" y="8" width="6" height="62" fill="#8E0F16" opacity=".55" />
      <rect x="30" y="20" width="22" height="10" rx="2" fill="#F9D9A0" opacity=".9" />
      <rect x="30" y="34" width="16" height="2.5" rx="1.2" fill="#fff" opacity=".45" />
    </svg>
  );
}

export function MonitorArt() {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.25)]">
      <rect x="8" y="12" width="64" height="42" rx="5" fill="#2A2C3A" />
      <rect x="12" y="16" width="56" height="34" rx="2.5" fill="#E9ECF7" />
      <path d="M12 40 28 30l10 7 12-10 18 13v10H12z" fill="#B9C1E4" />
      <circle cx="54" cy="24" r="4" fill="#FFC84A" />
      <path d="M33 54h14l3 10H30z" fill="#9FA2B2" />
      <rect x="24" y="63" width="32" height="4" rx="2" fill="#C5C7D3" />
    </svg>
  );
}

export function LinkArt() {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.22)]">
      <g fill="none" strokeLinecap="round">
        <rect x="10" y="30" width="36" height="20" rx="10" transform="rotate(-35 28 40)" stroke="#9BA3BF" strokeWidth="8" />
        <rect x="10" y="30" width="36" height="20" rx="10" transform="rotate(-35 28 40)" stroke="#E4E8F5" strokeWidth="4" />
        <rect x="34" y="30" width="36" height="20" rx="10" transform="rotate(-35 52 40)" stroke="#9BA3BF" strokeWidth="8" />
        <rect x="34" y="30" width="36" height="20" rx="10" transform="rotate(-35 52 40)" stroke="#F4F6FC" strokeWidth="4" />
      </g>
    </svg>
  );
}

export function PointerHand({ className = "" }) {
  return (
    <svg viewBox="0 0 64 80" className={`drop-shadow-[0_10px_12px_rgba(0,0,0,0.25)] ${className}`}>
      <defs><linearGradient id="hand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFD55E" /><stop offset="1" stopColor="#F2A81D" /></linearGradient></defs>
      <path d="M22 6c4 0 6 3 6 6v24l2-1c3-1.5 7 0 8 3 3-1.5 7 0 8 3 3-1 7 1 7 5v12c0 12-9 20-21 20-9 0-14-4-19-11L5 52c-2-3-1-7 2-8 3-2 6 0 8 2l1 2V12c0-3 2-6 6-6z" fill="url(#hand)" stroke="#C9800E" strokeWidth="1.5" />
      <path d="M28 36v10M38 38v9M46 41v7" stroke="#C9800E" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/* Generic social glyph row (no brand marks — simple shapes) */
export function SocialDots({ color = "#fff", size = 14, gap = 10 }) {
  const glyphs = [
    <path key="a" d="M3 5h10v6H3z M7 6.5v3l2.5-1.5z" />,
    <path key="b" d="M8 3v7a2 2 0 1 1-2-2 M8 3c0 2 1.5 3 3 3" />,
    <path key="c" d="M3 4h10v8H3z M3 4l5 4 5-4" />,
    <path key="d" d="M4 4h8v8H4z M8 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3" />
  ];
  return (
    <div className="flex items-center justify-center" style={{ gap }}>
      {glyphs.map((g, i) => (
        <svg key={i} viewBox="0 0 16 16" width={size} height={size} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">{g}</svg>
      ))}
    </div>
  );
}

/* Hand-drawn ellipse used to circle the stat */
export function ScribbleCircle({ className = "", color = "#FFD233" }) {
  return (
    <svg viewBox="0 0 260 220" className={className} fill="none">
      <path data-draw d="M170 20C110 6 40 34 20 92c-20 60 30 112 104 114 80 2 126-46 118-104C234 46 176 14 110 20 72 24 42 44 30 64"
        stroke={color} strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

/* Small generic app glyphs for the integrations cluster (labels carry the names). */
export const APP_GLYPH = {
  insta: <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.8" cy="7.2" r="0.9" fill="currentColor" /></>,
  cal: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></>,
  pay: <><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
  upi: <><path d="m8 4 6 8-6 8M14 4l6 8-6 8" /></>,
  video: <><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 10 5-3v10l-5-3" /></>,
  play: <><rect x="3" y="5" width="18" height="14" rx="4" /><path d="m10 9 5 3-5 3z" fill="currentColor" /></>,
  sheet: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 7 9 6 9-6" /></>
};
