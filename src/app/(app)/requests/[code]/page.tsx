import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, PrinterIcon, StarIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getTicketByCode, getTicketTimeline } from "@/lib/queries";
import { staffWorkload } from "@/lib/notifications";
import {
  allowedTransitions,
  canAssign,
  canComment,
  canRate,
  canView,
  isStaff,
} from "@/lib/workflow";
import { fmtDateTime } from "@/lib/format";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { ActivityList, LinkedText, RequestFiles } from "@/components/ticket-timeline";
import { LegacyFields } from "@/components/legacy-fields";
import { parseAction } from "@/lib/request-types";
import { MarkRead } from "@/components/mark-read";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CreatedToast } from "./created-toast";
import { ActionForm, AssignForm, CommentForm, NeededOnForm, PriorityForm, RatingForm, StatusActions } from "@/components/ticket-forms";
import { ReminderPills } from "@/components/reminder-pills";

export async function generateMetadata({ params }: PageProps<"/requests/[code]">): Promise<Metadata> {
  return { title: (await params).code };
}

export default async function TicketPage({ params, searchParams }: PageProps<"/requests/[code]">) {
  const user = await requireUser();
  const { code } = await params;
  const created = (await searchParams).created === "1";
  const row = await getTicketByCode(code);
  if (!row || !canView(user, row.ticket)) notFound();
  const t = row.ticket;
  const staff = isStaff(user.role);

  const [{ events, files }, staffList] = await Promise.all([
    getTicketTimeline(t.id, staff),
    staff ? staffWorkload() : Promise.resolve([]),
  ]);
  const moves = allowedTransitions(user, t);
  const showAssign = staff && canAssign(user, t, user.id);

  return (
    <div className="flex flex-col gap-6">
      {created && <CreatedToast code={t.code!} />}
      {staff && <MarkRead code={t.code!} />}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" className="w-fit" asChild>
            <Link href="/requests">
              <ArrowLeftIcon aria-hidden /> Back to requests
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/print/${t.code}`} target="_blank">
              <PrinterIcon aria-hidden /> Print request form
            </Link>
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">{t.code}</span>
          <StatusBadge status={t.status} />
          <PriorityBadge priority={t.priority} />
          <Badge variant="secondary">{row.category}</Badge>
        </div>
        {staff && (
          <ReminderPills
            status={t.status}
            createdAt={t.createdAt}
            assignedToId={t.assignedToId}
            responded
            messageWaitingSince={t.messageWaitingSince}
            neededOn={t.neededOn}
          />
        )}
        <h1 className="text-2xl font-semibold tracking-tight">{t.subject}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Problem description</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed"><LinkedText text={t.description} /></p>
              <LegacyFields ticket={t} />
              {files.some((f) => f.eventId == null) && <Separator />}
              <RequestFiles files={files} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityList events={events} files={files} />
              {canComment(user, t) && (
                <>
                  <Separator className="my-6" />
                  <CommentForm code={t.code!} staff={staff} />
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          {(moves.length > 0 || showAssign || staff) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Actions</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {moves.length > 0 && (
                  <StatusActions code={t.code!} moves={moves} current={t.status} isRequester={t.requesterId === user.id && !staff} />
                )}
                {showAssign && (
                  <AssignForm
                    code={t.code!}
                    current={t.assignedToId}
                    me={user.id}
                    isAdmin={user.role === "admin"}
                    staff={staffList.map((s) => ({ id: s.id, fullName: s.name, role: s.role, open: s.open }))}
                  />
                )}
                {staff && <PriorityForm code={t.code!} current={t.priority} />}
                {staff && <NeededOnForm code={t.code!} current={t.neededOn} />}
                {staff && (
                  <ActionForm
                    code={t.code!}
                    actionTaken={parseAction(t.actionTaken)}
                    furtherActions={t.furtherActions}
                    remarks={t.remarks}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {canRate(user, t) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">How did we do?</CardTitle>
              </CardHeader>
              <CardContent>
                <RatingForm code={t.code!} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Requester</dt>
                <dd>
                  {row.requesterName}
                  {row.requesterType && (
                    <span className="block text-xs capitalize text-muted-foreground">
                      {row.requesterType}
                      {row.requesterIdNumber ? ` · ${row.requesterIdNumber}` : ""}
                    </span>
                  )}
                </dd>
                {staff && (
                  <>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="truncate">{row.requesterEmail}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Contact</dt>
                <dd>{t.contactNumber || row.requesterPhone || "—"}</dd>
                <dt className="text-muted-foreground">Office</dt>
                <dd>{row.department ?? "—"}</dd>
                <dt className="text-muted-foreground">Location</dt>
                <dd>{t.location || "—"}</dd>
                <dt className="text-muted-foreground">Technician</dt>
                <dd>{row.assigneeName ?? "Not yet assigned"}</dd>
                <dt className="text-muted-foreground">Filed</dt>
                <dd>{fmtDateTime(t.createdAt)}</dd>
                <dt className="text-muted-foreground">Updated</dt>
                <dd>{fmtDateTime(t.updatedAt)}</dd>
                {t.resolvedAt && (
                  <>
                    <dt className="text-muted-foreground">Resolved</dt>
                    <dd>{fmtDateTime(t.resolvedAt)}</dd>
                  </>
                )}
                {t.closedAt && (
                  <>
                    <dt className="text-muted-foreground">{t.status === "cancelled" ? "Cancelled" : "Closed"}</dt>
                    <dd>{fmtDateTime(t.closedAt)}</dd>
                  </>
                )}
                {t.rating !== null && (
                  <>
                    <dt className="text-muted-foreground">Rating</dt>
                    <dd className="flex items-center gap-0.5">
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
  );
}
