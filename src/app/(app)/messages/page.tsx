import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquareIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { conversations } from "@/lib/messages";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  const user = await requireUser(["technician", "admin"]);
  const onlyUnread = (await searchParams).show === "unread";
  const rows = await conversations(user.id, onlyUnread);
  const unread = rows.reduce((s, r) => s + r.unread, 0);

  return (
    <>
      <PageHeader
        title="Messages"
        description={onlyUnread ? `${unread} unread repl${unread === 1 ? "y" : "ies"} from requesters.` : "Replies from requesters, newest first."}
      >
        <div className="flex rounded-lg bg-muted p-1">
          <Button variant={onlyUnread ? "ghost" : "secondary"} size="sm" className={cn(!onlyUnread && "bg-card shadow-sm")} asChild>
            <Link href="/messages">All</Link>
          </Button>
          <Button variant={onlyUnread ? "secondary" : "ghost"} size="sm" className={cn(onlyUnread && "bg-card shadow-sm")} asChild>
            <Link href="/messages?show=unread">Unread</Link>
          </Button>
        </div>
      </PageHeader>
      <Card className="overflow-hidden py-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center text-muted-foreground">
            <MessagesSquareIcon className="size-8 opacity-50" aria-hidden />
            <p>{onlyUnread ? "You're all caught up." : "No replies from requesters yet."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.ticketId}>
                <Link
                  href={`/requests/${r.code}`}
                  className={cn("flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60", r.unread > 0 && "bg-brand-purple-soft/40")}
                >
                  <span
                    className={cn("mt-2 size-2 shrink-0 rounded-full", r.unread > 0 ? "bg-brand-purple" : "bg-transparent")}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={cn("truncate", r.unread > 0 ? "font-bold" : "font-medium")}>{r.requesterName ?? "Requester"}</span>
                      <span className="text-xs text-muted-foreground">{r.code}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="truncate text-sm">{r.subject}</p>
                    <p className="truncate text-sm text-muted-foreground">{r.preview}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs text-muted-foreground">{fmtDateTime(r.lastAt)}</span>
                    {r.unread > 0 && (
                      <span className="rounded-full bg-brand-purple px-2 py-0.5 text-xs font-bold text-white">
                        {r.unread} new<span className="sr-only"> unread</span>
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
