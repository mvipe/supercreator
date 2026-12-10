import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { notificationsFor, markRead } from "@/lib/notifications";

export const dynamic = "force-dynamic";

// Notifications for the signed-in creator (+ read state).
export async function GET(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let profile = null;
    for (const sel of ["plan, plan_expires_at, is_admin, is_super_admin", "plan, plan_expires_at", "plan"]) {
      const { data, error } = await supabaseAdmin.from("mp_profiles").select(sel).eq("user_id", user.id).maybeSingle();
      if (!error) { profile = data; break; }
    }

    const notifications = await notificationsFor(user, profile);
    return NextResponse.json({ notifications }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Mark one as read.
export async function PATCH(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { notificationId } = await req.json();
    if (!notificationId) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    await markRead(user.id, notificationId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
