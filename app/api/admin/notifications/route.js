import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest, isStaff } from "@/lib/supabaseAdmin";
import { sendNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const TYPES = ["info", "success", "warning", "error"];
const TARGETS = ["all", "free_users", "pro_users", "specific_user"];

async function requireAdmin(req) {
  const user = await getUserFromRequest(req);
  if (!user) return { error: "Please sign in first.", status: 401 };
  const { data: profile } = await supabaseAdmin.from("mp_profiles").select("plan").eq("user_id", user.id).maybeSingle();
  const ok = profile?.plan === "admin" || profile?.plan === "superadmin" || (await isStaff(user));
  if (!ok) return { error: "Admins only.", status: 403 };
  return { user };
}

// Recent notifications (works whatever columns the table has).
export async function GET(req) {
  try {
    const a = await requireAdmin(req);
    if (a.error) return NextResponse.json({ error: a.error }, { status: a.status });
    const { data, error } = await supabaseAdmin.from("mp_notifications")
      .select("*").order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return NextResponse.json({ notifications: data || [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// Send a notification to all / free / pro creators, or one creator.
export async function POST(req) {
  try {
    const a = await requireAdmin(req);
    if (a.error) return NextResponse.json({ error: a.error }, { status: a.status });

    const b = await req.json();
    const title = String(b.title || "").trim();
    const message = String(b.message || "").trim();
    if (!title || !message) return NextResponse.json({ error: "Title and message are required." }, { status: 400 });

    const type = TYPES.includes(b.type) ? b.type : "info";
    const targetType = TARGETS.includes(b.target_type) ? b.target_type : "all";
    if (targetType === "specific_user" && !b.target_user_id) {
      return NextResponse.json({ error: "Pick the creator to notify." }, { status: 400 });
    }
    let expiresAt = null;
    if (b.expires_at) {
      const d = new Date(b.expires_at);
      if (Number.isNaN(d.getTime())) return NextResponse.json({ error: "Invalid expiry date." }, { status: 400 });
      if (d <= new Date()) return NextResponse.json({ error: "Expiry must be in the future." }, { status: 400 });
      expiresAt = d.toISOString();
    }

    const res = await sendNotification({
      title, message, type, targetType,
      targetUserId: b.target_user_id || null,
      expiresAt, createdBy: a.user.id
    });

    return NextResponse.json({ success: true, count: res.count, mode: res.mode, notification: res.notification });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
