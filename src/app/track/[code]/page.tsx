import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheckBigIcon, PrinterIcon, StarIcon } from "lucide-react";
import { checkTrackingKey, trackingUrl } from "@/lib/guest";
import { getTicketByCode, getTicketTimeline } from "@/lib/queries";
import { fmtDateTime } from "@/lib/format";
import { allowedTransitions, canComment, canRate, type Actor } from "@/lib/workflow";
import { PublicShell } from "@/components/landing/public-shell";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { ActivityList, LinkedText, RequestFiles } from "@/components/ticket-timeline";
import { LegacyFields } from "@/components/legacy-fields";
import { CommentForm, RatingForm, StatusActions } from "@/components/ticket-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusSteps } from "../status-steps";
import { CopyLink } from "./copy-link";
import { LiveUpdates } from "@/components/live-updates";

export const metadata: Metadata = { title: "Your request", robots: { index: false } };

export default async function TrackTicketPage({ params, searchParams }: PageProps<"/track/[code]">) {
  const { code } = await params;
  const sp = await searchParams;
  const key = (Array.isArray(sp.key) ? sp.key[0] : sp.key) ?? "";
  const isNew = sp.new === "1";
  const row = await getTicketByCode(code);
  // Without a valid key, send people to the status-only search.
  if (!row || !checkTrackingKey(row.ticket, key)) {
    if (!row) notFound();
    return (
      <PublicShell>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-foreground">This tracking link is not valid</h1>
          <p className="mt-2 text-muted-foreground">You can still check the status with your ticket number.</p>
          <Button asChild className="mt-6">
            <Link href={`/track?no=${encodeURIComponent(code)}`}>Check status</Link>
          </Button>
        </div>
      </PublicShell>
    );
  }

  const t = row.ticket;
  const actor: Actor = { id: "", role: "requester", guestTicketId: t.id };
  const { events, files } = await getTicketTimeline(t.id, false);
  const moves = allowedTransitions(actor, t);
  const link = trackingUrl(t.code!, key);

  return (
    <PublicShell>
      <LiveUpdates query={`?code=${encodeURIComponent(t.code!)}&key=${encodeURIComponent(key)}`} />
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
        {isNew && (
          <Card className="border-emerald-200 bg-emerald-50/60">
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <CircleCheckBigIcon className="size-10 shrink-0 text-emerald-600" aria-hidden />
              <div className="flex-1">
                <p className="text-lg font-bold text-emerald-900">Your request was submitted!</p>
                <p className="text-sm text-emerald-900/80">
                  Your ticket number is <strong className="text-base">{t.code}</strong>. Save it, or keep this page&apos;s
                  link. It is the only way to come back to this page (we don&apos;t send emails yet).
                </p>
              </div>
              <CopyLink path={link} />
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Ticket No. {t.code}</span>
              <StatusBadge status={t.status} />
              <PriorityBadge priority={t.priority} />
              <Badge variant="secondary">{row.category}</Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{t.subject}</h1>
          </div>
          <Button variant="outline" asChild>
            <Link href={`/print/${t.code}?key=${encodeURIComponent(key)}`} target="_blank">
              <PrinterIcon aria-hidden /> Print request form
            </Link>
          </Button>
        </div>

        <Card>
          <CardContent>
            <StatusSteps status={t.status} assigned={!!t.assignedToId} />
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="flex min-w-0 flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Your request</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words"><LinkedText text={t.description} /></p>
                <LegacyFields ticket={t} />
                {files.some((f) => f.eventId == null) && <Separator />}
                <RequestFiles files={files} trackKey={key} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Updates</CardTitle>
              </CardHeader>
              <CardContent>
                <ActivityList events={events} files={files} trackKey={key} />
                {canComment(actor, t) && (
                  <>
                    <Separator className="my-6" />
                    <CommentForm code={t.code!} staff={false} trackKey={key} />
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <aside className="flex flex-col gap-6">
            {moves.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t.status === "resolved" ? "Is it fixed?" : "Changed your mind?"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <StatusActions code={t.code!} moves={moves} current={t.status} isRequester trackKey={key} />
                </CardContent>
              </Card>
            )}
            {canRate(actor, t) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">How did we do?</CardTitle>
                </CardHeader>
                <CardContent>
                  <RatingForm code={t.code!} trackKey={key} />
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Name</dt>
                  <dd>{row.requesterName}</dd>
                  <dt className="text-muted-foreground">Office</dt>
                  <dd>{row.department ?? "—"}</dd>
                  <dt className="text-muted-foreground">Location</dt>
                  <dd>{t.location || "—"}</dd>
                  <dt className="text-muted-foreground">Technician</dt>
                  <dd>{row.assigneeName ?? "Not yet assigned"}</dd>
                  <dt className="text-muted-foreground">Filed</dt>
                  <dd>{fmtDateTime(t.createdAt)}</dd>
                  {t.rating !== null && (
                    <>
                      <dt className="text-muted-foreground">Your rating</dt>
                      <dd className="flex gap-0.5">
                        {Array.from({ length: 5 }, (_, i) => (
                          <StarIcon
                            key={i}
                            className={`size-4 ${i < t.rating! ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`}
                          />
                        ))}
                      </dd>
                    </>
                  )}
                </dl>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
