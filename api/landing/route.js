import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

// Public: published landing content. Empty arrays (→ page shows samples) if
// the table hasn't been created yet.
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin.from("mp_landing_items")
      .select("id, section, kind, name, handle, avatar_url, media_url, poster_url, body, tag, followers, link_url, accent, position")
      .eq("published", true).order("position").order("created_at");
    if (error) throw error;
    const by = (s) => (data || []).filter((x) => x.section === s);
    return NextResponse.json({ creators: by("creator"), reviews: by("review"), hero: by("hero")[0] || null },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ creators: [], reviews: [], hero: null });
  }
}
