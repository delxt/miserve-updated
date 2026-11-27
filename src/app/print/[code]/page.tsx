import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { checkTrackingKey } from "@/lib/guest";
import { getTicketByCode } from "@/lib/queries";
import { canView } from "@/lib/workflow";
import {
  ACTIONS,
  isTicked,
  othersTicked,
  parseAction,
  parseTypes,
  typeColumns,
  unmatchedTypes,
} from "@/lib/request-types";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Request Support Form", robots: { index: false } };

const longDate = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", dateStyle: "long" });

/** A printed tick box, drawn with CSS so it looks the same in every browser and PDF. */
function Box({ on }: { on: boolean }) {
  return <span className={`rsf-box${on ? " on" : ""}`} aria-label={on ? "checked" : "not checked"} />;
}

const CSS = `
.rsf{font-family:Arial,Helvetica,sans-serif;color:#000;font-size:10.5pt;line-height:1.35}
.rsf-page{width:210mm;min-height:297mm;padding:14mm 18mm 12mm;margin:0 auto;background:#fff;display:flex;flex-direction:column}
.rsf-hdr{display:flex;align-items:center;gap:4mm}
.rsf-hdr .seal{width:21mm;height:21mm;object-fit:contain}
.rsf-hdr .txt{flex:1;font-size:10.5pt;line-height:1.3;white-space:nowrap}
.rsf-hdr .txt b{font-size:12.5pt;letter-spacing:.1px}
.rsf-hdr .office{display:inline-block;border-bottom:1px solid #000;padding-right:6mm}
.rsf-hdr .core{font-family:"Times New Roman",Times,serif;font-style:italic;font-size:10.5pt}
.rsf-hdr .core b{font-size:11pt}
.rsf-hdr .right{display:flex;align-items:center;gap:2.5mm}
.rsf-hdr .bp{height:18mm;width:auto}
.rsf-hdr .iso{height:16mm;width:auto}
.rsf h1{text-align:center;font-size:15pt;font-weight:700;margin:9mm 0 6mm}
.rsf .sec{font-weight:700;margin:0 0 3mm}
.rsf .sec i,.rsf .plain i{font-weight:400}
.rsf-info{display:grid;grid-template-columns:auto 1fr auto 1fr;column-gap:3mm;row-gap:1.2mm;margin:0 0 6mm 2mm;align-items:end}
.rsf-info .v{border-bottom:1px solid #000;min-height:5.5mm;padding:0 1mm;font-size:10pt;overflow-wrap:anywhere}
.rsf-ticket{display:inline-flex;border:1px solid #000;margin:0 0 6mm}
.rsf-ticket span{padding:.6mm 2mm}
.rsf-ticket span+span{border-left:1px solid #000;min-width:68mm;font-weight:700}
.rsf-types{display:grid;grid-template-columns:repeat(5,1fr);gap:0 2mm;margin:0 0 5mm 2mm}
.rsf-types div{display:flex;flex-direction:column;gap:.9mm}
.rsf-types .spec{font-style:italic}
.rsf-types .spec-v{font-size:9pt;border-bottom:1px solid #000;overflow-wrap:anywhere}
.rsf-box{display:inline-block;width:3.4mm;height:3.4mm;border:1px solid #000;margin-right:1.8mm;vertical-align:-.4mm;position:relative;flex:none}
.rsf-box.on::after{content:"";position:absolute;left:.95mm;top:.1mm;width:1.1mm;height:2.2mm;border:solid #000;border-width:0 .45mm .45mm 0;transform:rotate(45deg)}
.rsf-text{border:1px solid #000;padding:1.5mm 2mm;min-height:30mm;margin:0 0 5mm;white-space:pre-wrap;overflow-wrap:anywhere}
.rsf-text.small{font-size:8.5pt;line-height:1.3}
.rsf-text .l{display:block;margin-bottom:1mm}
.rsf-row{display:flex;align-items:center;gap:7mm;margin:0 0 5mm 2mm;flex-wrap:wrap}
.rsf-row .lbl{min-width:30mm}
.rsf-sign{margin:9mm 0 0 2mm}
.rsf-sign .cols{display:flex;justify-content:space-between;margin-top:12mm;text-align:center}
.rsf-sign .cols>div{width:58mm}
.rsf-sign .name{font-weight:700;min-height:5mm;font-size:10pt}
.rsf-sign .name.upper{text-transform:uppercase}
.rsf-sign .line{border-top:1px solid #000;padding-top:.5mm}
.rsf-ftr{margin-top:auto;padding-top:6mm;font-size:8pt}
@media screen{.rsf{overflow-x:auto;padding:0 16px 8px}.rsf-page{box-shadow:0 8px 30px -12px rgba(16,24,40,.35)}}
@page{size:A4;margin:0}
@media print{.rsf-page{width:210mm;min-height:0;height:296mm;overflow:hidden;box-shadow:none}}
`;

export default async function PrintPage({ params, searchParams }: PageProps<"/print/[code]">) {
  const { code } = await params;
  const keyRaw = (await searchParams).key;
  const key = Array.isArray(keyRaw) ? keyRaw[0] : keyRaw;
  const row = await getTicketByCode(code);
  if (!row) notFound();
  const t = row.ticket;
  if (key) {
    if (!checkTrackingKey(t, key)) notFound();
  } else {
    const user = await getCurrentUser();
    if (!user || !canView(user, t)) notFound();
  }

  const cats = await db
    .select({
      id: schema.categories.id,
      name: schema.categories.name,
      parentId: schema.categories.parentId,
      sortOrder: schema.categories.sortOrder,
    })
    .from(schema.categories)
    .where(eq(schema.categories.active, true))
    .orderBy(asc(schema.categories.sortOrder));

  const selected = parseTypes(t.requestTypes);
  // Tickets filed before multi-select only have the main category.
  if (!selected.length && row.category) selected.push(row.category);
  const columns = typeColumns(cats);
  const othersText = [...unmatchedTypes(selected, cats), t.requestTypeSpecify].filter(Boolean).join(", ");
  const action = parseAction(t.actionTaken);
  const completed = t.status === "resolved" || t.status === "closed";
  const notCompleted = !completed && t.status !== "cancelled";
  const doneAt = t.resolvedAt ?? (t.status === "closed" ? t.closedAt : null);
  const position =
    row.assigneePosition || (row.assigneeRole === "admin" ? "MIS Administrator" : row.assigneeName ? "MIS Technician" : "");
  const issue = t.subject && !t.description.startsWith(t.subject) ? `${t.subject}\n${t.description}` : t.description;

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <style>{CSS}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2 px-4">
        <p className="text-sm text-muted-foreground">Print it, or choose “Save as PDF” in the print window.</p>
        <PrintButton />
      </div>
      <div className="rsf">
        <article className="rsf-page">
          <header className="rsf-hdr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="seal" src="/form/bisu-seal.png" alt="BISU seal" />
            <div className="txt">
              <div>Republic of the Philippines</div>
              <b>BOHOL ISLAND STATE UNIVERSITY</b>
              <div>Cogtong, Candijay, 6312, Bohol, Philippines</div>
              <div>
                Office of the <span className="office">Management Information System</span>
              </div>
              <div className="core">
                <b>B</b>alance | <b>I</b>ntegrity | <b>S</b>tewardship | <b>U</b>prightness
              </div>
            </div>
            <div className="right">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="bp" src="/form/bagong-pilipinas.png" alt="Bagong Pilipinas" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="iso" src="/form/iso-certified.jpg" alt="ISO 9001:2015 certified" />
            </div>
          </header>

          <h1>REQUEST SUPPORT FORM</h1>

          <p className="sec">
            Basic Information: <i>(To be filled by requesting officer)</i>
          </p>
          <div className="rsf-info">
            <span>Date:</span>
            <span className="v">{longDate.format(t.createdAt)}</span>
            <span>User:</span>
            <span className="v">{row.requesterName}</span>
            <span>Department:</span>
            <span className="v">{row.department ?? ""}</span>
            <span>Location:</span>
            <span className="v">{t.location || row.department || ""}</span>
          </div>

          <p className="plain" style={{ marginBottom: "3mm" }}>
            Request Status <i>(To be filled by the MIS Staff)</i>
          </p>
          <div className="rsf-ticket">
            <span>Ticket No.:</span>
            <span>{t.code}</span>
          </div>

          <p className="sec">
            Type of Request: <i>(Check the boxes below)</i>
          </p>
          <div className="rsf-types" style={{ gridTemplateColumns: `repeat(${columns.length + 1}, 1fr)` }}>
            {columns.map((col) => (
              <div key={col[0].name}>
                {col.map((i) => (
                  <span key={i.name}>
                    <Box on={isTicked(selected, i)} />
                    {i.label}
                  </span>
                ))}
              </div>
            ))}
            <div>
              <span>
                <Box on={othersTicked(selected, t.requestTypeSpecify, cats)} />
                Others
              </span>
              <span className="spec">Pls. Specify</span>
              {othersText && <span className="spec-v">{othersText}</span>}
            </div>
          </div>

          <div className={`rsf-text${issue.length > 900 ? " small" : ""}`}>
            <span className="l">Issue Description:</span>
            {issue.length > 2400 ? `${issue.slice(0, 2400)}… (continued in MIServe)` : issue}
          </div>

          <div className="rsf-row">
            <span className="lbl">Action Taken:</span>
            {ACTIONS.map((a) => (
              <span key={a}>
                <Box on={action === a} />
                {a}
              </span>
            ))}
          </div>

          <div className={`rsf-text${(t.furtherActions?.length ?? 0) > 700 ? " small" : ""}`}>
            <span className="l">Further Actions Needed:</span>
            {t.furtherActions ?? ""}
          </div>

          <div className="rsf-row">
            <span className="lbl">Status:</span>
            <span>
              <Box on={completed} />
              Completed
            </span>
            <span>
              <Box on={notCompleted} />
              Not Completed
            </span>
          </div>

          <div className="rsf-sign">
            <p>Checked by:</p>
            <div className="cols">
              <div>
                <div className="name upper">{row.assigneeName ?? ""}</div>
                <div className="line">{position || "<Name & Signature>"}</div>
              </div>
              <div>
                <div className="name">{doneAt ? longDate.format(doneAt) : ""}</div>
                <div className="line">Date Completed</div>
              </div>
            </div>
          </div>

          <footer className="rsf-ftr">F-ADF-MIS-001 &nbsp;| &nbsp;Rev. 2 &nbsp;| &nbsp;07/01/24 &nbsp;| &nbsp;Page 1 of 1</footer>
        </article>
      </div>
    </div>
  );
}
