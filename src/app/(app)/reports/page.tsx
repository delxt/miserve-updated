import type { Metadata } from "next";
import Link from "next/link";
import { DownloadIcon, PrinterIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { reportSummary } from "@/lib/queries";
import {
  REPORT_PAGE_SIZE,
  getSignatories,
  parseReportFilters,
  performanceTargets,
  reportCounts,
  reportQuery,
  reportRows,
  technicianOptions,
} from "@/lib/accomplishment";
import { manilaToday } from "@/lib/mis-tools";
import { describeTypes } from "@/lib/request-types";
import { STATUSES, STATUS_LABELS, type Status } from "@/lib/workflow";
import { fmtDate, fmtDateTime, fmtHours } from "@/lib/format";
import { TARGETS } from "@/lib/targets";
import { CHARTER_CLASSES, CHARTER_DAYS, CHARTER_LABELS, type CharterClass } from "@/lib/urgency";
import { DeleteOutage, OutageDialog } from "@/components/outage-controls";
import { DeleteRecurringReport, RecurringReportDialog } from "@/components/recurring-report-controls";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { NativeSelect } from "@/components/form-dialog";
import { SignatoriesDialog } from "@/components/report-controls";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Reports" };

function BarList({ rows, empty = "No requests in this period." }: { rows: { key: string; n: number }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (rows.length === 0) return <p className="py-4 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-2 text-sm">
            <span className="truncate">{r.key}</span>
            <span className="font-medium">{r.n}</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${(r.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One target: what it says, the actual %, and whether it is met. */
function TargetLine({
  text,
  goal,
  goalLabel,
  pct,
  detail,
  action,
  children,
}: {
  text: string;
  goal: number;
  goalLabel?: string;
  pct: number | null;
  detail: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const met = pct !== null && pct >= goal;
  return (
    <li className="px-6 py-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{text}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {action}
          <div className="text-right">
            <p className={cn("text-2xl font-bold", pct === null ? "text-muted-foreground" : met ? "text-emerald-700" : "text-red-700")}>
              {pct === null ? "—" : `${pct}%`}
            </p>
            <p className="text-xs text-muted-foreground">target {goalLabel ?? `${goal}%`}</p>
          </div>
          <span
            className={cn(
              "w-24 rounded-full px-2.5 py-1 text-center text-xs font-semibold",
              pct === null ? "bg-muted text-muted-foreground" : met ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700",
            )}
          >
            {pct === null ? "No data yet" : met ? "Met" : "Below target"}
          </span>
        </div>
      </div>
      {pct !== null && (
        <div className="relative mt-3 h-2 rounded-full bg-muted">
          <div className={cn("h-2 rounded-full", met ? "bg-emerald-500" : "bg-red-500")} style={{ width: `${Math.min(100, pct)}%` }} />
          <span aria-hidden className="absolute -top-1 h-4 w-0.5 bg-foreground/60" style={{ left: `${goal}%` }} title={`Target ${goal}%`} />
        </div>
      )}
      {children}
    </li>
  );
}

/** "150 simple (3 days), 86 complex (7 days)" — how many requests had each charter time. */
const charterMix = (by: Record<CharterClass, number>) =>
  CHARTER_CLASSES.filter((c) => by[c])
    .map((c) => `${by[c]} ${CHARTER_LABELS[c].toLowerCase()} (${CHARTER_DAYS[c]} days)`)
    .join(", ") || "none";

const fmtMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** Quick period links: this month, last month, this year, last year. */
function presets() {
  const today = manilaToday();
  const [y, m] = today.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const pm = m === 1 ? 12 : m - 1;
  const py = m === 1 ? y - 1 : y;
  return [
    { label: "This month", from: `${y}-${pad(m)}-01`, to: today },
    { label: "Last month", from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}` },
    { label: "This year", from: `${y}-01-01`, to: today },
    { label: "Last year", from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}

const STATUS_FILTER_LABEL: Record<string, string> = {
  done: "Completed (resolved & closed)",
  all: "All statuses",
};

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requireUser(["technician", "admin"]);
  const f = parseReportFilters(await searchParams);
  const range = f.range;
  const [data, rows, counts, techs, sig, perf] = await Promise.all([
    reportSummary(range),
    reportRows(f),
    reportCounts(f),
    technicianOptions(),
    getSignatories(),
    performanceTargets(f),
  ]);
  const qs = reportQuery(f);
  const t = data.totals;
  const statusMap = Object.fromEntries(data.byStatus.map((r) => [r.key, r.n])) as Partial<Record<Status, number>>;
  const resolvedPct = t && t.total ? Math.round((Number(t.resolved) / t.total) * 100) : 0;
  const statusText = STATUS_FILTER_LABEL[f.status] ?? STATUS_LABELS[f.status as Status];

  return (
    <>
      <PageHeader title="Reports" description="The MIS accomplishment report and a summary of requests filed in the period.">
        <SignatoriesDialog sig={sig} />
        <Button variant="outline" asChild>
          <a href={`/api/reports/export?${qs}`}>
            <DownloadIcon aria-hidden /> Export CSV
          </a>
        </Button>
        <Button variant="gold" asChild>
          <Link href={`/print/report?${qs}`} target="_blank">
            <PrinterIcon aria-hidden /> Print report
          </Link>
        </Button>
      </PageHeader>

      <Card className="mb-6 py-4">
        <CardContent className="px-4">
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_auto_1fr_1fr_auto] lg:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="from">Filed from</Label>
              <Input id="from" name="from" type="date" defaultValue={range.fromStr} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="to">To</Label>
              <Input id="to" name="to" type="date" defaultValue={range.toStr} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="status">Status</Label>
              <NativeSelect id="status" name="status" defaultValue={f.status}>
                <option value="done">{STATUS_FILTER_LABEL.done}</option>
                <option value="all">{STATUS_FILTER_LABEL.all}</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tech">Technician</Label>
              <NativeSelect id="tech" name="tech" defaultValue={f.techId}>
                <option value="">All MIS staff</option>
                {techs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" variant="secondary">
              Show report
            </Button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Quick:</span>
            {presets().map((p) => {
              const active = p.from === range.fromStr && p.to === range.toStr;
              const q = new URLSearchParams({ from: p.from, to: p.to, status: f.status });
              if (f.techId) q.set("tech", f.techId);
              return (
                <Link
                  key={p.label}
                  href={`/reports?${q}`}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "rounded-full border px-3 py-1 font-medium transition-colors",
                    active
                      ? "border-brand-purple bg-brand-purple-soft text-brand-purple"
                      : "border-border text-muted-foreground hover:border-brand-purple-300 hover:text-foreground",
                  )}
                >
                  {p.label}
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Requests filed", value: String(t?.total ?? 0) },
          { label: "Resolved or closed", value: `${t?.resolved ?? 0} (${resolvedPct}%)` },
          { label: "Average time to resolve", value: fmtHours(t?.avgHours) },
          {
            label: "Average rating",
            value: t?.avgRating ? `${Number(t.avgRating).toFixed(1)} / 5 (${t.rated})` : "—",
          },
        ].map((s) => (
          <Card key={s.label} className="gap-1">
            <CardContent>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-semibold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-6 gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-5">
          <CardTitle className="text-base">Performance targets</CardTitle>
          <CardDescription>
            Output 1: ICT Technical Support and Infrastructure Management · requests filed {fmtDate(range.from)} to{" "}
            {fmtDate(new Date(range.to.getTime() - 1))}
            {f.techId ? " · selected technician" : ""}
          </CardDescription>
        </CardHeader>
        <ul className="divide-y divide-border">
          <TargetLine
            text={TARGETS.response.text}
            goal={TARGETS.response.goal}
            pct={perf.response.pct}
            detail={`${perf.response.met} of ${perf.response.met + perf.response.missed} answered within 24 hours (Mon–Fri)${perf.response.pending ? ` · ${perf.response.pending} not yet due` : ""}`}
          />
          <TargetLine
            text={TARGETS.resolution.text}
            goal={TARGETS.resolution.goal}
            pct={perf.resolution.pct}
            detail={`${perf.resolution.met} of ${perf.resolution.met + perf.resolution.missed} resolved within their Citizen's Charter time (working days, Mon–Fri): ${charterMix(perf.resolution.byClass)}${perf.resolution.pending ? ` · ${perf.resolution.pending} not yet due` : ""}`}
          />
          <TargetLine
            text={TARGETS.network.text}
            goal={TARGETS.network.goal}
            pct={perf.network.pct}
            detail={
              perf.outages.length
                ? `${perf.outages.length} outage${perf.outages.length === 1 ? "" : "s"} logged · down ${fmtMinutes(perf.network.downMinutes)} in this period`
                : "No outages logged in this period"
            }
            action={<OutageDialog />}
          >
            {perf.outages.length > 0 && (
              <ul className="mt-3 divide-y divide-border rounded-lg border border-border text-sm">
                {perf.outages.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{o.cause}</p>
                      <p className="text-xs text-muted-foreground">
                        {fmtDateTime(o.startedAt)} → {o.endedAt ? fmtDateTime(o.endedAt) : <span className="font-semibold text-red-700">still down</span>}
                      </p>
                    </div>
                    <OutageDialog outage={o} />
                    <DeleteOutage id={o.id} />
                  </li>
                ))}
              </ul>
            )}
          </TargetLine>
          <TargetLine
            text={TARGETS.maintenance.text}
            goal={TARGETS.maintenance.goal}
            goalLabel={TARGETS.maintenance.goalLabel}
            pct={perf.maintenance.pct}
            detail={`${perf.maintenance.met} of ${perf.maintenance.quarters.length} quarters with every scheduled visit done on the maintenance schedule`}
          >
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {perf.maintenance.quarters.map((q) => (
                <span
                  key={q.label}
                  className={cn(
                    "rounded-full px-2.5 py-1 font-medium",
                    q.state === "done" ? "bg-emerald-50 text-emerald-700" : q.state === "missed" ? "bg-red-50 text-red-700" : "bg-muted text-muted-foreground",
                  )}
                >
                  {q.label} · {q.state === "done" ? "done" : q.total === 0 ? (q.state === "missed" ? "no visits" : "nothing scheduled yet") : `${q.done} of ${q.total} visits${q.state === "pending" ? " · in progress" : ""}`}
                </span>
              ))}
            </div>
          </TargetLine>
          <TargetLine
            text={TARGETS.automation.text}
            goal={TARGETS.automation.goal}
            pct={perf.automation.pct}
            detail={
              perf.recurring.length
                ? `${perf.automation.met} of ${perf.recurring.length} identified recurring report${perf.recurring.length === 1 ? "" : "s"} automated by the end of the period`
                : "List the recurring reports the MIS office produces, then mark the ones a system now generates."
            }
            action={<RecurringReportDialog />}
          >
            {perf.recurring.length > 0 && (
              <ul className="mt-3 divide-y divide-border rounded-lg border border-border text-sm">
                {perf.recurring.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.automatedOn ? (
                          <span className="font-semibold text-emerald-700">
                            Automated {fmtDate(new Date(`${r.automatedOn}T00:00:00+08:00`))}
                            {r.system ? ` · ${r.system}` : ""}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-700">Not automated yet</span>
                        )}
                        {r.notes ? ` · ${r.notes}` : ""}
                      </p>
                    </div>
                    <RecurringReportDialog report={r} />
                    <DeleteRecurringReport id={r.id} />
                  </li>
                ))}
              </ul>
            )}
          </TargetLine>
        </ul>
      </Card>

      <Card className="mb-6 gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b py-5">
          <div>
            <CardTitle className="text-base">Accomplishment report</CardTitle>
            <CardDescription>
              {counts.shown} request{counts.shown === 1 ? "" : "s"} · {statusText.toLowerCase()} · filed{" "}
              {fmtDate(range.from)} to {fmtDate(new Date(range.to.getTime() - 1))}
            </CardDescription>
          </div>
          <dl className="flex flex-wrap gap-2 text-xs">
            {(
              [
                ["Open", counts.open],
                ["Not completed", counts.notCompleted],
                ["Completed", counts.completed],
                ["Closed", counts.closed],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="pl-6">Ticket no.</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="hidden lg:table-cell">Type of request</TableHead>
              <TableHead className="hidden md:table-cell">Filed</TableHead>
              <TableHead className="hidden md:table-cell">Completed</TableHead>
              <TableHead className="hidden xl:table-cell">Requester / office</TableHead>
              <TableHead className="hidden lg:table-cell">Technician</TableHead>
              <TableHead className="pr-6">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                  No requests match. Try another period, for example &ldquo;This year&rdquo;.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="pl-6 whitespace-nowrap">
                  <Link href={`/requests/${r.code}`} className="font-medium text-primary hover:underline">
                    {r.code}
                  </Link>
                </TableCell>
                <TableCell className="max-w-64">
                  <span className="line-clamp-2 whitespace-normal">{r.subject}</span>
                </TableCell>
                <TableCell className="hidden max-w-48 lg:table-cell">
                  <span className="line-clamp-2 text-sm whitespace-normal text-muted-foreground">
                    {describeTypes(r.requestTypes, r.requestTypeSpecify).join(", ") || "—"}
                  </span>
                </TableCell>
                <TableCell className="hidden text-sm whitespace-nowrap md:table-cell">{fmtDate(r.createdAt)}</TableCell>
                <TableCell className="hidden text-sm whitespace-nowrap md:table-cell">
                  {r.completedAt ? fmtDate(r.completedAt) : "—"}
                </TableCell>
                <TableCell className="hidden max-w-56 xl:table-cell">
                  <span className="block truncate">{r.requester ?? "—"}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.office ?? "—"}</span>
                </TableCell>
                <TableCell className="hidden lg:table-cell">{r.technician ?? "—"}</TableCell>
                <TableCell className="pr-6">
                  <StatusBadge status={r.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {counts.pages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t px-6 py-3 text-sm">
            <span className="text-muted-foreground">
              {(f.page - 1) * REPORT_PAGE_SIZE + 1}–{Math.min(f.page * REPORT_PAGE_SIZE, counts.shown)} of {counts.shown}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={f.page <= 1} asChild={f.page > 1}>
                {f.page > 1 ? <Link href={`/reports?${reportQuery(f, { page: f.page - 1 })}`}>Previous</Link> : <span>Previous</span>}
              </Button>
              <Button variant="outline" size="sm" disabled={f.page >= counts.pages} asChild={f.page < counts.pages}>
                {f.page < counts.pages ? (
                  <Link href={`/reports?${reportQuery(f, { page: f.page + 1 })}`}>Next</Link>
                ) : (
                  <span>Next</span>
                )}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By status</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList
              rows={STATUSES.filter((s) => statusMap[s]).map((s) => ({ key: STATUS_LABELS[s], n: statusMap[s]! }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By request type</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList rows={data.byCategory} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By office</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList rows={data.byDepartment} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By month</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList rows={data.byMonth} />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Technician performance</CardTitle>
          <CardDescription>Requests assigned in this period.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Technician</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Resolved</TableHead>
                <TableHead>Avg. time to resolve</TableHead>
                <TableHead className="pr-6">Avg. rating</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byTech.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                    No assigned requests in this period.
                  </TableCell>
                </TableRow>
              )}
              {data.byTech.map((r) => (
                <TableRow key={r.key}>
                  <TableCell className="pl-6 font-medium">{r.key}</TableCell>
                  <TableCell>{r.n}</TableCell>
                  <TableCell>{r.resolved}</TableCell>
                  <TableCell>{fmtHours(r.avgHours)}</TableCell>
                  <TableCell className="pr-6">{r.avgRating ? Number(r.avgRating).toFixed(1) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
