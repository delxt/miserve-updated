import type { Metadata } from "next";
import Link from "next/link";
import { asc, count, eq, notInArray } from "drizzle-orm";
import { CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon, MonitorCheckIcon, PercentIcon, PlusIcon, PrinterIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { manilaToday } from "@/lib/mis-tools";
import { PageHeader } from "@/components/page-header";
import { MaintenanceGrid, type Mark } from "@/components/maintenance-grid";
import { percentTone, yearSummary, type Visit } from "@/lib/maintenance-stats";
import { cn } from "@/lib/utils";
import { Field, FormDialog, NativeSelect } from "@/components/form-dialog";
import { addScheduleOffice, clearYear, savePrepared } from "@/app/actions/maintenance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Maintenance schedule" };

export default async function MaintenancePage({ searchParams }: PageProps<"/maintenance">) {
  const user = await requireUser(["technician", "admin"]);
  const thisYear = Number(manilaToday().slice(0, 4));
  const raw = Number((await searchParams).year);
  const year = Number.isInteger(raw) && raw >= 2000 && raw <= 2100 ? raw : thisYear;
  const { maintenanceOffices: mo, maintenanceGrid: grid, maintenancePrepared: prep, departments, equipment } = schema;

  const [officeRows, cells, [prepared], inventory] = await Promise.all([
    db
      .select({ id: departments.id, name: departments.name })
      .from(mo)
      .innerJoin(departments, eq(mo.departmentId, departments.id))
      .orderBy(asc(mo.sortOrder), asc(departments.name)),
    db
      .select({
        d: grid.departmentId,
        m: grid.month,
        status: grid.status,
        totalUnits: grid.totalUnits,
        maintainedUnits: grid.maintainedUnits,
        visitedOn: grid.visitedOn,
        notes: grid.notes,
      })
      .from(grid)
      .where(eq(grid.year, year)),
    db.select().from(prep).where(eq(prep.year, year)).limit(1),
    // Active ICT units per office from the equipment inventory (default unit count).
    db
      .select({ d: equipment.departmentId, n: count() })
      .from(equipment)
      .where(notInArray(equipment.status, ["retired"]))
      .groupBy(equipment.departmentId),
  ]);
  const invBy = new Map(inventory.map((r) => [r.d, r.n]));
  const offices = officeRows.map((o) => ({ ...o, inventory: invBy.get(o.id) ?? 0 }));
  const others = await db
    .select({ id: departments.id, name: departments.name })
    .from(departments)
    .where(
      offices.length
        ? notInArray(
            departments.id,
            offices.map((o) => o.id),
          )
        : undefined,
    )
    .orderBy(asc(departments.name));
  const marks: Record<string, Mark> = Object.fromEntries(
    cells.map((c) => [
      `${c.d}-${c.m}`,
      { status: c.status, totalUnits: c.totalUnits, maintainedUnits: c.maintainedUnits, visitedOn: c.visitedOn, notes: c.notes },
    ]),
  );
  const visits: Visit[] = cells.map((c) => ({
    departmentId: c.d,
    month: c.m,
    status: c.status,
    totalUnits: c.totalUnits,
    maintainedUnits: c.maintainedUnits,
  }));
  const { byOffice, overall } = yearSummary(
    visits,
    offices.map((o) => o.id),
  );
  const fmt = (p: number | null) => (p == null ? "—" : `${p}%`);
  const toneText = { good: "text-success", fair: "text-warning", poor: "text-destructive", none: "text-foreground" } as const;
  const toneBar = { good: "bg-success", fair: "bg-brand-gold", poor: "bg-destructive", none: "bg-muted-foreground/30" } as const;

  return (
    <>
      <PageHeader title="Maintenance schedule" description="Plan each office's preventive maintenance visits for the year.">
        <Button variant="outline" asChild>
          <Link href={`/print/maintenance/${year}`} target="_blank">
            <PrinterIcon aria-hidden /> Print schedule
          </Link>
        </Button>
        <FormDialog
          title="Add an office"
          description="The office gets its own row on the schedule."
          submitLabel="Add office"
          action={addScheduleOffice}
          trigger={
            <Button>
              <PlusIcon aria-hidden /> Add office
            </Button>
          }
        >
          <Field label="Office" htmlFor="ms-office">
            <NativeSelect id="ms-office" name="departmentId" required defaultValue="">
              <option value="" disabled>
                Choose an office
              </option>
              {others.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FormDialog>
      </PageHeader>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl bg-linear-to-br from-brand-purple to-brand-purple-500 p-5 text-white shadow-[0_8px_30px_-12px_rgba(16,24,40,0.25)] sm:col-span-2 xl:col-span-1">
          <p className="flex items-center gap-2 text-sm text-white/80">
            <PercentIcon className="size-4" aria-hidden /> ICT units maintained in {year}
          </p>
          <p className="mt-1 text-4xl font-extrabold">{fmt(overall.percent)}</p>
          <div className="mt-3 h-2 rounded-full bg-white/20" aria-hidden>
            <div className="h-2 rounded-full bg-brand-gold" style={{ width: `${overall.percent ?? 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-white/75">All offices · units maintained ÷ units checked on done visits</p>
        </div>
        {[
          {
            icon: MonitorCheckIcon,
            label: "Units maintained",
            value: `${overall.maintained} / ${overall.units}`,
            sub: `from ${overall.visitsWithCounts} visit${overall.visitsWithCounts === 1 ? "" : "s"} with counts`,
          },
          {
            icon: CalendarCheckIcon,
            label: "Visits done",
            value: `${overall.done} / ${overall.scheduled}`,
            sub: `${fmt(overall.completion)} of the schedule`,
          },
          {
            icon: PercentIcon,
            label: "Offices at 90% or more",
            value: `${offices.filter((o) => (byOffice.get(o.id)?.percent ?? -1) >= 90).length} / ${offices.length}`,
            sub: "maintained this year",
          },
        ].map((c) => (
          <div key={c.label} className="rounded-xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <c.icon className="size-4 text-brand-purple" aria-hidden /> {c.label}
            </p>
            <p className="mt-1 text-3xl font-bold">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/maintenance?year=${year - 1}`} aria-label={`Show ${year - 1}`}>
                <ChevronLeftIcon aria-hidden />
              </Link>
            </Button>
            <CardTitle className="min-w-16 text-center text-xl">{year}</CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/maintenance?year=${year + 1}`} aria-label={`Show ${year + 1}`}>
                <ChevronRightIcon aria-hidden />
              </Link>
            </Button>
            {year !== thisYear && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/maintenance">This year</Link>
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded border border-amber-300 bg-amber-50" aria-hidden /> Planned
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded border border-emerald-300 bg-emerald-50" aria-hidden /> Done · 90%+
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded border border-amber-300 bg-amber-50" aria-hidden /> 50–89%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded border border-red-300 bg-red-50" aria-hidden /> Below 50%
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Click a month to plan a visit. After the visit, open it again, mark it done and enter how many ICT units were maintained.</p>
          <MaintenanceGrid year={year} offices={offices} marks={marks} />
        </CardContent>
      </Card>

      <Card className="mt-6 gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-5">
          <CardTitle className="text-base">Summary per office — {year}</CardTitle>
          <p className="text-sm text-muted-foreground">Every scheduled visit with its result, and each office&apos;s total for the year.</p>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-muted/50 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <th className="px-5 py-3">Office</th>
                <th className="px-3 py-3">Scheduled visits</th>
                <th className="px-3 py-3 text-right">Done</th>
                <th className="px-3 py-3 text-right">Units maintained</th>
                <th className="w-56 px-5 py-3">Maintained</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {offices.map((o) => {
                const s = byOffice.get(o.id)!;
                const tone = percentTone(s.percent);
                const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, k: marks[`${o.id}-${i + 1}`] })).filter((x) => x.k);
                return (
                  <tr key={o.id} className="align-top">
                    <td className="px-5 py-3 font-medium">{o.name}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {months.length === 0 && <span className="text-muted-foreground">None</span>}
                        {months.map(({ m, k }) => {
                          const p = k!.status === "done" && k!.totalUnits ? Math.round(((k!.maintainedUnits ?? 0) / k!.totalUnits) * 100) : null;
                          return (
                            <span
                              key={m}
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-xs font-medium",
                                k!.status === "planned"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-800",
                              )}
                            >
                              {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]}
                              {k!.status === "planned" ? " · planned" : p != null ? ` · ${p}%` : " · done"}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {s.done} / {s.scheduled}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">{s.units ? `${s.maintained} / ${s.units}` : "—"}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden>
                          <div className={cn("h-2 rounded-full", toneBar[tone])} style={{ width: `${s.percent ?? 0}%` }} />
                        </div>
                        <span className={cn("w-14 text-right font-bold", toneText[tone])}>{fmt(s.percent)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {offices.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/40 font-semibold">
                  <td className="px-5 py-3">All offices</td>
                  <td className="px-3 py-3 text-muted-foreground">{fmt(overall.completion)} of scheduled visits done</td>
                  <td className="px-3 py-3 text-right">
                    {overall.done} / {overall.scheduled}
                  </td>
                  <td className="px-3 py-3 text-right">{overall.units ? `${overall.maintained} / ${overall.units}` : "—"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden>
                        <div className={cn("h-2 rounded-full", toneBar[percentTone(overall.percent)])} style={{ width: `${overall.percent ?? 0}%` }} />
                      </div>
                      <span className={cn("w-14 text-right font-bold", toneText[percentTone(overall.percent)])}>{fmt(overall.percent)}</span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Prepared by</CardTitle>
            <p className="text-sm text-muted-foreground">Printed at the bottom of the {year} schedule.</p>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <p className="font-semibold">{prepared?.preparedBy || "Not set yet"}</p>
              <p className="text-muted-foreground">
                {[prepared?.position, prepared?.preparedDate].filter(Boolean).join(" · ") || "Add the name, position and date."}
              </p>
            </div>
            <FormDialog
              title={`Prepared by — ${year}`}
              submitLabel="Save"
              action={savePrepared}
              trigger={
                <Button variant="secondary" size="sm">
                  Edit
                </Button>
              }
            >
              <input type="hidden" name="year" value={year} />
              <Field label="Name" htmlFor="pb-name">
                <Input id="pb-name" name="preparedBy" maxLength={200} defaultValue={prepared?.preparedBy ?? user.fullName} />
              </Field>
              <Field label="Position" htmlFor="pb-pos">
                <Input id="pb-pos" name="position" maxLength={200} defaultValue={prepared?.position ?? ""} placeholder="e.g. MIS Director" />
              </Field>
              <Field label="Date" htmlFor="pb-date">
                <Input id="pb-date" name="preparedDate" type="date" defaultValue={prepared?.preparedDate ?? manilaToday()} />
              </Field>
            </FormDialog>
          </CardContent>
        </Card>
        {user.role === "admin" && cells.length > 0 && (
          <div className="flex items-end">
            <FormDialog
              danger
              title={`Clear all of ${year}?`}
              description={`This removes every planned and done mark for ${year}. It can't be undone.`}
              submitLabel={`Clear ${year}`}
              action={clearYear}
              trigger={
                <Button variant="destructive" size="sm">
                  Clear {year}
                </Button>
              }
            >
              <input type="hidden" name="year" value={year} />
            </FormDialog>
          </div>
        )}
      </div>
    </>
  );
}
