import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, getActiveOwnerId } from "@/lib/supabaseAdmin";
import { fb, fbAll, pickAction, linksIn } from "@/lib/fbAds";
import { grossPaise, netPaise } from "@/lib/earnings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const istDate = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (ymd, n) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
function resolveRange(p) {
  const today = istDate(); const r = p.get("range") || "today";
  if (r === "custom" && ISO.test(p.get("since") || "") && ISO.test(p.get("until") || "")) {
    let [s, u] = [p.get("since"), p.get("until")]; if (s > u) [s, u] = [u, s]; return { range: r, since: s, until: u };
  }
  if (r === "yesterday") return { range: r, since: addDays(today, -1), until: addDays(today, -1) };
  if (r === "7d") return { range: r, since: addDays(today, -6), until: today };
  if (r === "30d") return { range: r, since: addDays(today, -29), until: today };
  if (r === "this_month") return { range: r, since: `${today.slice(0, 8)}01`, until: today };
  return { range: "today", since: today, until: today };
}

const PREFIX = { course: "c", event: "e", locked: "l", payment: "p", book: "b" };
const TYPE_LABEL = { course: "Course", event: "Event", locked: "Locked content", payment: "Payment page", book: "Book", booking: "Bookings", store: "Store page" };

export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const ownerId = await getActiveOwnerId(user);
  const { range, since, until } = resolveRange(new URL(req.url).searchParams);

  const { data: meta } = await supabaseAdmin.from("mp_creator_meta").select("*").eq("user_id", ownerId).maybeSingle();

  // ---- the creator's products (what spend + sales are grouped by)
  const [{ data: prof }, { data: courses }, { data: prods }, { data: sessions }, { data: maps }] = await Promise.all([
    supabaseAdmin.from("mp_profiles").select("username").eq("user_id", ownerId).maybeSingle(),
    supabaseAdmin.from("mp_courses").select("id,title,slug").eq("owner_id", ownerId),
    supabaseAdmin.from("mp_products").select("id,type,title,slug").eq("owner_id", ownerId),
    supabaseAdmin.from("mp_sessions").select("id").eq("owner_id", ownerId),
    supabaseAdmin.from("mp_meta_campaign_map").select("campaign_id,product_key").eq("user_id", ownerId)
  ]);
  const catalog = {};
  const add = (key, type, title, path) => { catalog[key] = { key, type, typeLabel: TYPE_LABEL[type] || type, title, path }; };
  for (const c of courses || []) add(`course:${c.id}`, "course", c.title || "Untitled course", c.slug ? `/c/${c.slug}` : null);
  for (const p of prods || []) add(`${p.type}:${p.id}`, p.type, p.title || "Untitled", p.slug && PREFIX[p.type] ? `/${PREFIX[p.type]}/${p.slug}` : null);
  if ((sessions || []).length) add("booking:*", "booking", "1:1 Bookings", prof?.username ? `/book/${prof.username}` : null);
  add("store", "store", "Store page", prof?.username ? `/${prof.username}` : null);

  const matchLink = (url) => {
    let path; try { path = new URL(url).pathname.replace(/\/+$/, "") || "/"; } catch { return null; }
    for (const c of Object.values(catalog)) {
      if (!c.path || c.key === "store") continue;
      if (path === c.path || path.startsWith(c.path + "/")) return c.key;
    }
    if (prof?.username && (path === `/${prof.username}` || path === `/w/${prof.username}` || path === `/u/${prof.username}`)) return "store";
    return null;
  };

  // ---- sales from our own database (exact)
  const from = `${since}T00:00:00+05:30`, to = `${addDays(until, 1)}T00:00:00+05:30`;
  const { data: orders } = await supabaseAdmin.from("mp_orders").select("*")
    .eq("owner_id", ownerId).eq("status", "paid").gte("created_at", from).lt("created_at", to).limit(20000);
  const rows = {};
  const days = {};
  for (let d = since; d <= until; d = addDays(d, 1)) days[d] = { date: d, spend: 0, orders: 0, gross: 0, net: 0 };
  const row = (key) => (rows[key] ||= { ...(catalog[key] || { key, type: "other", typeLabel: "Other", title: "Unknown product", path: null }), spend: 0, impressions: 0, clicks: 0, metaPurchases: 0, metaValue: 0, sales: 0, gross: 0, net: 0 });
  for (const o of orders || []) {
    const key = o.product_type === "booking" ? "booking:*" : `${o.product_type}:${o.product_id}`;
    const r = row(key); r.sales += 1; r.gross += grossPaise(o) / 100; r.net += netPaise(o) / 100;
    const day = days[istDate(new Date(o.created_at))];
    if (day) { day.orders += 1; day.gross += grossPaise(o) / 100; day.net += netPaise(o) / 100; }
  }

  // ---- ad spend from the creator's Meta ad account
  let ads = { connected: !!meta?.access_token, adAccount: meta?.ad_account_id ? { id: meta.ad_account_id, name: meta.ad_account_name, currency: meta.currency } : null, error: null };
  const campaigns = {};
  let unassignedSpend = 0;
  if (meta?.access_token && meta?.ad_account_id) {
    try {
      // Day-by-day spend for the whole ad account.
      const perDay = await fbAll(`${meta.ad_account_id}/insights`, meta.access_token, {
        level: "account", time_range: { since, until }, time_increment: 1, fields: "spend", limit: 500
      });
      for (const d of perDay) if (days[d.date_start]) days[d.date_start].spend = Number(d.spend) || 0;

      const insights = await fbAll(`${meta.ad_account_id}/insights`, meta.access_token, {
        level: "ad", time_range: { since, until }, limit: 500,
        fields: "ad_id,ad_name,campaign_id,campaign_name,spend,impressions,clicks,actions,action_values"
      });
      // Landing links of each ad, 50 at a time.
      const ids = [...new Set(insights.map((i) => i.ad_id))];
      const linksByAd = {};
      for (let i = 0; i < ids.length; i += 50) {
        const chunk = ids.slice(i, i + 50);
        const j = await fb("", meta.access_token, { ids: chunk.join(","), fields: "creative{object_story_spec,asset_feed_spec,link_url,template_url,url_tags}" }).catch(() => ({}));
        for (const id of chunk) linksByAd[id] = [...linksIn(j[id]?.creative)];
      }
      const manual = Object.fromEntries((maps || []).map((m) => [m.campaign_id, m.product_key]));

      for (const i of insights) {
        const spend = Number(i.spend) || 0;
        const auto = (linksByAd[i.ad_id] || []).map(matchLink).find(Boolean) || null;
        const key = manual[i.campaign_id] || auto;
        const c = (campaigns[i.campaign_id] ||= { id: i.campaign_id, name: i.campaign_name, spend: 0, impressions: 0, clicks: 0, purchases: 0, manual: manual[i.campaign_id] || null, autoKeys: new Set() });
        c.spend += spend; c.impressions += Number(i.impressions) || 0; c.clicks += Number(i.clicks) || 0;
        c.purchases += pickAction(i.actions);
        if (auto) c.autoKeys.add(auto);
        if (!key || key === "ignore") { unassignedSpend += key === "ignore" ? 0 : spend; continue; }
        const r = row(key);
        r.spend += spend; r.impressions += Number(i.impressions) || 0; r.clicks += Number(i.clicks) || 0;
        r.metaPurchases += pickAction(i.actions); r.metaValue += pickAction(i.action_values);
      }
    } catch (e) {
      ads.error = e.code === 190 ? "Your Facebook connection expired. Please reconnect." : e.message;
      ads.expired = e.code === 190;
    }
  }

  const products = Object.values(rows).map((r) => ({
    ...r,
    profit: r.net - r.spend,
    roas: r.spend > 0 ? r.gross / r.spend : null,
    costPerSale: r.spend > 0 && r.sales ? r.spend / r.sales : null
  })).sort((a, b) => (b.spend - a.spend) || (b.gross - a.gross));

  const totals = products.reduce((t, r) => ({ spend: t.spend + r.spend, gross: t.gross + r.gross, net: t.net + r.net, sales: t.sales + r.sales, metaPurchases: t.metaPurchases + r.metaPurchases }), { spend: 0, gross: 0, net: 0, sales: 0, metaPurchases: 0 });
  totals.spend += unassignedSpend;
  totals.unassignedSpend = unassignedSpend;
  totals.profit = totals.net - totals.spend;
  totals.roas = totals.spend > 0 ? totals.gross / totals.spend : null;

  return NextResponse.json({
    range, since, until, ads, totals, products,
    daily: Object.values(days).map((d) => ({ ...d, profit: d.net - d.spend, roas: d.spend > 0 ? d.gross / d.spend : null })),
    campaigns: Object.values(campaigns).map((c) => ({ ...c, autoKeys: [...c.autoKeys], autoKey: c.autoKeys.size === 1 ? [...c.autoKeys][0] : null })).sort((a, b) => b.spend - a.spend),
    catalog: Object.values(catalog)
  });
}
