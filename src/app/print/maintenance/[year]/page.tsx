import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { SHEET_CSS, SheetFooter, SheetHeader } from "@/components/form-sheet";
import { yearSummary } from "@/lib/maintenance-stats";
import { PrintButton } from "../../[code]/print-button";

export const metadata: Metadata = { title: "Maintenance Schedule", robots: { index: false } };

const ROWS_PER_PAGE = 20;
const longDate = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", dateStyle: "long" });

const CSS = `
.ms-year{text-align:center;margin:-3mm 0 4mm;font-weight:700}
.ms-tbl{width:100%;border-collapse:collapse;font-size:9pt}
.ms-tbl th,.ms-tbl td{border:1px solid #000;padding:1.2mm 1mm;text-align:center}
.ms-tbl th{font-weight:700}
.ms-tbl td.o{text-align:left;padding-left:2mm;width:52mm}
.ms-tbl td.done{background:#d1fae5}
.ms-tbl td.planned{background:#fef3c7}
.ms-legend{display:flex;gap:6mm;font-size:8.5pt;margin-top:2.5mm}
.ms-legend span{display:inline-flex;align-items:center;gap:1.5mm}
.ms-legend i{display:inline-block;width:4mm;height:3mm;border:1px solid #000}
.ms-prep{margin-top:10mm}
.ms-prep .blk{display:inline-block;margin:10mm 0 0 8mm;text-align:center;min-width:65mm}
.ms-prep .name{border-bottom:1px solid #000;font-weight:700;text-transform:uppercase;min-height:5mm}
.ms-prep .pos{font-size:9.5pt}
.ms-prep .date{font-size:9.5pt;margin-top:2mm}
`;

export default async function PrintMaintenancePage({ params }: PageProps<"/print/maintenance/[year]">) {
  await requireUser(["technician", "admin"]);
  const year = Number((await params).year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) notFound();
  const { maintenanceOffices: mo, maintenanceGrid: grid, maintenancePrepared: prep, departments } = schema;
  const [offices, cells, [prepared]] = await Promise.all([
    db
      .select({ id: departments.id, name: departments.name })
      .from(mo)
      .innerJoin(departments, eq(mo.departmentId, departments.id))
      .orderBy(asc(mo.sortOrder), asc(departments.name)),
    db
      .select({ d: grid.departmentId, m: grid.month, s: grid.status, total: grid.totalUnits, done: grid.maintainedUnits })
      .from(grid)
      .where(eq(grid.year, year)),
    db.select().from(prep).where(eq(prep.year, year)).limit(1),
  ]);
  const marks = new Map(cells.map((c) => [`${c.d}-${c.m}`, c.s]));
  const { byOffice, overall } = yearSummary(
    cells.map((c) => ({ departmentId: c.d, month: c.m, status: c.s, totalUnits: c.total, maintainedUnits: c.done })),
    offices.map((o) => o.id),
  );
  const pctText = (v: number | null) => (v == null ? "" : `${v}%`);
  const pages: (typeof offices)[] = [];
  for (let i = 0; i < Math.max(offices.length, 1); i += ROWS_PER_PAGE) pages.push(offices.slice(i, i + ROWS_PER_PAGE));

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <style>{SHEET_CSS + CSS}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2 px-4">
        <p className="text-sm text-muted-foreground">Maintenance schedule for {year}.</p>
        <PrintButton />
      </div>
      <div className="fs">
        {pages.map((rows, p) => (
          <article key={p} className="fs-page">
            <SheetHeader />
            <h1>MAINTENANCE SCHEDULE</h1>
            <p className="ms-year">Calendar Year {year}</p>
            <table className="ms-tbl">
              <thead>
                <tr>
                  <th rowSpan={2} style={{ textAlign: "left", paddingLeft: "2mm" }}>
                    Unit / Office
                  </th>
                  <th colSpan={12}>Month</th>
                  <th rowSpan={2} style={{ width: "16mm" }}>
                    % Maint.
                  </th>
                </tr>
                <tr>
                  {Array.from({ length: 12 }, (_, m) => (
                    <th key={m}>{m + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={14} style={{ fontStyle: "italic", color: "#777" }}>
                      No offices on the schedule.
                    </td>
                  </tr>
                )}
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td className="o">{o.name}</td>
                    {Array.from({ length: 12 }, (_, m) => {
                      const s = marks.get(`${o.id}-${m + 1}`);
                      return (
                        <td key={m} className={s ?? ""}>
                          {s === "done" ? "✓" : ""}
                        </td>
                      );
                    })}
                    <td style={{ fontWeight: 700 }}>{pctText(byOffice.get(o.id)?.percent ?? null)}</td>
                  </tr>
                ))}
              </tbody>
              {p === pages.length - 1 && rows.length > 0 && (
                <tfoot>
                  <tr>
                    <td className="o" style={{ fontWeight: 700 }}>
                      All offices
                    </td>
                    <td colSpan={12} style={{ textAlign: "left", paddingLeft: "2mm" }}>
                      {overall.done} of {overall.scheduled} visits done · {overall.maintained} of {overall.units} ICT units maintained
                    </td>
                    <td style={{ fontWeight: 700 }}>{pctText(overall.percent)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
            <div className="ms-legend">
              <span>
                <i style={{ background: "#fef3c7" }} /> Planned
              </span>
              <span>
                <i style={{ background: "#d1fae5" }} /> Done ✓
              </span>
            </div>
            {p === pages.length - 1 && (
              <div className="ms-prep">
                <div>Prepared by:</div>
                <div className="blk">
                  <div className="name">{prepared?.preparedBy ?? ""}</div>
                  <div className="pos">{prepared?.position || "<Position>"}</div>
                  <div className="date">
                    Date:{" "}
                    {prepared?.preparedDate ? longDate.format(new Date(`${prepared.preparedDate}T00:00:00+08:00`)) : "__________"}
                  </div>
                </div>
              </div>
            )}
            <SheetFooter form="F-ADF-MIS-005" page={p + 1} pages={pages.length} />
          </article>
        ))}
      </div>
    </div>
  );
}
