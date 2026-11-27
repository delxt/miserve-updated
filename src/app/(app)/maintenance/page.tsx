import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq, notInArray } from "drizzle-orm";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, PrinterIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { manilaToday } from "@/lib/mis-tools";
import { PageHeader } from "@/components/page-header";
import { MaintenanceGrid } from "@/components/maintenance-grid";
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
  const { maintenanceOffices: mo, maintenanceGrid: grid, maintenancePrepared: prep, departments } = schema;

  const [offices, cells, [prepared]] = await Promise.all([
    db
      .select({ id: departments.id, name: departments.name })
      .from(mo)
      .innerJoin(departments, eq(mo.departmentId, departments.id))
      .orderBy(asc(mo.sortOrder), asc(departments.name)),
    db.select({ d: grid.departmentId, m: grid.month, s: grid.status }).from(grid).where(eq(grid.year, year)),
    db.select().from(prep).where(eq(prep.year, year)).limit(1),
  ]);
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
  const marks = Object.fromEntries(cells.map((c) => [`${c.d}-${c.m}`, c.s]));
  const done = cells.filter((c) => c.s === "done").length;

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
              <span className="size-3 rounded border border-emerald-300 bg-emerald-50" aria-hidden /> Done
            </span>
            <span>
              {done} of {cells.length} visits done
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Click a month to plan a visit, click again when it&apos;s done, and once more to clear it.</p>
          <MaintenanceGrid year={year} offices={offices} marks={marks} />
        </CardContent>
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
