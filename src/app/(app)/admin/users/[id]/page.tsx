import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, desc, eq, gte, inArray, max, or, sql } from "drizzle-orm";
import {
  ArrowLeftIcon,
  Building2Icon,
  CalendarIcon,
  CheckCircle2Icon,
  ClockIcon,
  InboxIcon,
  LogInIcon,
  MailIcon,
  PhoneIcon,
  StarIcon,
  TimerIcon,
  WrenchIcon,
} from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { activeDepartments } from "@/lib/queries";
import { fmtDate, fmtDateTime, fmtHours, initials } from "@/lib/format";
import { manilaToday } from "@/lib/mis-tools";
import { OPEN_STATUSES, isStaff } from "@/lib/workflow";
import { StatTile, StatusPill } from "@/components/account-bits";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditUserDialog } from "../user-dialogs";

export const metadata: Metadata = { title: "Account" };

const ROLE_LABEL = { requester: "Requester", technician: "MIS Technician", admin: "Administrator" } as const;
const EVENT_TEXT: Record<string, string> = {
  created: "filed",
  comment: "replied on",
  status_change: "changed the status of",
  assignment: "updated the assignment of",
  rating: "rated",
  action: "updated the action taken on",
};

type Row = { code: string | null; subject: string; status: (typeof schema.ticketStatus.enumValues)[number]; priority: (typeof schema.ticketPriority.enumValues)[number]; when: Date; who?: string | null };

function TicketList({ rows, empty, whenLabel }: { rows: Row[]; empty: string; whenLabel: string }) {
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-8 text-center text-sm text-muted-foreground">
        <InboxIcon className="size-6 opacity-50" aria-hidden />
        {empty}
      </div>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
      {rows.map((t) => (
        <li key={t.code}>
          <Link href={`/requests/${t.code}`} className="group flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-sm hover:bg-muted/60">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium group-hover:text-primary">{t.subject}</p>
              <p className="truncate text-xs text-muted-foreground">
                {t.code}
                {t.who ? ` · ${t.who}` : ""} · {whenLabel} {fmtDate(t.when)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <PriorityBadge priority={t.priority} />
              <StatusBadge status={t.status} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function AccountPage({ params }: PageProps<"/admin/users/[id]">) {
  const me = await requireUser(["admin"]);
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { users, departments, tickets, ticketEvents, sessions } = schema;

  const [[u], depts, [lastSeen]] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        position: users.position,
        requesterType: users.requesterType,
        idNumber: users.idNumber,
        phone: users.phone,
        active: users.active,
        googleId: users.googleId,
        createdAt: users.createdAt,
        departmentId: users.departmentId,
        department: departments.name,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .where(eq(users.id, id))
      .limit(1),
    activeDepartments(),
    db.select({ at: max(sessions.createdAt) }).from(sessions).where(eq(sessions.userId, id)),
  ]);
  if (!u) notFound();
  const staff = isStaff(u.role);
  const monthStart = new Date(`${manilaToday().slice(0, 7)}-01T00:00:00+08:00`);
  const pick = { code: tickets.code, subject: tickets.subject, status: tickets.status, priority: tickets.priority };

  const [stats, openRows, doneRows, filedRows, activity] = await Promise.all([
    db
      .select({
        open: sql<number>`count(*) filter (where ${tickets.status} in ${OPEN_STATUSES})`.mapWith(Number),
        inProgress: sql<number>`count(*) filter (where ${tickets.status} = 'in_progress')`.mapWith(Number),
        doneMonth: sql<number>`count(*) filter (where ${tickets.status} in ('resolved','closed') and coalesce(${tickets.resolvedAt}, ${tickets.closedAt}) >= ${monthStart})`.mapWith(Number),
        doneAll: sql<number>`count(*) filter (where ${tickets.status} in ('resolved','closed'))`.mapWith(Number),
        avgHours: sql<number | null>`avg(extract(epoch from (${tickets.resolvedAt} - ${tickets.createdAt})) / 3600)`,
        avgRating: sql<number | null>`avg(${tickets.rating})`,
        rated: count(tickets.rating),
      })
      .from(tickets)
      .where(staff ? eq(tickets.assignedToId, id) : eq(tickets.requesterId, id)),
    staff
      ? db
          .select({ ...pick, when: tickets.updatedAt, who: tickets.requesterName })
          .from(tickets)
          .where(and(eq(tickets.assignedToId, id), inArray(tickets.status, OPEN_STATUSES)))
          .orderBy(desc(tickets.updatedAt))
          .limit(20)
      : Promise.resolve([]),
    staff
      ? db
          .select({ ...pick, when: sql<Date>`coalesce(${tickets.resolvedAt}, ${tickets.closedAt}, ${tickets.updatedAt})`.mapWith((v) => new Date(v)), who: tickets.requesterName })
          .from(tickets)
          .where(and(eq(tickets.assignedToId, id), inArray(tickets.status, ["resolved", "closed"])))
          .orderBy(desc(sql`coalesce(${tickets.resolvedAt}, ${tickets.closedAt}, ${tickets.updatedAt})`))
          .limit(10)
      : Promise.resolve([]),
    !staff
      ? db
          .select({ ...pick, when: tickets.createdAt })
          .from(tickets)
          .where(or(eq(tickets.requesterId, id), sql`lower(${tickets.requesterEmail}) = ${u.email.toLowerCase()}`))
          .orderBy(desc(tickets.createdAt))
          .limit(30)
      : Promise.resolve([]),
    db
      .select({ type: ticketEvents.type, at: ticketEvents.createdAt, code: tickets.code, subject: tickets.subject })
      .from(ticketEvents)
      .innerJoin(tickets, eq(ticketEvents.ticketId, tickets.id))
      .where(and(eq(ticketEvents.actorId, id), gte(ticketEvents.createdAt, sql`now() - interval '180 days'`)))
      .orderBy(desc(ticketEvents.createdAt))
      .limit(15),
  ]);
  const s = stats[0];

  const facts: [React.ElementType, string, string | null][] = [
    [MailIcon, "Email", u.email],
    [PhoneIcon, "Mobile", u.phone],
    [Building2Icon, "Office", u.department],
    [CalendarIcon, "Member since", fmtDate(u.createdAt)],
    [LogInIcon, "Last sign-in", lastSeen?.at ? fmtDateTime(lastSeen.at) : null],
  ];

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/users">
          <ArrowLeftIcon aria-hidden /> Back to users
        </Link>
      </Button>

      <Card className="overflow-hidden py-0">
        <div className="h-20 bg-linear-to-r from-brand-purple via-brand-purple-deep to-brand-midnight" aria-hidden />
        <CardContent className="flex flex-col gap-5 px-5 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Avatar className="size-20 ring-4 ring-card">
                <AvatarFallback className="bg-brand-purple-soft text-2xl font-bold text-brand-purple">{initials(u.fullName)}</AvatarFallback>
              </Avatar>
              <div className="sm:pb-1">
                <h1 className="text-2xl font-bold sm:text-3xl">
                  {u.fullName}
                  {u.id === me.id && <span className="ml-2 text-base font-medium text-muted-foreground">(you)</span>}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {u.position ?? (staff ? ROLE_LABEL[u.role] : (u.requesterType ?? "Requester"))}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:pb-1">
              <StatusPill tone={u.role === "admin" ? "brand" : u.role === "technician" ? "warning" : "muted"}>{ROLE_LABEL[u.role]}</StatusPill>
              <StatusPill tone={u.active ? "success" : "danger"}>{u.active ? "Active" : "Deactivated"}</StatusPill>
              {u.googleId && <StatusPill tone="success">Google linked</StatusPill>}
              <EditUserDialog user={u} departments={depts} isMe={u.id === me.id} />
            </div>
          </div>
          <dl className="grid gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-5">
            {facts.map(([Icon, k, v]) => (
              <div key={k} className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="truncate text-sm font-medium">{v || "—"}</dd>
                </div>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {staff ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <StatTile label="Open now" value={s.open} icon={InboxIcon} />
            <StatTile label="In progress" value={s.inProgress} icon={WrenchIcon} />
            <StatTile label="Done this month" value={s.doneMonth} icon={CheckCircle2Icon} />
            <StatTile label="Done all time" value={s.doneAll} icon={CheckCircle2Icon} />
            <div className="flex items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
              <div>
                <p className="text-sm text-muted-foreground">Avg. time to resolve</p>
                <p className="text-2xl font-bold">{fmtHours(s.avgHours)}</p>
              </div>
              <TimerIcon className="size-5 text-brand-purple" aria-hidden />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
              <div>
                <p className="text-sm text-muted-foreground">Avg. rating</p>
                <p className="text-2xl font-bold">{s.avgRating ? `${Number(s.avgRating).toFixed(1)} / 5` : "—"}</p>
              </div>
              <StarIcon className="size-5 text-brand-purple" aria-hidden />
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Working on now</CardTitle>
                <CardDescription>Open requests assigned to {u.fullName.split(" ")[0]}.</CardDescription>
              </CardHeader>
              <CardContent>
                <TicketList rows={openRows} whenLabel="updated" empty="Nothing open. Free to take a new request." />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recently completed</CardTitle>
                <CardDescription>The last 10 resolved or closed.</CardDescription>
              </CardHeader>
              <CardContent>
                <TicketList rows={doneRows} whenLabel="done" empty="No completed requests yet." />
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Requests</CardTitle>
            <CardDescription>Filed by this account or with this email. {s.open} open.</CardDescription>
          </CardHeader>
          <CardContent>
            <TicketList rows={filedRows} whenLabel="filed" empty="No requests yet." />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent activity</CardTitle>
          <CardDescription>The last 15 actions in the past six months.</CardDescription>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {activity.map((a, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <p className="min-w-0 flex-1">
                    {EVENT_TEXT[a.type] ?? "updated"}{" "}
                    <Link href={`/requests/${a.code}`} className="font-medium text-primary hover:underline">
                      {a.code}
                    </Link>{" "}
                    <span className="text-muted-foreground">· {a.subject}</span>
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtDateTime(a.at)}</span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
