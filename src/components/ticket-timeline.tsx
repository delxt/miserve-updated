import { PaperclipIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { fmtBytes, fmtDateTime, initials } from "@/lib/format";
import { STATUS_LABELS, type Status } from "@/lib/workflow";
import { cn } from "@/lib/utils";

const TYPE_TEXT = {
  created: "submitted the request",
  comment: "replied",
  status_change: "changed the status",
  assignment: "updated the assignment",
  rating: "rated the service",
  action: "updated the action taken",
} as const;

export type TimelineEvent = {
  id: number;
  type: keyof typeof TYPE_TEXT;
  body: string | null;
  fromStatus: Status | null;
  toStatus: Status | null;
  internal: boolean;
  createdAt: Date;
  actorName: string;
  actorRole: "requester" | "technician" | "admin" | null;
};

export function AttachmentList({
  files,
  trackKey,
}: {
  files: { id: string; fileName: string; size: number; uploaderName: string }[];
  trackKey?: string;
}) {
  if (!files.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Attachments</p>
      <ul className="flex flex-col gap-1">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-2 text-sm">
            <PaperclipIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <a
              href={`/api/attachments/${f.id}${trackKey ? `?key=${encodeURIComponent(trackKey)}` : ""}`}
              className="truncate text-primary hover:underline"
            >
              {f.fileName}
            </a>
            <span className="shrink-0 text-xs text-muted-foreground">
              {fmtBytes(f.size)} · {f.uploaderName}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The request history as a conversation: the requester on the left, MIS staff on the
 * right (tinted), so it is always clear who said what.
 */
export function ActivityList({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="flex flex-col gap-5">
      {events.map((e) => {
        const staff = e.actorRole === "technician" || e.actorRole === "admin";
        const what = e.type === "status_change" && e.fromStatus === e.toStatus ? "updated the request" : TYPE_TEXT[e.type];
        return (
          <li key={e.id} className={cn("flex gap-3", staff && "flex-row-reverse")}>
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className={staff ? "bg-primary text-xs font-semibold text-primary-foreground" : "bg-muted text-xs font-semibold"}>
                {initials(e.actorName)}
              </AvatarFallback>
            </Avatar>
            <div className={cn("flex min-w-0 flex-1 flex-col", staff ? "items-end text-right" : "items-start")}>
              <p className="text-sm">
                <span className="font-bold text-foreground">{e.actorName}</span>{" "}
                <span className={cn("text-xs font-semibold", staff ? "text-primary" : "text-muted-foreground")}>
                  {staff ? "MIS" : "Requester"}
                </span>{" "}
                <span className="text-muted-foreground">· {what}</span>
                {e.internal && (
                  <Badge variant="warning" className="ml-2">
                    Internal note
                  </Badge>
                )}
              </p>
              <p className="text-xs text-muted-foreground">{fmtDateTime(e.createdAt)}</p>
              {e.type === "status_change" && e.fromStatus && e.toStatus && e.fromStatus !== e.toStatus && (
                <p className="mt-1 text-sm">
                  {STATUS_LABELS[e.fromStatus]} → <span className="font-medium">{STATUS_LABELS[e.toStatus]}</span>
                </p>
              )}
              {e.body &&
                (e.type === "comment" ? (
                  <div
                    className={cn(
                      "mt-2 max-w-[85%] whitespace-pre-wrap rounded-2xl border px-4 py-3 text-left text-sm",
                      e.internal
                        ? "border-amber-200 bg-amber-50"
                        : staff
                          ? "rounded-tr-sm border-primary/15 bg-brand-purple-soft"
                          : "rounded-tl-sm bg-muted/50",
                    )}
                  >
                    {e.body}
                  </div>
                ) : (
                  <p className="mt-1 max-w-[85%] whitespace-pre-wrap text-sm text-muted-foreground">{e.body}</p>
                ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
