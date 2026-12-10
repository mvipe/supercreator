import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, isStaff } from "@/lib/supabaseAdmin";

async function requireAdmin(req) {
  const user = await getUserFromRequest(req);
  if (!user) return { error: "Please sign in first.", status: 401 };
  if (!(await isStaff(user))) return { error: "Not authorized.", status: 403 };
  return { user };
}

const MISSING = "Landing table not found — run supabase/landing.sql in Supabase SQL Editor.";
const isMissing = (e) => /mp_landing_items|schema cache|does not exist/i.test(e?.message || "");

const SECTIONS = ["creator", "review", "hero"];
const KINDS = { creator: ["card"], review: ["tweet", "video", "image", "chat"], hero: ["photo"] };
const clip = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);

export async function GET(req) {
  const auth = await requireAdmin(req);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { data, error } = await supabaseAdmin.from("mp_landing_items").select("*").order("section").order("position").order("created_at");
  if (error) return NextResponse.json({ error: isMissing(error) ? MISSING : error.message, items: [] }, { status: isMissing(error) ? 200 : 500 });
  return NextResponse.json({ items: data });
}

export async function POST(req) {
  const auth = await requireAdmin(req);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const b = await req.json();
    const t = () => supabaseAdmin.from("mp_landing_items");

    if (b.action === "delete") {
      if (!b.id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
      const { error } = await t().delete().eq("id", b.id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    if (b.action === "toggle") {
      const { data, error } = await t().update({ published: !!b.published }).eq("id", b.id).select("*").single();
      if (error) throw error;
      return NextResponse.json({ item: data });
    }
    if (b.action === "reorder" && Array.isArray(b.ids)) {
      await Promise.all(b.ids.map((id, i) => t().update({ position: i }).eq("id", id)));
      return NextResponse.json({ ok: true });
    }

    const section = SECTIONS.includes(b.section) ? b.section : null;
    if (!section) return NextResponse.json({ error: "Pick a section." }, { status: 400 });
    const kind = KINDS[section].includes(b.kind) ? b.kind : KINDS[section][0];

    const row = {
      section, kind,
      name: clip(b.name, 80), handle: clip(b.handle, 60), avatar_url: clip(b.avatar_url, 1000),
      media_url: clip(b.media_url, 1000), poster_url: clip(b.poster_url, 1000),
      body: clip(b.body, kind === "tweet" ? 400 : 300), tag: clip(b.tag, 60), followers: clip(b.followers, 40),
      link_url: clip(b.link_url, 500), accent: /^#[0-9a-f]{6}$/i.test(b.accent || "") ? b.accent : null,
      position: Number(b.position) || 0, published: b.published !== false
    };
    if ((kind === "video" || kind === "image" || section === "hero") && !row.media_url)
      return NextResponse.json({ error: kind === "video" ? "Upload a video first." : "Upload an image first." }, { status: 400 });
    if ((kind === "tweet" || kind === "chat") && !row.body)
      return NextResponse.json({ error: "Write the review text." }, { status: 400 });
    if (section === "creator" && !row.name)
      return NextResponse.json({ error: "Add the creator's name." }, { status: 400 });

    // Only one hero photo — replace the previous one.
    if (section === "hero" && !b.id) await t().delete().eq("section", "hero");

    const { data, error } = b.id ? await t().update(row).eq("id", b.id).select("*").single() : await t().insert(row).select("*").single();
    if (error) throw error;
    return NextResponse.json({ item: data });
  } catch (e) {
    return NextResponse.json({ error: isMissing(e) ? MISSING : e.message }, { status: 500 });
  }
}
