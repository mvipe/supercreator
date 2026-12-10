import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Remove a creator's Instagram connection (token + profile) for a Meta
 * deauthorize / data-deletion callback. Matches the ids Meta may send.
 */
export async function forgetInstagramUser(igId) {
  const id = String(igId || "");
  if (!id) return 0;
  let removed = 0;
  for (const col of ["ig_app_scoped_id", "ig_user_id"]) {
    const { data, error } = await supabaseAdmin.from("mp_ig_accounts").delete().eq(col, id).select("id");
    if (!error) removed += data?.length || 0;
  }
  return removed;
}
