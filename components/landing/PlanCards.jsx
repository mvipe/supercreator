"use client";
/**
 * Pricing cards. The home page and the live preview in Admin → Plans & pricing
 * both render these, so the admin always sees exactly what visitors will see.
 * Plan shape comes from buildPlans() in lib/plans.js.
 */
import Link from "next/link";
import { rupees } from "@/lib/plans";

const Tick = ({ color }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="mt-[2px] shrink-0" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);

export function PlanCard({ plan, href, cta }) {
  const dark = plan.highlight;
  const muted = dark ? "text-white/70" : "text-[#6B6F8E]";
  const keep = 1000 - (1000 * plan.commission) / 100;
  const button = `mt-6 block rounded-full border-2 px-5 py-3 text-center text-[16px] font-extrabold transition-transform ${href ? "hover:-translate-y-0.5" : ""} ${
    dark ? "border-transparent bg-[#3DF2B5] text-[#0B1F4A]" : plan.paid ? "border-transparent bg-[#5B4CFF] text-white" : "border-[#131A4D] text-[#131A4D]"}`;

  return (
    <div className={`flex h-full flex-col rounded-[22px] border p-6 ${dark ? "border-[#131A4D] bg-[#131A4D] text-white shadow-[0_30px_60px_-28px_rgba(19,26,77,0.75)]" : "border-[#E3E4EF] bg-white text-[#131A4D]"}`}>
      <div className="flex min-h-[28px] items-start justify-between gap-2">
        <h3 className="text-[18px] font-extrabold leading-tight">{plan.name}</h3>
        {plan.badge && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${dark ? "bg-[#3DF2B5] text-[#0B1F4A]" : "bg-[#ECEAFF] text-[#4335E0]"}`}>{plan.badge}</span>}
      </div>
      <p className={`mt-1.5 text-[14px] sm:min-h-[42px] leading-[1.5] ${muted}`}>{plan.tagline}</p>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[38px] font-extrabold leading-none tracking-[-0.04em]">{rupees(plan.price)}</span>
        <span className={`text-[14px] font-semibold ${muted}`}>{plan.paid ? `/ ${plan.per}` : "forever"}</span>
      </div>
      <div className={`mt-2.5 min-h-[24px] text-[14px] ${muted}`}>
        {plan.savePercent > 0 ? (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <s>{rupees(plan.compareAt)}</s>
            <span className={`rounded-md px-2 py-0.5 text-[13px] font-extrabold ${dark ? "bg-white/15 text-[#3DF2B5]" : "bg-[#DDF7EC] text-[#0B7A5C]"}`}>Save {plan.savePercent}%</span>
            <span>{rupees(plan.perMonth)}/month</span>
          </span>
        ) : plan.paid ? "Paid month to month" : "No card needed"}
      </div>

      <div className={`mt-5 rounded-2xl px-4 py-3.5 ${dark ? "bg-white/10" : "bg-[#F6F6FA]"}`}>
        <div className="flex items-baseline gap-2">
          <span className="text-[28px] font-extrabold leading-none tracking-[-0.03em]">{plan.commission}%</span>
          <span className="text-[15px] font-bold">commission</span>
        </div>
        <div className={`mt-1.5 text-[13px] ${muted}`}>You keep {rupees(keep)} of a ₹1,000 sale</div>
      </div>

      <ul className="mt-5 flex-1 space-y-2.5 text-[14.5px] leading-[1.45]">
        {plan.features.map((f, i) => (
          <li key={i} className="flex gap-2.5"><Tick color={dark ? "#3DF2B5" : "#16A37F"} /><span>{f}</span></li>
        ))}
      </ul>

      {href ? <Link href={href} className={button}>{cta}</Link> : <span className={button}>{cta}</span>}
    </div>
  );
}

export const planCta = (p) => (p.paid ? `Get ${p.name}` : "Start for free");

/** Tailwind needs whole class names, so spell each column count out. */
export const PLAN_GRID = { 1: "max-w-[340px]", 2: "max-w-[700px] sm:grid-cols-2", 3: "max-w-[1040px] md:grid-cols-3", 4: "max-w-[1240px] sm:grid-cols-2 xl:grid-cols-4" };

/** What Free and Premium cost in commission at a few sales levels. */
export function CommissionTable({ free, premium }) {
  if (!free || !premium || premium.commission >= free.commission) return null;
  const cell = "px-3 py-3.5 text-right sm:px-6";
  return (
    <div className="overflow-hidden rounded-[22px] border border-[#E3E4EF] bg-white">
      <table className="w-full text-[14px] text-[#131A4D] sm:text-[15.5px]">
        <thead className="bg-[#F6F6FA] text-[12.5px] text-[#5A5F80] sm:text-[14px]">
          <tr>
            <th scope="col" className="px-3 py-3 text-left font-bold sm:px-6">Your sales</th>
            <th scope="col" className={`${cell} font-bold`}>Free ({free.commission}%)</th>
            <th scope="col" className={`${cell} font-bold`}>Premium ({premium.commission}%)</th>
            <th scope="col" className={`${cell} font-bold`}>You save</th>
          </tr>
        </thead>
        <tbody>
          {[10000, 50000, 100000].map((v) => {
            const a = (v * free.commission) / 100, b = (v * premium.commission) / 100;
            return (
              <tr key={v} className="border-t border-[#EDEDF4]">
                <th scope="row" className="px-3 py-3.5 text-left font-bold sm:px-6">{rupees(v)}</th>
                <td className={cell}>{rupees(a)}</td>
                <td className={cell}>{rupees(b)}</td>
                <td className={`${cell} font-extrabold text-[#0B7A5C]`}>{rupees(a - b)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
