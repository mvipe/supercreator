// =============================================================
// SuperCreators — admin notifications (server only).
//
// The live database can be in one of two shapes:
//   OLD (schema.sql)        one row per user: user_id NOT NULL, read boolean
//   NEW (notifications.sql) one broadcast row: target_type, published,
//                           expires_at, read state in mp_user_notifications
//
// The admin panel used to assume NEW and failed outright on OLD with
// "Could not find the 'expires_at' column of 'mp_notifications'".
// Everything here works on BOTH: it tries a broadcast row, drops any column
// the table doesn't have, and if the table still needs a user_id it falls
// back to one row per recipient.
// =============================================================

import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MISSING_COL = /Could not find the '([^']+)' column/i;
const NEEDS_USER = /null value in column "user_id"|"user_id".*not-null/i;

/** Is this profile on an active Pro plan (same rule as /api/me)? */
function isPro(p) {
  if (!p) return false;
  if (p.is_admin || p.is_super_admin || p.plan === "admin" || p.plan === "superadmin") return true;
  if (p.plan !== "pro") return false;
  return !p.plan_expires_at || new Date(p.plan_expires_at) > new Date();
}

/** user_ids for an audience: all | free_users | pro_users | specific_user */
export async function audienceIds(targetType, targetUserId) {
  if (targetType === "specific_user") return targetUserId ? [targetUserId] : [];
  let rows = null;
  for (const sel of ["user_id, plan, plan_expires_at, is_admin, is_super_admin", "user_id, plan, plan_expires_at", "user_id, plan"]) {
    const { data, error } = await supabaseAdmin.from("mp_profiles").select(sel).limit(100000);
    if (!error) { rows = data || []; break; }
  }
  rows = rows || [];
  if (targetType === "free_users") rows = rows.filter((p) => !isPro(p));
  else if (targetType === "pro_users") rows = rows.filter(isPro);
  return rows.map((p) => p.user_id).filter(Boolean);
}

/**
 * Create a notification for an audience. Never fails just because the table
 * is missing an optional column.
 * @returns {{ mode: "broadcast"|"per_user", count: number, notification: object|null, dropped: string[] }}
 */
export async function sendNotification({ title, message, type = "info", targetType = "all", targetUserId = null, expiresAt = null, createdBy = null }) {
  const recipients = await audienceIds(targetType, targetUserId);

  // 1) One broadcast row (NEW schema).
  const payload = {
    title, message, type,
    target_type: targetType,
    target_user_id: targetType === "specific_user" ? targetUserId : null,
    published: true,
    expires_at: expiresAt || null,
    created_by: createdBy,
    is_global: targetType !== "specific_user"
  };
  const dropped = [];
  let needsPerUser = false;

  for (let i = 0; i < 10; i++) {
    const { data, error } = await supabaseAdmin.from("mp_notifications").insert(payload).select().single();
    if (!error) {
      // Without target_type the row can't be targeted — it's not a real broadcast.
      if (!("target_type" in payload)) {
        await supabaseAdmin.from("mp_notifications").delete().eq("id", data.id);
        needsPerUser = true;
        break;
      }
      return { mode: "broadcast", count: recipients.length, notification: data, dropped };
    }
    const m = (error.message || "").match(MISSING_COL);
    if (m && m[1] in payload) { delete payload[m[1]]; dropped.push(m[1]); continue; }
    if (NEEDS_USER.test(error.message || "") || error.code === "23502") { needsPerUser = true; break; }
    throw error;
  }
  if (!needsPerUser) throw new Error("Couldn't save the notification.");

  // 2) OLD schema: one row per recipient.
  if (!recipients.length) return { mode: "per_user", count: 0, notification: null, dropped };
  const base = { title, message, type };
  // Carry over any optional columns the table does have.
  for (const k of ["published", "expires_at", "created_by"]) if (k in payload) base[k] = payload[k];
  if ("target_type" in payload) base.target_type = "specific_user";

  let first = null;
  for (let i = 0; i < recipients.length; i += 500) {
    const rows = recipients.slice(i, i + 500).map((uid) => ({ ...base, user_id: uid, ...("target_type" in base ? { target_user_id: uid } : {}) }));
    const { data, error } = await supabaseAdmin.from("mp_notifications").insert(rows).select("id").limit(1);
    if (error) throw error;
    if (!first && data?.[0]) first = data[0];
  }
  return { mode: "per_user", count: recipients.length, notification: first, dropped };
}

/** Notifications visible to one user, newest first, with read_at. Works on both schemas. */
export async function notificationsFor(user, plan) {
  const { data: rows, error } = await supabaseAdmin.from("mp_notifications")
    .select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw error;

  const pro = isPro(plan);
  const now = new Date();
  const visible = (rows || []).filter((n) => {
    if (n.published === false) return false;
    if (n.expires_at && new Date(n.expires_at) < now) return false;
    if (!n.target_type) return n.user_id === user.id; // OLD per-user row
    if (n.target_type === "all") return true;
    if (n.target_type === "free_users") return !pro;
    if (n.target_type === "pro_users") return pro;
    if (n.target_type === "specific_user") return n.target_user_id === user.id || n.user_id === user.id;
    return false;
  });

  const readMap = {};
  const { data: reads, error: rErr } = await supabaseAdmin.from("mp_user_notifications")
    .select("notification_id, read_at").eq("user_id", user.id);
  if (!rErr) for (const r of reads || []) readMap[r.notification_id] = r.read_at;

  return visible.map((n) => ({
    id: n.id, title: n.title, message: n.message, type: n.type || "info",
    target_type: n.target_type || "specific_user", created_at: n.created_at, expires_at: n.expires_at || null,
    read_at: readMap[n.id] || (n.read ? n.created_at : null)
  }));
}

/** Mark one notification read for a user. Works on both schemas. */
export async function markRead(userId, notificationId) {
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("mp_user_notifications")
    .upsert({ notification_id: notificationId, user_id: userId, read_at: now }, { onConflict: "notification_id,user_id" });
  if (!error) return;
  // OLD schema: the read flag lives on the user's own row.
  const { error: e2 } = await supabaseAdmin.from("mp_notifications")
    .update({ read: true }).eq("id", notificationId).eq("user_id", userId);
  if (e2) throw e2;
}
