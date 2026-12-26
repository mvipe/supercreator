"use client";
/**
 * SuperCreators — public landing page.
 * Motion: GSAP + ScrollTrigger (reveals, parallax, scribble draw, counters),
 * Lenis (smooth scroll), Embla (creator carousel), framer-motion (micro bits).
 * Creator showcase + reviews come from Admin → Landing page (/api/landing);
 * sample cards fill those sections until real items are published.
 */
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useAuth } from "@/components/AuthProvider";
import BrandLogo from "@/components/BrandLogo";
import {
  PhoneShell, Laptop, OrbitBadge, CalendarArt, CapArt, DownloadArt, BookArt, MonitorArt, LinkArt,
  PointerHand, SocialDots, ScribbleCircle, APP_GLYPH
} from "@/components/landing/Art";
import { CreatorCard, ReviewCard, DUMMY_CREATORS, stock, STOCK } from "@/components/landing/Cards";
import { PlanCard, planCta, PLAN_GRID, CommissionTable, breakEven } from "@/components/landing/PlanCards";
import { buildPlans } from "@/lib/plans";

const V = "#5B4CFF";        // brand violet
const NAVY = "#131A4D";
const MINT = "#3DF2B5";
const LANDING_CSS = `
        html.lenis, html.lenis body { height: auto; }
        .lenis.lenis-smooth { scroll-behavior: auto !important; }
        .lenis.lenis-stopped { overflow: hidden; }
        .font-serif-d { font-family: 'Playfair Display', Georgia, serif; }
        .preserve-3d { transform-style: preserve-3d; }
        .hero-clip { clip-path: polygon(0 0, 100% 0, 100% 86%, 0 100%); }
        @media (max-width: 1023px) { .hero-clip { clip-path: polygon(0 0, 100% 0, 100% 94%, 0 100%); } }
      `;

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */
export default function Home() {
  const { user } = useAuth();
  const root = useRef(null);
  const [content, setContent] = useState({ creators: [], reviews: [], hero: null, loaded: false });
  const [plans, setPlans] = useState(() => buildPlans(null)); // defaults until /api/plans answers
  const [solid, setSolid] = useState(false);
  const lenisRef = useRef(null);

  const startHref = user ? "/dashboard" : "/signup";

  useEffect(() => {
    fetch("/api/landing").then((r) => r.json()).then((d) => setContent({ ...d, loaded: true })).catch(() => setContent((c) => ({ ...c, loaded: true })));
    fetch("/api/plans").then((r) => r.json()).then((d) => { if (d.plans?.length) setPlans(d.plans); }).catch(() => {});
  }, []);

  const creators = content.creators?.length ? content.creators : DUMMY_CREATORS;
  const reviews = content.reviews || [];   // section shows only once real reviews are published
  const realCreators = !!content.creators?.length;

  /* ---------------- motion ---------------- */
  useEffect(() => {
    let ctx, lenis, tick, cleanupMouse;
    let cancelled = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      if (!reduce) {
        const { default: Lenis } = await import("lenis");
        if (cancelled) return;
        lenis = new Lenis({
          duration: 1.35,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // expo-out glide
          smoothWheel: true, wheelMultiplier: 0.85, touchMultiplier: 1.4, syncTouch: false
        });
        lenisRef.current = lenis;
        lenis.on("scroll", ScrollTrigger.update);
        tick = (t) => lenis.raf(t * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }

      ctx = gsap.context(() => {
        if (reduce) return;

        /* hero intro */
        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        tl.from("[data-hero-word]", { yPercent: 115, duration: 1.1, stagger: 0.06 })
          .from("[data-hero-sub]", { y: 24, opacity: 0, duration: 0.9 }, "-=0.8")
          .from("[data-hero-cta]", { y: 24, opacity: 0, scale: 0.94, duration: 0.9 }, "-=0.75")
          .from("[data-hero-phone]", { y: 160, opacity: 0, rotate: 8, duration: 1.4 }, 0.15)
          .from("[data-hero-card]", { x: 80, opacity: 0, duration: 1, stagger: 0.12 }, 0.7)
          .from("[data-hero-badge]", { scale: 0, opacity: 0, duration: 0.9, stagger: 0.12, ease: "back.out(1.8)" }, 0.9);

        gsap.utils.toArray("[data-float]").forEach((el, i) => {
          gsap.to(el, { y: i % 2 ? 12 : -12, rotate: i % 2 ? 2 : -2, duration: 2.6 + i * 0.4, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 1.6 });
        });

        /* mouse parallax on the hero scene */
        const scene = document.querySelector("[data-hero-scene]");
        if (scene && window.matchMedia("(pointer: fine)").matches) {
          const rx = gsap.quickTo(scene, "rotationX", { duration: 0.8, ease: "power3" });
          const ry = gsap.quickTo(scene, "rotationY", { duration: 0.8, ease: "power3" });
          const move = (e) => {
            const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
            ry(x * 10); rx(-y * 8);
          };
          window.addEventListener("mousemove", move);
          cleanupMouse = () => window.removeEventListener("mousemove", move);
        }

        /* hero phone drifts up as you scroll away */
        gsap.to("[data-hero-scene-wrap]", { yPercent: -12, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });

        /* generic reveals */
        gsap.set("[data-reveal]", { y: 46, opacity: 0 });
        ScrollTrigger.batch("[data-reveal]", {
          start: "top 88%",
          onEnter: (els) => gsap.to(els, { y: 0, opacity: 1, duration: 1, ease: "power4.out", stagger: 0.09, overwrite: true })
        });

        /* scribble circle draws itself */
        document.querySelectorAll("[data-draw]").forEach((p) => {
          const len = p.getTotalLength();
          gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, {
            strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut",
            scrollTrigger: { trigger: p.closest("section"), start: "top 70%" }
          });
        });
        gsap.from("[data-stat-num]", { scale: 0.6, opacity: 0, duration: 1.2, ease: "back.out(1.6)", scrollTrigger: { trigger: "[data-stat]", start: "top 70%" } });

        /* laptop section */
        gsap.from("[data-orbit]", { scale: 0, opacity: 0, duration: 1, stagger: 0.12, ease: "back.out(1.7)", scrollTrigger: { trigger: "[data-suite]", start: "top 65%" } });
        gsap.from("[data-laptop]", { y: 120, opacity: 0, duration: 1.3, ease: "expo.out", scrollTrigger: { trigger: "[data-suite]", start: "top 70%" } });
        gsap.from("[data-suite-phone]", { x: 120, opacity: 0, rotate: 6, duration: 1.3, ease: "expo.out", delay: 0.2, scrollTrigger: { trigger: "[data-suite]", start: "top 70%" } });
        gsap.to("[data-orbit-float]", { y: (i) => (i % 2 ? 14 : -14), duration: 3, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: 0.3 });

        /* feature rows */
        gsap.utils.toArray("[data-feature]").forEach((row) => {
          const dir = row.dataset.feature === "right" ? 1 : -1;
          gsap.from(row.querySelectorAll("[data-feature-art]"), { x: 140 * dir, opacity: 0, duration: 1.3, ease: "expo.out", stagger: 0.15, scrollTrigger: { trigger: row, start: "top 72%" } });
          gsap.from(row.querySelectorAll("[data-feature-band]"), { scaleX: 0, transformOrigin: dir < 0 ? "left center" : "right center", duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: row, start: "top 75%" } });
        });
        gsap.to("[data-tap]", { scale: 0.88, duration: 0.45, ease: "power2.inOut", yoyo: true, repeat: -1, repeatDelay: 0.9 });
        gsap.to("[data-chevron]", { x: 10, opacity: 0.35, duration: 0.7, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: 0.15 });

        /* comparison table */
        gsap.from("[data-row]", { x: -30, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.06, scrollTrigger: { trigger: "[data-table]", start: "top 72%" } });
        const total = document.querySelector("[data-total]");
        if (total) {
          const target = Number(total.dataset.total) || 0, o = { v: 0 };
          gsap.to(o, { v: target, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: "[data-table]", start: "top 60%" },
            onUpdate: () => { total.textContent = `₹${Math.round(o.v).toLocaleString("en-IN")}/mo`; } });
        }

        /* integrations nodes */
        gsap.from("[data-node]", { scale: 0, opacity: 0, duration: 0.8, stagger: 0.07, ease: "back.out(2)", scrollTrigger: { trigger: "[data-integrations]", start: "top 75%" } });
      }, root);
    })();

    return () => {
      cancelled = true;
      cleanupMouse?.();
      ctx?.revert();
      if (lenis) { lenis.destroy(); lenisRef.current = null; }
      if (tick) import("gsap").then(({ gsap }) => gsap.ticker.remove(tick));
    };
  }, []);

  /* refresh scroll positions once dynamic content lands */
  useEffect(() => {
    if (!content.loaded) return;
    import("gsap/ScrollTrigger").then(({ ScrollTrigger }) => setTimeout(() => ScrollTrigger.refresh(), 300));
  }, [content.loaded]);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const go = useCallback((e, id) => {
    e.preventDefault();
    const el = document.getElementById(id); if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: -70 });
    else el.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <div ref={root} className="overflow-x-clip bg-white text-[#131A4D] antialiased" style={{ fontFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif" }}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500&family=Playfair+Display:wght@600;700&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: LANDING_CSS }} />

      <Nav user={user} solid={solid} go={go} startHref={startHref} hasReviews={reviews.length > 0} />
      <Hero hero={content.hero} startHref={startHref} user={user} />
      <Creators creators={creators} real={realCreators} />
      {reviews.length > 0 && <Reviews reviews={reviews} />}
      <Stat />
      <Suite />
      <Features />
      <Simpler plans={plans} startHref={startHref} />
      <Pricing plans={plans} user={user} startHref={startHref} />
      <Integrations />
      <FinalCta startHref={startHref} />
      <Footer go={go} />
    </div>
  );
}

/* ================================================================== */
/* Nav                                                                 */
/* ================================================================== */
function Logo({ light }) {
  return <BrandLogo size={36} light={light} />;
}

function Nav({ user, solid, go, startHref, hasReviews }) {
  const [open, setOpen] = useState(false);
  const links = [["Creators", "creators"], ...(hasReviews ? [["Reviews", "reviews"]] : []), ["Features", "features"], ["Pricing", "pricing"]];
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background,box-shadow] duration-300 ${solid ? "bg-white/90 shadow-[0_1px_0_rgba(19,26,77,0.08)] backdrop-blur-lg" : ""}`}>
      <div className="mx-auto flex h-[72px] max-w-[1500px] items-center px-6 sm:px-10 lg:px-[7%]">
        <Link href="/"><Logo light={!solid} /></Link>
        <nav className="ml-12 hidden items-center gap-10 lg:flex">
          {links.map(([l, id]) => (
            <a key={id} href={`#${id}`} onClick={(e) => go(e, id)} className={`text-[16px] font-semibold transition-colors ${solid ? "text-[#4A4F73] hover:text-[#131A4D]" : "text-white/70 hover:text-white"}`}>{l}</a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 sm:flex">
          {!user && <Link href="/login" className={`px-3 text-[16px] font-semibold ${solid ? "text-[#131A4D]" : "text-white"}`}>Log in</Link>}
          <Link href={startHref} className={`rounded-xl px-5 py-3 text-[16px] font-bold transition-transform hover:-translate-y-0.5 ${solid ? "bg-[#5B4CFF] text-white shadow-[0_10px_24px_-10px_rgba(91,76,255,0.8)]" : "bg-white text-[#131A4D]"}`}>
            {user ? "Dashboard" : "Sign up"}
          </Link>
        </div>
        <button aria-label="Menu" onClick={() => setOpen((v) => !v)} className={`ml-auto grid h-11 w-11 place-items-center rounded-xl sm:hidden ${solid ? "bg-[#F1F0FB] text-[#131A4D]" : "bg-white/15 text-white"}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">{open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}</svg>
        </button>
      </div>
      {open && (
        <div className="mx-4 mb-3 rounded-2xl bg-white p-3 shadow-2xl sm:hidden">
          {links.map(([l, id]) => <a key={id} href={`#${id}`} onClick={(e) => { setOpen(false); go(e, id); }} className="block rounded-xl px-3 py-3 font-semibold">{l}</a>)}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {!user && <Link href="/login" className="rounded-xl border border-[#E6E6F0] py-3 text-center font-bold">Log in</Link>}
            <Link href={startHref} className={`rounded-xl bg-[#5B4CFF] py-3 text-center font-bold text-white ${user ? "col-span-2" : ""}`}>{user ? "Dashboard" : "Sign up"}</Link>
          </div>
        </div>
      )}
    </header>
  );
}

/* ================================================================== */
/* Hero                                                                */
/* ================================================================== */
const Words = ({ text, className = "" }) => (
  <span className={className}>
    {text.split(" ").map((w, i) => (
      <span key={i} className="inline-block overflow-hidden -mb-[0.14em] pb-[0.22em] align-bottom"><span data-hero-word className="inline-block">{w}{" "}</span></span>
    ))}
  </span>
);

function Hero({ hero, startHref, user }) {
  return (
    <section data-hero className="hero-clip relative flex items-center bg-[#5B4CFF] pb-24 pt-28 text-white sm:pt-32 lg:min-h-[100svh] lg:pb-36 lg:pt-24">
      {/* depth */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-60 -top-20 h-[900px] w-[900px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(150,138,255,0.55), transparent)" }} />
        <div className="absolute -left-60 bottom-[-200px] h-[700px] w-[700px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(52,36,214,0.6), transparent)" }} />
        <svg className="absolute inset-0 h-full w-full opacity-[0.07]"><defs><pattern id="hgrid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0v44" fill="none" stroke="#fff" strokeWidth="1" /></pattern></defs><rect width="100%" height="100%" fill="url(#hgrid)" /></svg>
      </div>

      <div className="relative mx-auto grid w-full max-w-[1500px] grid-cols-1 items-center gap-8 px-6 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:px-[7%]">
        <div className="relative z-10 max-w-[620px]">
          <h1 className="text-[clamp(32px,10.4vw,42px)] font-extrabold leading-[1.04] tracking-[-0.04em] sm:text-[56px] xl:text-[68px]">
            <Words text="Your knowledge." /><br />
            <Words text="Your course." /><br />
            <Words text="Your price." />
          </h1>
          <p data-hero-sub className="mt-7 max-w-[470px] text-[16px] leading-[1.6] text-white/75 sm:text-[18px]">
            SuperCreators is the <em className="font-medium text-white">simplest</em> way to earn from your audience. Courses, digital products and 1:1 calls — all inside your link-in-bio, paid by UPI.
          </p>
          <div data-hero-cta className="mt-9 flex flex-wrap items-center gap-5">
            <Link href={startHref} className="group inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-[17px] font-extrabold text-[#0B1F4A] shadow-[0_18px_40px_-14px_rgba(61,242,181,0.9)] transition-transform hover:-translate-y-1" style={{ background: MINT }}>
              {user ? "Open dashboard" : "Continue"}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-1"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
            <span className="text-[14px] font-medium text-white/60">Free to start · No card needed</span>
          </div>
        </div>

        <div data-hero-scene-wrap className="relative mx-auto h-[400px] w-[340px] sm:h-[640px] sm:w-[560px] lg:ml-auto lg:mr-0">
          <div className="absolute left-0 top-0 h-[640px] w-[560px] origin-top-left scale-[0.607] sm:scale-100">
            <HeroScene hero={hero} />
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroScene({ hero }) {
  const name = hero?.name || "Ananya Rao";
  return (
    <div className="relative h-full w-full" style={{ perspective: 1800 }}>
      <div data-hero-scene className="preserve-3d relative h-full w-full">
        {/* back phone: checkout */}
        <div data-hero-phone className="absolute left-[250px] top-[70px]" style={{ transform: "rotate(9deg)" }}>
          <PhoneShell className="h-[520px] w-[250px] opacity-95" screenClass="bg-[#FBF7EF]">
            <div className="px-5 pt-14">
              <div className="text-[11px] font-bold text-[#6B6F8E]">Checkout</div>
              <div className="mt-1 text-[16px] font-extrabold text-[#131A4D]">1:1 Strategy Call</div>
              <div className="mt-4 space-y-2">
                {["UPI", "Card", "Net banking"].map((m, i) => (
                  <div key={m} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[12px] font-bold ${i === 0 ? "border-[#5B4CFF] bg-white text-[#131A4D]" : "border-[#E9E4D8] text-[#6B6F8E]"}`}>
                    <span className={`grid h-4 w-4 place-items-center rounded-full border-2 ${i === 0 ? "border-[#5B4CFF]" : "border-[#CFC8B8]"}`}>{i === 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#5B4CFF]" />}</span>{m}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex justify-between border-t border-dashed border-[#E1D9C8] pt-3 text-[12px] font-bold"><span className="text-[#6B6F8E]">Total</span><span className="text-[#131A4D]">₹499</span></div>
              <div className="mt-4 rounded-xl bg-[#5B4CFF] py-2.5 text-center text-[12px] font-extrabold text-white">Pay ₹499 →</div>
            </div>
          </PhoneShell>
        </div>

        {/* main phone */}
        <div data-hero-phone className="absolute left-[150px] top-0" style={{ transform: "rotate(5deg)" }}>
          <PhoneShell className="h-[580px] w-[280px]" screenClass="bg-[#EFE7DC]">
            <div className="relative h-[60%] overflow-hidden">
              <img src={hero?.media_url || stock(STOCK.hero, 700)} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_35%]" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#EFE7DC]" />
              <div className="absolute inset-x-0 top-12 text-center text-white">
                <div className="font-serif-d text-[25px] font-bold drop-shadow-md">{name}</div>
                <div className="mt-2"><SocialDots size={15} gap={12} /></div>
              </div>
            </div>
          </PhoneShell>
        </div>

        {/* pop-out product cards */}
        <div className="absolute left-[120px] top-[300px] w-[330px] space-y-3 text-[#131A4D]" style={{ transform: "rotate(5deg) translateZ(70px)" }}>
          <div data-hero-card className="rounded-2xl bg-[#FFFDF8] p-4 shadow-[0_26px_50px_-18px_rgba(20,10,90,0.55)]">
            <div className="flex gap-3">
              <span className="relative h-[60px] w-[60px] shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#7B2FF7] to-[#F107A3]">
                <svg viewBox="0 0 60 60" className="absolute inset-0"><ellipse cx="30" cy="34" rx="20" ry="8" fill="#FFD84D" opacity=".9" /><ellipse cx="26" cy="27" rx="14" ry="6" fill="#4DE1FF" opacity=".85" /><circle cx="36" cy="22" r="5" fill="#fff" opacity=".9" /></svg>
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-[#131A4D]">My Creator Course</div>
                <div className="mt-0.5 text-[11.5px] leading-snug text-[#6B6F8E]">Everything I wish I knew when I started earning online.</div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-[13px] font-extrabold">
              <span className="text-[#131A4D]">₹1,499</span><span className="text-[#A8ABBF] line-through">₹2,999</span>
              <span className="rounded-md bg-[#FFE27A] px-1.5 py-0.5 text-[10px]">★ 4.8</span>
              <span className="rounded-md bg-[#FFC9D6] px-1.5 py-0.5 text-[10px] text-[#C4113D]">50% OFF</span>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-gradient-to-r from-[#3D44F0] to-[#5B4CFF] px-4 py-2.5 text-[13px] font-bold text-white">Get started <span>→</span></div>
          </div>
          <div data-hero-card className="flex items-center gap-3 rounded-2xl bg-[#FFFDF8] p-4 shadow-[0_26px_50px_-18px_rgba(20,10,90,0.5)]">
            <span className="h-9 w-9 shrink-0"><CalendarArt /></span>
            <div><div className="text-[14px] font-extrabold">1:1 Coaching Session</div><div className="text-[12.5px] font-bold text-[#6B6F8E]">₹499 · 30 min</div></div>
          </div>
          <div data-hero-card className="flex items-center gap-3 rounded-2xl bg-[#FFFDF8] p-4 shadow-[0_26px_50px_-18px_rgba(20,10,90,0.5)]">
            <span className="h-9 w-9 shrink-0"><BookArt /></span>
            <div><div className="text-[14px] font-extrabold">Download My Guide</div><div className="text-[12.5px] font-bold text-[#6B6F8E]">₹199</div></div>
          </div>
        </div>

        {/* orbit badges */}
        <div data-hero-badge className="absolute left-[0px] top-[250px]"><div data-float><OrbitBadge label="Calendar"><CalendarArt /></OrbitBadge></div></div>
        <div data-hero-badge className="absolute left-[-6px] top-[455px]"><div data-float><OrbitBadge label="Downloads" size={132}><DownloadArt /></OrbitBadge></div></div>
        <div data-hero-badge className="absolute left-[420px] top-[220px]"><div data-float><OrbitBadge label="Courses" size={170}><CapArt /></OrbitBadge></div></div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Creators carousel                                                   */
/* ================================================================== */
function SectionHead({ title, sub, emoji, className = "" }) {
  return (
    <div className={`mx-auto max-w-3xl px-5 text-center ${className}`}>
      <h2 data-reveal className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#131A4D] sm:text-[40px]">
        {title} {emoji && <span className="inline-block origin-bottom-left">{emoji}</span>}
      </h2>
      {sub && <p data-reveal className="mt-3 text-[16px] text-[#3B3F5C] sm:text-[17px]">{sub}</p>}
    </div>
  );
}

function Creators({ creators, real }) {
  const autoplay = useMemo(() => Autoplay({ delay: 3200, stopOnInteraction: false, stopOnMouseEnter: true }), []);
  const [ref, api] = useEmblaCarousel({ loop: creators.length > 2, align: "start", dragFree: true, containScroll: false, skipSnaps: true }, [autoplay]);
  const [sel, setSel] = useState(0);
  const wheelLock = useRef(0);

  useEffect(() => {
    if (!api) return;
    const on = () => setSel(api.selectedScrollSnap());
    api.on("select", on); on();
    return () => api.off("select", on);
  }, [api]);
  useEffect(() => { api?.reInit(); }, [api, creators]);

  // trackpad / shift+wheel horizontal swipes
  const wheel = (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (Math.abs(dx) < 12 || !api) return;
    const now = Date.now(); if (now - wheelLock.current < 450) return; wheelLock.current = now;
    dx > 0 ? api.scrollNext() : api.scrollPrev();
  };
  const key = (e) => { if (e.key === "ArrowRight") api?.scrollNext(); if (e.key === "ArrowLeft") api?.scrollPrev(); };

  const Arrow = ({ dir, className = "" }) => (
    <button aria-label={dir === "prev" ? "Previous creator" : "Next creator"} onClick={() => (dir === "prev" ? api?.scrollPrev() : api?.scrollNext())}
      className={`grid h-14 w-14 place-items-center rounded-full border border-white/70 bg-white/90 text-[#131A4D] shadow-[0_14px_30px_-12px_rgba(19,26,77,0.45)] backdrop-blur transition-all hover:scale-105 hover:bg-[#5B4CFF] hover:text-white ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={dir === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} /></svg>
    </button>
  );

  return (
    <section id="creators" className="relative scroll-mt-20 pb-24 pt-20 sm:pt-28">
      {real
        ? <SectionHead title="Creators are building on SuperCreators" emoji="🚀" sub="See how creators turn their link-in-bio into a real business." />
        : <SectionHead title="One store for every kind of creator" emoji="🚀" sub="Pick your niche — your store comes ready with the right products and checkout." />}
      <div className="relative mt-16 sm:mt-20">
        <div ref={ref} tabIndex={0} onKeyDown={key} onWheel={wheel}
          aria-roledescription="carousel"
          className="relative cursor-grab select-none overflow-hidden px-5 outline-none active:cursor-grabbing sm:px-[max(32px,calc((100vw-1280px)/2))]">
          <div className="flex touch-pan-y gap-6 sm:gap-12">
            {creators.map((c) => <div key={c.id} className="min-w-0 shrink-0"><CreatorCard c={c} /></div>)}
          </div>
        </div>
        {/* side arrows over the carousel (desktop) */}
        <Arrow dir="prev" className="absolute left-4 top-1/2 z-30 hidden -translate-y-1/2 lg:grid xl:left-8" />
        <Arrow dir="next" className="absolute right-4 top-1/2 z-30 hidden -translate-y-1/2 lg:grid xl:right-8" />

        <div className="mx-auto mt-10 flex max-w-[1280px] items-center justify-center gap-4 px-5 sm:justify-between sm:px-8">
          <div className="flex gap-2">
            {creators.map((_, i) => (
              <button key={i} aria-label={`Go to creator ${i + 1}`} onClick={() => api?.scrollTo(i)}
                className={`h-2 rounded-full transition-all duration-500 ${sel === i ? "w-10 bg-[#5B4CFF]" : "w-2 bg-[#D9D7F2] hover:bg-[#B9B5EE]"}`} />
            ))}
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <span className="mr-2 hidden text-[13px] font-semibold text-[#8A8FAD] md:inline">Drag, swipe or use ← →</span>
            <Arrow dir="prev" className="!h-12 !w-12 border-[#E3E1F4]" />
            <Arrow dir="next" className="!h-12 !w-12 border-[#E3E1F4]" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Reviews masonry                                                     */
/* ================================================================== */
function Reviews({ reviews }) {
  return (
    <section id="reviews" className="relative scroll-mt-20 bg-[#EEEDF8] py-24 sm:py-28">
      <SectionHead title="See what creators are saying" emoji="👀" sub="Real stories from people selling with SuperCreators." />
      <div className="mx-auto mt-14 max-w-[1220px] columns-1 gap-8 px-5 sm:columns-2 sm:px-8 lg:columns-3">
        {reviews.map((r) => (
          <div key={r.id} data-reveal className="mb-8 break-inside-avoid"><ReviewCard r={r} /></div>
        ))}
      </div>
    </section>
  );
}

/* ================================================================== */
/* ₹0 stat                                                             */
/* ================================================================== */
function Stat() {
  return (
    <section data-stat className="relative overflow-hidden py-24 sm:py-32">
      <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-center gap-6 px-5 sm:flex-row sm:gap-10">
        <div className="relative grid h-[200px] w-[240px] shrink-0 place-items-center sm:h-[230px] sm:w-[270px]">
          <ScribbleCircle className="absolute inset-0 h-full w-full" />
          <span data-stat-num className="text-[88px] font-extrabold tracking-[-0.06em] text-[#131A4D] sm:text-[104px]">₹0</span>
        </div>
        <div className="text-center sm:text-left">
          <div data-reveal className="text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[44px]">To start. No setup fees.</div>
          <p data-reveal className="mt-3 max-w-md text-[17px] text-[#3B3F5C]">Create your store for free and only pay a small fee when you make a sale.</p>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Suite — "not just another link-in-bio"                              */
/* ================================================================== */
function Suite() {
  const side = [["Home", "M3 11l9-7 9 7v9H3z"], ["My Store", "M4 7h16l-1 13H5zM8 7a4 4 0 0 1 8 0"], ["Courses", "M4 5h16v11H4zM10 9l4 2-4 2z"], ["Bookings", "M4 6h16v14H4zM4 10h16M8 4v4M16 4v4"], ["Payouts", "M3 7h18v10H3zM7 12h4"], ["Analytics", "M5 20V10M11 20V4M17 20v-7"], ["AutoDM", "M21 12a8 8 0 0 1-12 7l-5 1 1-5a8 8 0 1 1 16-3z"], ["Refer & Earn", "M12 3v18M5 10l7-7 7 7"]];
  return (
    <section id="features" data-suite className="relative scroll-mt-20 overflow-hidden pb-24 pt-8 sm:pb-32">
      <SectionHead title="Not just another link‑in‑bio" emoji="✨" sub="Everything you need to run your creator business. All in one place." />
      <div className="relative mx-auto mt-10 h-[250px] max-w-[1100px] sm:mt-20 sm:h-[500px] lg:h-[640px]">
        <div className="absolute left-1/2 top-0 h-[640px] w-[1000px] origin-top -translate-x-1/2 scale-[0.36] sm:scale-[0.75] lg:scale-100">
          {/* orbit circles */}
          <div data-orbit className="absolute left-[0px] top-[10px]"><div data-orbit-float><OrbitBadge tone="soft" label="Calendar" size={170} curved={false}><CalendarArt /></OrbitBadge></div></div>
          <div data-orbit className="absolute left-[-40px] top-[300px]"><div data-orbit-float><OrbitBadge tone="soft" label="Courses" size={200} curved={false}><CapArt /></OrbitBadge></div></div>
          <div data-orbit className="absolute left-[420px] top-[-20px]"><div data-orbit-float><OrbitBadge tone="soft" label={<>Digital<br />Products</>} size={160} curved={false}><BookArt /></OrbitBadge></div></div>
          <div data-orbit className="absolute right-[40px] top-[70px]"><div data-orbit-float><OrbitBadge tone="soft" label="Webinars" size={150} curved={false}><MonitorArt /></OrbitBadge></div></div>
          <div data-orbit className="absolute right-[10px] top-[330px]"><div data-orbit-float><OrbitBadge tone="soft" label="Links" size={140} curved={false}><LinkArt /></OrbitBadge></div></div>

          {/* laptop with dashboard */}
          <div data-laptop className="absolute left-[150px] top-[150px] w-[660px]">
            <Laptop>
              <div className="flex h-full text-[#131A4D]">
                <div className="w-[26%] border-r border-[#EFEFF6] bg-[#FAFAFE] p-3">
                  <div className="mb-3 flex items-center gap-1.5 text-[11px] font-extrabold"><span className="h-3.5 w-3.5 rounded-full bg-[#5B4CFF]" />SuperCreators</div>
                  {side.map(([l, d], i) => (
                    <div key={l} className={`mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-[9.5px] font-semibold ${i === 1 ? "bg-[#5B4CFF] text-white" : "text-[#5A5F80]"}`}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><path d={d} /></svg>{l}
                    </div>
                  ))}
                </div>
                <div className="flex-1 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-extrabold">My Store</span>
                    <span className="flex items-center gap-1.5 text-[9px] font-semibold text-[#5B4CFF]">supercreators.in/ananya <span className="rounded border border-[#D9D6FF] px-1.5 py-0.5">Copy</span></span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <span className="rounded-full border border-[#5B4CFF] px-2.5 py-1 text-[8.5px] font-bold text-[#5B4CFF]">Products</span>
                    <span className="px-2 py-1 text-[8.5px] font-semibold text-[#8A8FAD]">Edit design</span>
                  </div>
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#EFEFF6] p-2.5 shadow-sm">
                    <img src={stock(STOCK.saree, 120, true)} alt="" className="h-8 w-8 rounded-full object-cover" />
                    <div><div className="text-[10px] font-extrabold">Ananya Rao</div><div className="mt-0.5 opacity-70"><SocialDots color="#131A4D" size={8} gap={4} /></div></div>
                  </div>
                  {[["1:1 Coaching", "₹499", "#F2994A"], ["My Full YouTube Guide", "Free", "#FF4F8B"], ["Creator Course", "₹1,499", "#5B4CFF"]].map(([t, p, c]) => (
                    <div key={t} className="mt-2 flex items-center gap-2 rounded-lg border border-[#EFEFF6] p-2">
                      <span className="text-[10px] text-[#C3C5D6]">⋮⋮</span>
                      <span className="h-6 w-6 rounded" style={{ background: c }} />
                      <div className="flex-1"><div className="text-[9.5px] font-bold">{t}</div><div className="text-[8.5px] text-[#8A8FAD]">{p}</div></div>
                      <span className="rounded bg-[#F1F1F7] px-1.5 py-0.5 text-[7.5px] font-semibold text-[#8A8FAD]">Live</span>
                    </div>
                  ))}
                  <div className="mt-3 rounded-lg bg-[#5B4CFF] py-2 text-center text-[9.5px] font-bold text-white">+ Add product</div>
                </div>
              </div>
            </Laptop>
          </div>

          {/* phone */}
          <div data-suite-phone className="absolute left-[640px] top-[230px]">
            <PhoneShell className="h-[420px] w-[205px]">
              <div className="px-3 pt-12 text-center">
                <img src={stock(STOCK.saree, 200, true)} alt="" className="mx-auto block h-20 w-20 rounded-full object-cover ring-4 ring-[#F3EEFF]" />
                <div className="mt-2 text-[13px] font-extrabold">Ananya Rao</div>
                <div className="mt-1 opacity-60"><SocialDots color="#131A4D" size={10} gap={6} /></div>
                <div className="mt-3 rounded-xl border border-[#EFEFF6] p-2.5 text-left shadow-sm">
                  <div className="text-[9.5px] font-extrabold">Book a video call with me</div>
                  <div className="mt-0.5 text-[8px] text-[#8A8FAD]">Free on Mondays & Thursdays</div>
                  <div className="mt-2 rounded-md bg-[#FF2E7E] py-1.5 text-center text-[8.5px] font-bold text-white">Find a time</div>
                </div>
                <div className="mt-2 rounded-xl border border-[#EFEFF6] p-2.5 text-left shadow-sm">
                  <div className="text-[9.5px] font-extrabold">Get my complete creator guide</div>
                  <div className="mt-1 text-[8.5px] font-bold text-[#FF2E7E]">₹299 <span className="text-[#B4B7C9] line-through">₹599</span></div>
                  <div className="mt-2 rounded-md bg-[#FF2E7E] py-1.5 text-center text-[8.5px] font-bold text-white">Get started</div>
                </div>
              </div>
            </PhoneShell>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Alternating features                                                */
/* ================================================================== */
function FeatureCopy({ title, text, align = "left" }) {
  return (
    <div className={`relative z-10 max-w-[520px] ${align === "right" ? "lg:ml-auto lg:text-right" : ""}`}>
      <h3 data-reveal className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[44px]">{title}</h3>
      <p data-reveal className="mt-4 text-[16px] leading-[1.6] text-[#3B3F5C] sm:text-[17px]">{text}</p>
    </div>
  );
}

function Features() {
  return (
    <section className="relative space-y-24 overflow-hidden pb-24 sm:space-y-36 sm:pb-36">
      {/* 1 — no code */}
      <div data-feature="left" className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div className="relative h-[400px] sm:h-[460px]">
          <div data-feature-band className="absolute -left-[50vw] right-[20%] top-[12%] h-[76%] rounded-r-[28px] bg-[#FDE4EE]" />
          <div data-feature-art className="absolute left-1/2 top-0 -translate-x-[10%] sm:left-[42%]">
            <PhoneShell className="h-[400px] w-[196px] sm:h-[440px] sm:w-[216px]">
              <div className="px-3 pt-12 text-center">
                <img src={stock(STOCK.sari2, 200, true)} alt="" className="mx-auto block h-16 w-16 rounded-full object-cover ring-4 ring-[#FFF1EC]" />
                <div className="mt-2 text-[13px] font-extrabold">Ishita Kapoor</div>
                <div className="mt-1 opacity-60"><SocialDots color="#131A4D" size={9} gap={5} /></div>
                <div className="mt-4 h-[180px] rounded-xl border-2 border-dashed border-[#E3E1F4] bg-[#FAFAFE]">
                  <div className="grid h-full place-items-center text-[10px] font-bold text-[#B4B7C9]">+ Drop your products here</div>
                </div>
              </div>
            </PhoneShell>
          </div>
          <div data-feature-art className="absolute left-0 top-[70px] w-[250px] -rotate-6 rounded-2xl bg-white p-4 shadow-[0_24px_50px_-20px_rgba(20,10,90,0.45)] sm:left-[4%] sm:w-[280px]">
            <div className="flex gap-2.5">
              <span className="h-9 w-9 shrink-0 rounded-lg bg-gradient-to-br from-[#6EC6FF] to-[#2E6EF7]" />
              <div><div className="text-[13px] font-extrabold">1:1 Coaching Session</div><div className="text-[10.5px] leading-snug text-[#6B6F8E]">60 minutes to plan your first digital product.</div></div>
            </div>
            <div className="mt-1.5 text-[12px] font-extrabold text-[#FF2E7E]">₹999</div>
            <div className="relative mt-2.5 rounded-xl bg-[#FF2E7E] py-2.5 text-center text-[12px] font-bold text-white">Book a meeting
              <span data-tap className="absolute -bottom-10 left-6 h-14 w-12"><PointerHand className="h-full w-full" /></span>
            </div>
          </div>
          <div data-feature-art className="absolute left-[30%] top-[270px] w-[210px] -rotate-3 rounded-xl bg-white px-3 py-2.5 text-[12px] font-bold shadow-[0_18px_40px_-18px_rgba(20,10,90,0.4)] sm:left-[22%]">Ask me anything <span className="text-[#FF2E7E]">₹99</span></div>
          <div data-feature-art className="absolute left-[38%] top-[330px] w-[200px] -rotate-2 rounded-xl bg-white px-3 py-2.5 text-[12px] font-bold text-[#6B6F8E] shadow-[0_18px_40px_-18px_rgba(20,10,90,0.4)] sm:left-[30%]">✉️ Join my waitlist</div>
        </div>
        <FeatureCopy title="No coding required" text="SuperCreators is the simplest way to get started. Pick a theme, add what you sell and your store is live in minutes — beautiful on every phone." />
      </div>

      {/* 2 — 1-tap checkout */}
      <div data-feature="right" className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div className="order-2 lg:order-1"><FeatureCopy align="right" title="1-tap UPI checkout" text="Your audience shouldn't jump through hoops to pay you. Buyers verify with an OTP and pay by UPI or card right inside your page — no app, no account." /></div>
        <div className="relative order-1 h-[440px] sm:h-[480px] lg:order-2">
          <div data-feature-band className="absolute -right-[50vw] left-[22%] top-[10%] h-[80%] rounded-l-[28px] bg-[#FDF3DF]" />
          <div className="absolute left-1/2 top-0 flex h-[480px] w-[560px] origin-top -translate-x-1/2 scale-[0.62] items-start gap-6 sm:scale-100 lg:left-auto lg:right-0 lg:translate-x-0">
            <div data-feature-art>
              <PhoneShell className="h-[460px] w-[220px]" screenClass="bg-[#2B2A33]">
                <div className="relative h-[56%] overflow-hidden"><img src={stock(STOCK.hero, 600)} alt="" className="absolute inset-0 h-full w-full object-cover object-top" /><div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#2B2A33]" />
                  <div className="absolute inset-x-0 top-11 text-center font-serif-d text-[18px] font-bold text-white">Ananya Rao</div></div>
                <div className="-mt-10 space-y-2 px-3">
                  <div className="relative rounded-xl bg-white p-2.5 shadow-lg">
                    <div className="flex gap-2"><span className="h-7 w-7 shrink-0"><CalendarArt /></span><div><div className="text-[10px] font-extrabold">Book a video call with me</div><div className="text-[9px] font-bold">₹499 <span className="text-[#B4B7C9] line-through">₹999</span></div></div></div>
                    <div className="mt-2 flex justify-between rounded-md bg-[#5B4CFF] px-2.5 py-1.5 text-[9px] font-bold text-white">Book a time <span>→</span></div>
                  </div>
                  <div className="rounded-xl bg-white px-2.5 py-2 text-[9.5px] font-bold">🎧 Listen to my podcast</div>
                  <div className="rounded-xl bg-white px-2.5 py-2 text-[9.5px] font-bold">▶️ My YouTube channel</div>
                </div>
              </PhoneShell>
            </div>
            <div className="mt-[190px] flex shrink-0 text-[#131A4D]">{[0, 1, 2].map((i) => <svg key={i} data-chevron width="22" height="40" viewBox="0 0 22 40" className="-ml-1.5"><path d="M4 4l14 16L4 36" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity={0.85 - i * 0.25} /></svg>)}</div>
            <div data-feature-art>
              <PhoneShell className="h-[460px] w-[220px]" screenClass="bg-white">
                <div className="px-4 pt-12">
                  <div className="text-center text-[11px] font-extrabold">Book a 30-minute call</div>
                  <div className="mt-3 flex items-center justify-between text-[10px] font-bold"><span>‹</span>December 2026<span>›</span></div>
                  <div className="mt-2 grid grid-cols-7 gap-y-1.5 text-center text-[8px] font-semibold text-[#8A8FAD]">
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="font-bold text-[#131A4D]">{d}</span>)}
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                      <span key={d} className={`mx-auto grid h-5 w-5 place-items-center rounded-full ${d === 14 ? "bg-[#131A4D] text-white" : [10, 11, 12, 15, 16].includes(d) ? "border border-[#131A4D] text-[#131A4D]" : ""}`}>{d}</span>
                    ))}
                  </div>
                  <div className="mt-3 flex justify-between border-t border-dashed border-[#E3E1F4] pt-2 text-[10px] font-extrabold"><span>Total</span><span>₹499</span></div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[8.5px] font-bold">
                    <span className="rounded-md border-2 border-[#5B4CFF] py-1.5 text-[#5B4CFF]">UPI</span><span className="rounded-md border border-[#E3E1F4] py-1.5 text-[#8A8FAD]">Card</span><span className="rounded-md border border-[#E3E1F4] py-1.5 text-[#8A8FAD]">Bank</span>
                  </div>
                  <div className="mt-2 text-center text-[7.5px] text-[#8A8FAD]">Secure payments via Razorpay</div>
                  <div className="mt-2 flex justify-between rounded-md bg-[#5B4CFF] px-2.5 py-2 text-[9px] font-bold text-white">Pay ₹499 <span>→</span></div>
                </div>
              </PhoneShell>
            </div>
          </div>
        </div>
      </div>

      {/* 3 — payouts */}
      <div data-feature="left" className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div className="relative h-[400px] sm:h-[440px]">
          <div data-feature-band className="absolute -left-[50vw] right-[18%] top-[12%] h-[76%] rounded-r-[28px] bg-[#DDF7EC]" />
          <div data-feature-art className="absolute left-1/2 top-0 -translate-x-1/2 sm:left-[40%] sm:translate-x-0">
            <PhoneShell className="h-[400px] w-[200px] sm:h-[430px] sm:w-[214px]" screenClass="bg-[#F6F7FB]">
              <div className="px-3.5 pt-12">
                <div className="text-[11px] font-bold text-[#8A8FAD]">Available to withdraw</div>
                <div className="mt-1 text-[26px] font-extrabold tracking-tight">₹24,350</div>
                <svg viewBox="0 0 180 60" className="mt-2 w-full"><path d="M0 52 C25 48 35 42 55 40 S90 26 110 24 150 10 180 6" fill="none" stroke="#16A37F" strokeWidth="2.5" /><path d="M0 52 C25 48 35 42 55 40 S90 26 110 24 150 10 180 6 V60 H0z" fill="#16A37F" opacity=".12" /></svg>
                <div className="mt-2 rounded-xl bg-[#131A4D] py-2.5 text-center text-[10.5px] font-bold text-white">Withdraw to bank</div>
                {[["Creator Course", "+ ₹1,499"], ["1:1 Call", "+ ₹499"], ["Guide PDF", "+ ₹199"]].map(([t, a]) => (
                  <div key={t} className="mt-2 flex justify-between rounded-lg bg-white px-2.5 py-2 text-[9.5px] font-bold shadow-sm"><span>{t}</span><span className="text-[#16A37F]">{a}</span></div>
                ))}
              </div>
            </PhoneShell>
          </div>
          <div data-feature-art className="absolute left-0 top-[260px] flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_24px_50px_-20px_rgba(20,10,90,0.45)] sm:left-[6%]">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#DDF7EC] text-[#16A37F]"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></span>
            <div><div className="text-[13px] font-extrabold">Payout sent</div><div className="text-[11px] text-[#6B6F8E]">to your bank in 24 hours</div></div>
          </div>
        </div>
        <FeatureCopy title="Get paid to your bank within 24 hours" text="Every sale lands in your wallet with a GST-ready invoice. Finish a one-time KYC, withdraw to your bank or UPI, and the money reaches you within 24 hours." />
      </div>
    </section>
  );
}

/* ================================================================== */
/* Simpler solution table                                              */
/* ================================================================== */
const STACK = [
  ["📱", "Link-in-bio store & website", "Website builders", 800],
  ["🗓️", "Calendar & paid bookings", "Scheduling apps", 1000],
  ["🎓", "Course hosting & player", "Course platforms", 3500],
  ["💳", "Checkout & payment pages", "Payment page tools", 700],
  ["📈", "Audience analytics", "Analytics tools", 500],
  ["💬", "Instagram AutoDMs", "DM automation tools", 1200],
  ["🧾", "GST invoices", "Invoicing software", 400],
  ["🔒", "Locked & paid content", "Membership tools", 600]
];

function Simpler({ plans, startHref }) {
  const total = STACK.reduce((s, r) => s + r[3], 0);
  const free = plans.find((p) => !p.paid), premium = plans.find((p) => p.paid);
  return (
    <section className="bg-[#F6F6FA] py-24 sm:py-28">
      <SectionHead title="A simpler (and cheaper) setup" emoji="💰" sub="No more paying for 5+ different apps. SuperCreators brings it all home." />
      <div data-table className="mx-auto mt-12 max-w-[560px] px-5">
        <div className="rounded-[22px] bg-white p-6 shadow-[0_30px_70px_-40px_rgba(19,26,77,0.35)] sm:p-9">
          {STACK.map(([e, t, rep, p]) => (
            <div key={t} data-row className="flex items-center gap-4 py-2.5">
              <span className="w-7 text-[22px]">{e}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold sm:text-[16px]">{t}</div>
                <div className="text-[11px] text-[#9A9DB5]">Replaces {rep.toLowerCase()}</div>
              </div>
              <span className="text-[16px] font-extrabold">₹{p.toLocaleString("en-IN")}</span>
            </div>
          ))}
          <div className="my-4 h-px bg-[#E8E8F0]" />
          <div className="flex items-center gap-4 py-1.5 text-[#B9BCCF]">
            <span className="w-7 text-center text-[20px] font-bold text-[#FF5A6E]">✕</span>
            <span className="flex-1 text-[15px] font-semibold">What you&rsquo;d spend otherwise</span>
            <span data-total data-total-value={total} data-total={total} className="text-[16px] font-extrabold text-[#FF5A6E] line-through">₹{total.toLocaleString("en-IN")}/mo</span>
          </div>
          <div className="mt-2 flex items-center gap-4 py-1.5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#5B4CFF] text-white"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /></svg></span>
            <span className="flex-1 text-[19px] font-extrabold sm:text-[21px]">Join SuperCreators ✨</span>
            <span className="text-right text-[19px] font-extrabold sm:text-[21px]">₹0<span className="text-[13px] font-semibold text-[#6B6F8E]"> to start</span></span>
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-[#9A9DB5]">
            Tool costs are typical monthly estimates. SuperCreators is free to start: {free.commission}% commission per sale{premium && premium.commission < free.commission ? `, or ${premium.commission}% on Premium` : ""}. All plans are below.
          </p>
        </div>
        <div className="mt-10 flex justify-center">
          <Link href={startHref} className="group inline-flex items-center gap-10 rounded-full bg-[#131A4D] px-9 py-5 text-[20px] font-bold text-white shadow-[0_20px_40px_-16px_rgba(19,26,77,0.7)] transition-transform hover:-translate-y-1">
            Start for free
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-1"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Pricing — plans come from Admin → Plans & pricing                   */
/* ================================================================== */
function Pricing({ plans, user, startHref }) {
  const free = plans.find((p) => !p.paid), premium = plans.find((p) => p.paid);
  // Paid plans go to Billing with that plan picked; new visitors sign up first.
  const hrefFor = (p) => {
    if (!p.paid) return startHref;
    const billing = `/dashboard/settings/billing?plan=${p.id}`;
    return user ? billing : `/signup?next=${encodeURIComponent(billing)}`;
  };
  const cheaper = premium && free && premium.commission < free.commission;
  const even = breakEven({ free, monthly: plans.find((p) => p.id === "monthly") });
  const width = plans.length > 3 ? "max-w-[1240px]" : plans.length === 3 ? "max-w-[1040px]" : "max-w-[820px]";
  return (
    <section id="pricing" className="scroll-mt-20 py-24 sm:py-28">
      <div className={`mx-auto px-5 sm:px-8 ${width}`}>
        <h2 data-reveal className="max-w-[640px] text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[42px]">You set the price.<br />We take a small cut.</h2>
        <p data-reveal className="mt-4 max-w-[560px] text-[16px] leading-[1.6] text-[#3B3F5C] sm:text-[17px]">
          {cheaper ? `It's ${free.commission}% of each sale on Free. If you sell regularly, Premium brings that down to ${premium.commission}%.` : "Start free and upgrade whenever you're ready."}
        </p>
      </div>
      <div className={`mx-auto mt-12 grid gap-x-4 gap-y-6 px-5 sm:px-8 ${PLAN_GRID[plans.length] || PLAN_GRID[4]}`}>
        {plans.map((p) => <div key={p.id} data-reveal><PlanCard plan={p} href={hrefFor(p)} cta={planCta(p)} /></div>)}
      </div>
      {cheaper && (
        <div data-reveal className={`mx-auto mt-16 grid items-start gap-x-14 gap-y-6 px-5 sm:px-8 ${width} ${plans.length > 2 ? "lg:grid-cols-[320px_1fr]" : ""}`}>
          <div>
            <h3 className="text-[21px] font-extrabold leading-[1.25] tracking-[-0.02em] sm:text-[24px]">Is Premium worth it for you?</h3>
            {even > 0 && (
              <p className="mt-3 text-[15.5px] leading-[1.6] text-[#3B3F5C]">
                The monthly plan pays for itself once you sell about <b className="font-bold text-[#131A4D]">₹{even.toLocaleString("en-IN")} a month</b>. Selling less than that? Stay on Free, it&apos;s the better deal.
              </p>
            )}
          </div>
          <CommissionTable free={free} premium={premium} />
        </div>
      )}
    </section>
  );
}

/* ================================================================== */
/* Integrations                                                        */
/* ================================================================== */
function Integrations() {
  const nodes = [["insta", "#E1306C", 26, 30], ["cal", "#2E6EF7", 112, 30], ["pay", "#0B72E7", 26, 118], ["upi", "#16A37F", 112, 118], ["video", "#2D8CFF", 26, 206], ["play", "#FF0033", 112, 206]];
  return (
    <section data-integrations className="py-20 sm:py-28">
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div className="relative h-[300px]">
          <div className="absolute -left-[50vw] right-[18%] top-0 h-full rounded-r-[24px] bg-[#EEEDF8]" />
          <div className="absolute left-0 top-0 h-full w-[200px] sm:left-[4%]">
            <svg className="absolute left-0 top-0 h-full w-[240px] overflow-visible" viewBox="0 0 240 300">
              {nodes.map(([k, , x, y]) => <path key={k} d={`M${x + 22} ${y + 22} C ${x + 110} ${y + 22}, 170 150, 236 150`} stroke="#C9C5F2" strokeWidth="2" strokeDasharray="4 6" fill="none" />)}
            </svg>
            {nodes.map(([k, c, x, y]) => (
              <span key={k} data-node className="absolute grid h-11 w-11 place-items-center rounded-full bg-white shadow-[0_10px_20px_-8px_rgba(20,10,90,0.35)]" style={{ left: x, top: y, color: c }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{APP_GLYPH[k]}</svg>
              </span>
            ))}
          </div>
          <div data-node className="absolute left-[200px] top-1/2 grid h-[190px] w-[190px] -translate-y-1/2 place-items-center rounded-full text-white shadow-[0_30px_60px_-20px_rgba(91,76,255,0.8)] sm:left-[260px]" style={{ background: "linear-gradient(145deg,#7C6CFF 0%,#5B4CFF 45%,#2E6EF7 100%)" }}>
            <span className="text-[86px] font-extrabold leading-none">₹</span>
          </div>
        </div>
        <div>
          <h3 data-reveal className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.035em] sm:text-[44px]">Works with the apps<br />you already use</h3>
          <p data-reveal className="mt-4 max-w-md text-[17px] leading-relaxed text-[#3B3F5C]">Instagram, Google Calendar, Google Meet, Zoom, YouTube, Razorpay and UPI — connected out of the box.</p>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Final CTA + footer                                                  */
/* ================================================================== */
function FinalCta({ startHref }) {
  return (
    <section className="relative overflow-hidden py-20 text-center sm:py-24">
      <h3 data-reveal className="text-[30px] font-extrabold tracking-[-0.03em] sm:text-[40px]">Start your store today — it&rsquo;s free</h3>
      <div data-reveal className="mt-8 flex justify-center">
        <Link href={startHref} className="rounded-full bg-[#131A4D] px-12 py-5 text-[18px] font-bold text-white shadow-[0_20px_40px_-16px_rgba(19,26,77,0.7)] transition-transform hover:-translate-y-1">Create my store</Link>
      </div>
    </section>
  );
}

function Footer({ go }) {
  const links = [["Log in", "/login"], ["Sign up", "/signup"], ["Creators", "#creators"], ["Pricing", "#pricing"], ["Contact us", "/contact"], ["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Disclaimer", "/disclaimer"]];
  return (
    <footer className="bg-[#F1F2F6]">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-14 sm:grid-cols-2 sm:px-10">
        <div className="flex flex-col justify-between gap-10">
          <div className="flex gap-3">
            {["play", "insta", "mail"].map((k) => (
              <span key={k} className="grid h-8 w-8 place-items-center rounded-full bg-[#131A4D] text-white">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{APP_GLYPH[k]}</svg>
              </span>
            ))}
          </div>
          <Logo />
        </div>
        <ul className="space-y-2.5 sm:justify-self-end">
          {links.map(([l, h]) => (
            <li key={l}>
              {h.startsWith("#")
                ? <a href={h} onClick={(e) => go(e, h.slice(1))} className="text-[14px] font-medium text-[#4A4F73] hover:text-[#5B4CFF]">{l}</a>
                : <Link href={h} className="text-[14px] font-medium text-[#4A4F73] hover:text-[#5B4CFF]">{l}</Link>}
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-[#E2E3EB] py-6 text-center text-[13px] text-[#8A8FAD]">© {new Date().getFullYear()} SuperCreators. Made in India.</div>
    </footer>
  );
}
