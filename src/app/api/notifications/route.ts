import { getCurrentUser } from "@/lib/auth";
import { listNotifications } from "@/lib/notifications";
import { isStaff } from "@/lib/workflow";

/** The bell polls this: latest notices and the unread count for the signed-in staff member. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) return Response.json({ items: [], unread: 0 }, { status: 401 });
  const data = await listNotifications(user.id);
  return Response.json(
    {
      unread: data.unread,
      me: user.id,
      items: data.items.map((x) => ({ ...x, createdAt: x.createdAt.toISOString(), readAt: x.readAt?.toISOString() ?? null })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
