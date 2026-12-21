// Server-side "Purchase" to the CREATOR's Meta Pixel (Conversions API) for a
// paid order. Same event id as the browser pixel (Razorpay order id), so Meta
// counts each sale once. Only runs when the creator saved a CAPI token in
// Store → Tracking. Never throws, never slows checkout by more than ~5s.
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { cleanPixelId } from "@/lib/metaPixel";
import { sendCapiEvent } from "@/lib/metaCapi";

async function pixelFor(order) {
  try {
    if (order.product_type === "course") {
      const { data } = await supabaseAdmin.from("mp_courses").select("settings, title").eq("id", order.product_id).maybeSingle();
      if (cleanPixelId(data?.settings?.metaPixelId)) return { id: cleanPixelId(data.settings.metaPixelId), title: data?.title };
      return { id: "", title: data?.title };
    }
    if (order.product_type !== "booking") {
      const { data } = await supabaseAdmin.from("mp_products").select("data, title").eq("id", order.product_id).maybeSingle();
      if (cleanPixelId(data?.data?.metaPixelId)) return { id: cleanPixelId(data.data.metaPixelId), title: data?.title };
      return { id: "", title: data?.title };
    }
  } catch { /* fall through to the store pixel */ }
  return { id: "", title: "" };
}

export async function sendCreatorPurchase(req, order, buyer) {
  try {
    if (!order?.owner_id) return;
    const { data: meta } = await supabaseAdmin.from("mp_creator_meta").select("capi_token").eq("user_id", order.owner_id).maybeSingle();
    if (!meta?.capi_token) return;
    let { id, title } = await pixelFor(order);
    if (!id) {
      const { data: prof } = await supabaseAdmin.from("mp_profiles").select("fb_pixel").eq("user_id", order.owner_id).maybeSingle();
      id = cleanPixelId(prof?.fb_pixel);
    }
    if (!id) return;
    const user = buyer || { id: order.buyer_id, user_metadata: { phone: order.buyer_phone } };
    await sendCapiEvent(req, {
      name: "Purchase", eventId: order.razorpay_order_id, value: (Number(order.amount) || 0) / 100,
      user, contentName: title || order.product_type, contentIds: [String(order.product_id)],
      pixelId: id, accessToken: meta.capi_token
    });
  } catch { /* tracking must never break checkout */ }
}
