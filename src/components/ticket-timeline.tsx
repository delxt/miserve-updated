import { ExternalLinkIcon, FileTextIcon, PaperclipIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { fmtBytes, fmtDateTime, initials } from "@/lib/format";
import { STATUS_LABELS, type Status } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { splitLinks } from "@/lib/linkify";

export type TimelineFile = {
  id: string;
  fileName: string;
  size: number;
  mimeType: string;
  uploaderName: string;
  eventId: number | null;
};

const fileUrl = (id: string, trackKey?: string) => `/api/attachments/${id}${trackKey ? `?key=${encodeURIComponent(trackKey)}` : ""}`;

/** Text with its web addresses as links that open in a new tab. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {splitLinks(text).map((p, i) =>
        p.href ? (
          <a
            key={i}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-medium text-primary underline underline-offset-2 hover:text-brand-midnight"
          >
            {p.text}
          </a>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** A file in the chat: pictures show a preview; any file opens in a new tab. */
function FilePreview({ f, trackKey }: { f: TimelineFile; trackKey?: string }) {
  const url = fileUrl(f.id, trackKey);
  const image = f.mimeType.startsWith("image/");
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${f.fileName}`}
      className="group flex w-64 max-w-full flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={f.fileName} loading="lazy" className="max-h-48 w-full bg-muted object-cover" />
      ) : f.mimeType === "application/pdf" ? (
        <div className="flex h-28 items-center justify-center bg-red-50 text-red-700">
          <FileTextIcon className="size-10" aria-hidden />
        </div>
      ) : null}
      <span className="flex items-center gap-2 px-3 py-2">
        {!image && f.mimeType !== "application/pdf" && <PaperclipIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">{f.fileName}</span>
          <span className="block text-xs text-muted-foreground">{fmtBytes(f.size)}</span>
        </span>
        <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </span>
    </a>
  );
}

/** Files sent with the request itself (not with a later message). */
export function RequestFiles({ files, trackKey }: { files: TimelineFile[]; trackKey?: string }) {
  const own = files.filter((f) => f.eventId == null);
  if (!own.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Attachments</p>
      <div className="flex flex-wrap gap-3">
        {own.map((f) => (
          <FilePreview key={f.id} f={f} trackKey={trackKey} />
        ))}
      </div>
    </div>
  );
}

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

/**
 * The request history as a conversation: the requester on the left, MIS staff on the
 * right (tinted), so it is always clear who said what.
 */
export function ActivityList({
  events,
  files = [],
  trackKey,
}: {
  events: TimelineEvent[];
  files?: TimelineFile[];
  trackKey?: string;
}) {
  const filesOf = new Map<number, TimelineFile[]>();
  for (const f of files) if (f.eventId != null) filesOf.set(f.eventId, [...(filesOf.get(f.eventId) ?? []), f]);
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
                !(filesOf.has(e.id) && /^Attached d+ file(s).$/.test(e.body)) &&
                (e.type === "comment" ? (
                  <div
                    className={cn(
                      "mt-2 max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-left text-sm",
                      e.internal
                        ? "border-amber-200 bg-amber-50"
                        : staff
                          ? "rounded-tr-sm border-primary/15 bg-brand-purple-soft"
                          : "rounded-tl-sm bg-muted/50",
                    )}
                  >
                    <LinkedText text={e.body} />
                  </div>
                ) : (
                  <p className="mt-1 max-w-[85%] whitespace-pre-wrap text-sm text-muted-foreground">
                    <LinkedText text={e.body} />
                  </p>
                ))}
              {filesOf.has(e.id) && (
                <div className={cn("mt-2 flex max-w-[85%] flex-wrap gap-2", staff && "justify-end")}>
                  {filesOf.get(e.id)!.map((f) => (
                    <FilePreview key={f.id} f={f} trackKey={trackKey} />
                  ))}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
