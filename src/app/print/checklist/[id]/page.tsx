import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { CHECKLIST_SECTIONS } from "@/lib/mis-tools";
import { SHEET_CSS, SheetBox, SheetFooter, SheetHeader } from "@/components/form-sheet";
import { PrintButton } from "../../[code]/print-button";

export const metadata: Metadata = { title: "ICT Maintenance Checklist", robots: { index: false } };

const longDate = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", dateStyle: "long" });

const CSS = `
.cl-info{display:grid;grid-template-columns:auto 1fr auto 1fr;column-gap:3mm;row-gap:1.2mm;align-items:end;margin-bottom:4mm}
.cl-info .v{border-bottom:1px solid #000;min-height:5mm;padding:0 1mm;overflow-wrap:anywhere}
.cl-note{margin:2mm 0 3mm;font-size:9.5pt}
.cl-sec{font-weight:700;margin:3mm 0 1mm}
.cl-row{display:flex;gap:1mm;padding-left:5mm;margin-bottom:.6mm;font-size:9.5pt;line-height:1.4}
.cl-row .rm{font-style:italic;color:#333}
.cl-sign{display:flex;justify-content:space-between;margin-top:8mm;font-size:10pt}
.cl-sign .blk{text-align:center;min-width:62mm}
.cl-sign .name{border-bottom:1px solid #000;font-weight:700;text-transform:uppercase;min-height:5mm;margin-top:8mm}
`;

export default async function PrintChecklistPage({ params }: PageProps<"/print/checklist/[id]">) {
  await requireUser(["technician", "admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { ictChecklists: l, ictChecklistItems: i, departments } = schema;
  const [[row], items] = await Promise.all([
    db
      .select({ c: l, office: departments.name })
      .from(l)
      .leftJoin(departments, eq(l.departmentId, departments.id))
      .where(eq(l.id, id))
      .limit(1),
    db.select().from(i).where(eq(i.checklistId, id)).orderBy(asc(i.sortOrder), asc(i.id)),
  ]);
  if (!row) notFound();
  const c = row.c;
  const titles = Object.fromEntries(CHECKLIST_SECTIONS.map((s) => [s.key, s.title]));
  const sections = [...new Set(items.map((x) => x.section))];

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <style>{SHEET_CSS + CSS}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2 px-4">
        <p className="text-sm text-muted-foreground">Print it, or choose “Save as PDF” in the print window.</p>
        <PrintButton />
      </div>
      <div className="fs">
        <article className="fs-page">
          <SheetHeader />
          <h1>ICT MAINTENANCE CHECKLIST</h1>
          <div className="cl-info">
            <span>Department:</span>
            <span className="v">{c.department}</span>
            <span>Office:</span>
            <span className="v">{row.office ?? ""}</span>
            <span>Asset / Property No.:</span>
            <span className="v">{c.propertyNo ?? ""}</span>
            <span>Fund Cluster:</span>
            <span className="v">{c.fundCluster ?? ""}</span>
          </div>
          <p className="cl-note">
            To keep Campus <i>(and your computer system in general)</i> performing well, the network administrator should
            regularly do each of the following:
          </p>
          {sections.map((sec) => (
            <section key={sec}>
              <p className="cl-sec">{titles[sec] ?? sec}</p>
              {items
                .filter((x) => x.section === sec)
                .map((x) => (
                  <div key={x.id} className="cl-row">
                    <SheetBox on={x.checked} />
                    <span>
                      {x.text}
                      {x.remarks && <span className="rm"> — {x.remarks}</span>}
                    </span>
                  </div>
                ))}
            </section>
          ))}
          <div className="cl-sign">
            <div className="blk">
              <div style={{ textAlign: "left" }}>Checked by:</div>
              <div className="name">{c.checkedByName}</div>
              <div>Date: {longDate.format(new Date(`${c.checkDate}T00:00:00+08:00`))}</div>
            </div>
          </div>
          <SheetFooter form="F-ADF-MIS-004" />
        </article>
      </div>
    </div>
  );
}
