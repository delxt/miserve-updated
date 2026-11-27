import { PaperclipIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { fmtBytes, fmtDateTime, initials } from "@/lib/format";
import { STATUS_LABELS, type Status } from "@/lib/workflow";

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

export function ActivityList({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="flex flex-col gap-5">
      {events.map((e) => {
        const staff = e.actorRole === "technician" || e.actorRole === "admin";
        return (
          <li key={e.id} className="flex gap-3">
            <Avatar className="size-8">
              <AvatarFallback className={staff ? "bg-primary/10 text-xs text-primary" : "bg-muted text-xs"}>
                {initials(e.actorName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-medium">{e.actorName}</span>
                {staff && <span className="ml-1 text-xs text-primary">(MIS)</span>}{" "}
                <span className="text-muted-foreground">
                  {e.type === "status_change" && e.fromStatus === e.toStatus ? "updated the request" : TYPE_TEXT[e.type]}
                </span>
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
              {e.body && (
                <div
                  className={
                    e.type === "comment"
                      ? `mt-2 whitespace-pre-wrap rounded-lg border p-3 text-sm ${e.internal ? "border-amber-200 bg-amber-50" : "bg-muted/40"}`
                      : "mt-1 whitespace-pre-wrap text-sm text-muted-foreground"
                  }
                >
                  {e.body}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
