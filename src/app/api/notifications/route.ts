import { getCurrentUser } from "@/lib/auth";
import { listNotifications, waitingRequests } from "@/lib/notifications";
import { isStaff } from "@/lib/workflow";

/** The bell reads this: latest notices and the unread count for the signed-in user. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ items: [], unread: 0 }, { status: 401 });
  const [data, waiting] = await Promise.all([listNotifications(user.id), isStaff(user.role) ? waitingRequests() : []]);
  return Response.json(
    {
      unread: data.unread,
      me: user.id,
      waiting: waiting.map((w) => ({ ...w, createdAt: w.createdAt.toISOString() })),
      items: data.items.map((x) => ({ ...x, createdAt: x.createdAt.toISOString(), readAt: x.readAt?.toISOString() ?? null })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
