// Legacy endpoint — kept so old clients don't break. Same logic as
// /api/notifications (GET) and /api/admin/notifications (POST).
export { GET } from "@/app/api/notifications/route";
export { POST } from "@/app/api/admin/notifications/route";
export const dynamic = "force-dynamic";
