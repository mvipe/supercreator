"use client";
/**
 * Pricing cards. The home page and the live preview in Admin → Plans & pricing
 * both render these, so the admin always sees exactly what visitors will see.
 * Plan shape comes from buildPlans() in lib/plans.js.
 */
import Link from "next/link";
import { rupees } from "@/lib/plans";

/** Hand-drawn underline for the recommended plan's price. */
const Underline = () => (
  <svg viewBox="0 0 120 9" preserveAspectRatio="none" className="absolute -bottom-2.5 left-0 h-[9px] w-full" aria-hidden="true">
    <path d="M2 6.2C22 3.4 47 2.6 70 3.3c16 .5 31 1.3 48 .4M9 8c26-2.2 58-2.6 92-1.6" fill="none" stroke="#5B4CFF" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export function PlanCard({ plan, href, cta }) {
  const main = plan.highlight;
  const keep = 1000 - (1000 * plan.commission) / 100;
  const saved = plan.savePercent > 0 ? plan.compareAt - plan.price : 0;
  const button = `mt-7 block rounded-[5px] border px-4 py-3 text-center text-[15px] font-bold transition-colors ${
    main ? `border-[#131A4D] bg-[#131A4D] text-white ${href ? "hover:border-[#5B4CFF] hover:bg-[#5B4CFF]" : ""}`
      : `border-[#B9BCD0] bg-white text-[#131A4D] ${href ? "hover:border-[#131A4D]" : ""}`}`;

  return (
    <div className={`relative flex h-full flex-col rounded-[6px] bg-white text-[#131A4D] ${main ? "border-2 border-[#131A4D] p-[23px]" : "border border-[#D5D7E3] p-6"}`}>
      {plan.badge && (
        <span className={`absolute -top-3 right-5 rounded-[3px] px-2 py-0.5 text-[12.5px] font-bold ${main ? "rotate-2 bg-[#FFD84D] text-[#131A4D]" : "border border-[#D5D7E3] bg-white text-[#4A4F73]"}`}>{plan.badge}</span>
      )}
      <h3 className="text-[17px] font-bold leading-tight">{plan.name}</h3>
      <p className="mt-1.5 text-[14px] leading-[1.5] text-[#5A5F80] sm:min-h-[42px]">{plan.tagline}</p>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-2">
        <span className="relative text-[36px] font-extrabold leading-none tracking-[-0.03em]">{rupees(plan.price)}{main && <Underline />}</span>
        <span className="text-[14px] text-[#5A5F80]">{plan.paid ? `for ${plan.length}` : "for as long as you like"}</span>
      </div>
      <p className="mt-4 text-[14px] leading-[1.5] text-[#5A5F80] sm:min-h-[42px]">
        {saved > 0 ? <>About {rupees(plan.perMonth)} a month.<br /><b className="font-semibold text-[#131A4D]">{rupees(saved)} less</b> than paying monthly.</>
          : plan.paid ? "Pay again only if you want another month." : "No card needed."}
      </p>

      <p className="mt-5 border-t border-dashed border-[#C6C9DA] pt-5 text-[15px] leading-[1.5]">
        <b className="font-bold">We take {plan.commission}%.</b><br />Sell for ₹1,000, you get {rupees(keep)}.
      </p>

      <ul className="mt-5 flex-1 space-y-2 border-t border-dashed border-[#C6C9DA] pt-5 text-[14.5px] leading-[1.5] text-[#3B3F5C]">
        {plan.features.map((f, i) => <li key={i}>{f}</li>)}
      </ul>

      {href ? <Link href={href} className={button}>{cta}</Link> : <span className={button}>{cta}</span>}
    </div>
  );
}

export const planCta = (p) => (p.paid ? `Get ${p.name}` : "Start for free");

/** Tailwind needs whole class names, so spell each column count out. */
export const PLAN_GRID = { 1: "max-w-[340px]", 2: "max-w-[700px] sm:grid-cols-2", 3: "max-w-[1040px] md:grid-cols-3", 4: "max-w-[1240px] sm:grid-cols-2 xl:grid-cols-4" };

/** Monthly sales above which paying for this plan costs less than Free's commission. */
export function breakEven({ free, monthly }) {
  const diff = free && monthly ? free.commission - monthly.commission : 0;
  return diff > 0 && monthly.price > 0 ? Math.ceil((monthly.price * 100) / diff / 100) * 100 : 0;
}

/** What Free and Premium cost in commission at a few sales levels. */
export function CommissionTable({ free, premium }) {
  if (!free || !premium || premium.commission >= free.commission) return null;
  const cell = "px-2 py-3.5 text-right last:pr-3 sm:px-6 sm:last:pr-6";
  return (
    <div className="overflow-hidden rounded-[6px] border border-[#D5D7E3] bg-white">
      <table className="w-full text-[14px] text-[#131A4D] sm:text-[15.5px]">
        <thead className="text-[12.5px] text-[#5A5F80] sm:text-[14px]">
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
              <tr key={v} className="border-t border-dashed border-[#C6C9DA]">
                <th scope="row" className="px-3 py-3.5 text-left font-bold sm:px-6">{rupees(v)}</th>
                <td className={cell}>{rupees(a)}</td>
                <td className={cell}>{rupees(b)}</td>
                <td className={`${cell} font-bold`}>{rupees(a - b)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
