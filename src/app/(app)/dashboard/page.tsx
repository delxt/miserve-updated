import type { Metadata } from "next";
import Link from "next/link";
import {
  ArchiveIcon,
  CircleCheckIcon,
  HourglassIcon,
  InboxIcon,
  PauseCircleIcon,
  PlusIcon,
  UserCheckIcon,
  WrenchIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { recentTickets, statusCounts, type TicketScope } from "@/lib/queries";
import { OPEN_STATUSES, STATUS_LABELS, isStaff, type Status } from "@/lib/workflow";
import { staffWorkload } from "@/lib/notifications";
import { TakeButton } from "@/components/take-button";
import { fmtDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Dashboard" };

const TILES: { status: Status; icon: React.ElementType; tint: string }[] = [
  { status: "pending", icon: HourglassIcon, tint: "bg-amber-50 text-amber-700" },
  { status: "assigned", icon: UserCheckIcon, tint: "bg-brand-purple-soft text-brand-purple" },
  { status: "in_progress", icon: WrenchIcon, tint: "bg-sky-50 text-sky-800" },
  { status: "on_hold", icon: PauseCircleIcon, tint: "bg-amber-50 text-amber-700" },
  { status: "resolved", icon: CircleCheckIcon, tint: "bg-emerald-50 text-emerald-700" },
  { status: "closed", icon: ArchiveIcon, tint: "bg-muted text-muted-foreground" },
];

const TILE =
  "rounded-lg bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_-14px_rgba(16,24,40,0.22)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function StatGrid({ counts, scope }: { counts: Record<Status, number>; scope: TicketScope }) {
  const open = OPEN_STATUSES.reduce((n, s) => n + counts[s], 0);
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Link
        href={`/requests?scope=${scope}&status=open`}
        className="col-span-2 rounded-lg bg-linear-to-br from-brand-purple via-brand-purple-500 to-brand-purple-400 p-5 text-white shadow-sm transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-white/80">Open requests</p>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <InboxIcon className="h-4 w-4" aria-hidden />
          </span>
        </div>
        <p className="mt-1 text-3xl font-bold">{open}</p>
        <p className="mt-1 text-xs text-white/75">Not yet resolved or closed</p>
      </Link>
      {TILES.map(({ status, icon: Icon, tint }) => (
        <Link key={status} href={`/requests?scope=${scope}&status=${status}`} className={TILE}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">{STATUS_LABELS[status]}</p>
            <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tint}`}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">{counts[status]}</p>
        </Link>
      ))}
    </div>
  );
}

function RecentList({
  title,
  description,
  rows,
  href,
  showRequester,
  empty,
  takeable,
}: {
  title: string;
  description: string;
  rows: Awaited<ReturnType<typeof recentTickets>>;
  href: string;
  showRequester?: boolean;
  empty: string;
  /** Show a "Take" button on each row (unassigned queue). */
  takeable?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link href={href}>View all</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-purple/10 text-brand-purple">
              <InboxIcon className="h-5 w-5" aria-hidden />
            </span>
            <p className="font-semibold">All clear</p>
            <p className="text-sm text-muted-foreground">{empty}</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {rows.map((t) => (
              <li key={t.code} className="flex items-center gap-2 pr-3">
                <Link
                  href={`/requests/${t.code}`}
                  className="group flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm hover:bg-muted/60"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground group-hover:text-primary">{t.subject}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.code}
                      {showRequester ? ` · ${t.requesterName}` : ""} · {fmtDateTime(t.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </Link>
                {takeable && <TakeButton code={t.code!} />}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const staff = isStaff(user.role);
  const first = user.fullName.split(" ")[0];

  if (!staff) {
    const [counts, recent] = await Promise.all([statusCounts(user, "mine"), recentTickets(user, "mine")]);
    return (
      <>
        <PageHeader title={`Hello, ${first}`} description="Here is the status of your MIS support requests.">
          <Button asChild>
            <Link href="/requests/new">
              <PlusIcon aria-hidden /> New request
            </Link>
          </Button>
        </PageHeader>
        <div className="flex flex-col gap-6">
          <StatGrid counts={counts} scope="mine" />
          <RecentList
            title="My recent requests"
            description="Most recently updated first."
            rows={recent}
            href="/requests?scope=mine"
            empty="You haven't sent a request yet."
          />
        </div>
      </>
    );
  }

  const [allCounts, mine, unassigned, assigned, team] = await Promise.all([
    statusCounts(user, "all"),
    statusCounts(user, "assigned"),
    recentTickets(user, "unassigned"),
    recentTickets(user, "assigned"),
    staffWorkload(),
  ]);
  const myOpen = OPEN_STATUSES.reduce((n, s) => n + mine[s], 0);

  return (
    <>
      <PageHeader
        title={`Hello, ${first}`}
        description={`You have ${myOpen} open request${myOpen === 1 ? "" : "s"} assigned to you.`}
      >
        <Button variant="outline" asChild>
          <Link href="/requests?scope=unassigned">Unassigned queue</Link>
        </Button>
        <Button asChild>
          <Link href="/requests/new">
            <PlusIcon aria-hidden /> New request
          </Link>
        </Button>
      </PageHeader>
      <div className="flex flex-col gap-6">
        <StatGrid counts={allCounts} scope="all" />
        <Card>
          <CardHeader>
            <CardTitle>Team workload</CardTitle>
            <CardDescription>Open requests per MIS staff member. Whoever is free can take the next one.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {team.map((m) => {
                const free = m.open === 0;
                return (
                  <li key={m.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                    <span
                      className={`size-2.5 shrink-0 rounded-full ${free ? "bg-success" : m.open < 5 ? "bg-brand-gold" : "bg-destructive"}`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {m.name}
                        {m.id === user.id ? " (you)" : ""}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.position ?? (m.role === "admin" ? "Administrator" : "MIS Technician")}
                      </p>
                    </div>
                    <span className="text-right text-xs">
                      <span className="block text-base font-bold">{m.open}</span>
                      <span className="text-muted-foreground">{free ? "free" : "open"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
        <div className="grid gap-6 xl:grid-cols-2">
          <RecentList
            title="Waiting for a technician"
            description="Open requests nobody has taken yet."
            rows={unassigned}
            href="/requests?scope=unassigned"
            showRequester
            takeable
            empty="Every open request has a technician."
          />
          <RecentList
            title="Assigned to me"
            description="Your requests, most recently updated first."
            rows={assigned}
            href="/requests?scope=assigned"
            showRequester
            empty="Take one from the unassigned queue to get started."
          />
        </div>
      </div>
    </>
  );
}
