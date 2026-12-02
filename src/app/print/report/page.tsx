import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSignatories, parseReportFilters, performanceTargets, reportCounts, reportQuery, reportRows, technicianOptions } from "@/lib/accomplishment";
import { TARGETS } from "@/lib/targets";
import { CHARTER_CLASSES, CHARTER_DAYS, CHARTER_LABELS } from "@/lib/urgency";
import { describeTypes } from "@/lib/request-types";
import { STATUS_LABELS, type Status } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { PrintButton } from "../[code]/print-button";

export const metadata: Metadata = { title: "Accomplishment Report", robots: { index: false } };

const PAPERS = {
  a4: { label: "A4", size: "A4 landscape", width: "297mm" },
  letter: { label: "Letter", size: "letter landscape", width: "279.4mm" },
  legal: { label: "Legal", size: "legal landscape", width: "355.6mm" },
} as const;
type Paper = keyof typeof PAPERS;

const day = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "2-digit", day: "2-digit", year: "numeric" });
const long = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", dateStyle: "long" });
const stamp = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", dateStyle: "long", timeStyle: "short" });

const css = (paper: Paper) => `
@page{size:${PAPERS[paper].size};margin:10mm 12mm}
.ar{font-family:Arial,Helvetica,sans-serif;color:#000;font-size:9pt;line-height:1.35}
.ar-sheet{width:${PAPERS[paper].width};max-width:100%;margin:0 auto;background:#fff;padding:12mm 14mm}
.ar-hdr{display:flex;align-items:center;gap:4mm}
.ar-hdr .seal{width:19mm;height:19mm;object-fit:contain}
.ar-hdr .txt{flex:1;font-size:10pt;line-height:1.3}
.ar-hdr .txt b{font-size:12pt}
.ar-hdr .core{font-family:"Times New Roman",Times,serif;font-style:italic}
.ar-hdr .right{display:flex;align-items:center;gap:2.5mm}
.ar-hdr .bp{height:16mm}.ar-hdr .iso{height:14mm}
.ar h1{text-align:center;font-size:14pt;margin:6mm 0 1mm}
.ar .period{text-align:center;font-size:9.5pt;margin-bottom:1mm}
.ar .meta{text-align:center;font-size:8pt;color:#555;font-style:italic;margin-bottom:4mm}
.ar-sum{display:grid;grid-template-columns:repeat(6,1fr);gap:3mm;margin-bottom:5mm}
.ar-sum div{border:1px solid #d4d4dc;border-radius:2mm;padding:2mm;text-align:center;background:#fafafc}
.ar-sum b{display:block;font-size:13pt;color:#211470}
.ar-sum span{font-size:7.5pt;color:#555}
.ar-tbl{width:100%;border-collapse:collapse}
.ar-tgt{margin-bottom:5mm}.ar-tgt td.n{text-align:center;font-weight:700;white-space:nowrap}
.ar-tgt td.ok{color:#047857;font-weight:700;text-align:center}.ar-tgt td.no{color:#b91c1c;font-weight:700;text-align:center}
.ar-tbl th{background:#211470;color:#fff;font-size:8pt;padding:1.6mm 1.5mm;border:1px solid #211470;text-align:left}
.ar-tbl td{border:1px solid #bbb;padding:1.3mm 1.5mm;font-size:8pt;vertical-align:top;overflow-wrap:anywhere}
.ar-tbl tbody tr:nth-child(even) td{background:#f5f5fa}
.ar-tbl tr{break-inside:avoid}
.ar-sign{display:grid;grid-template-columns:repeat(3,1fr);gap:16mm;margin-top:12mm;break-inside:avoid}
.ar-sign .line{border-top:1px solid #000;margin-top:14mm;padding-top:1mm;text-align:center}
.ar-sign .line b{display:block;font-size:9.5pt}
.ar-sign .line span{font-size:8.5pt}
@media screen{.ar-sheet{box-shadow:0 8px 30px -12px rgba(16,24,40,.35)}.ar{overflow-x:auto;padding:0 16px 16px}}
@media print{.ar-sheet{width:auto;padding:0;box-shadow:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export default async function PrintReportPage({ searchParams }: PageProps<"/print/report">) {
  await requireUser(["technician", "admin"]);
  const sp = await searchParams;
  const f = parseReportFilters(sp);
  const paperRaw = Array.isArray(sp.paper) ? sp.paper[0] : sp.paper;
  const paper: Paper = paperRaw && paperRaw in PAPERS ? (paperRaw as Paper) : "a4";
  const [rows, c, sig, techs, perf] = await Promise.all([
    reportRows(f, true),
    reportCounts(f),
    getSignatories(),
    technicianOptions(),
    performanceTargets(f),
  ]);
  const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
  const verdict = (v: number | null, goal: number) => (v === null ? "No data" : v >= goal ? "Met" : "Not met");
  const targets = [
    [TARGETS.response, perf.response.pct, `${perf.response.met} of ${perf.response.met + perf.response.missed} within 24 hours (Mon–Fri)`],
    [TARGETS.resolution, perf.resolution.pct, `${perf.resolution.met} of ${perf.resolution.met + perf.resolution.missed} within charter time (${CHARTER_CLASSES.filter((c) => perf.resolution.byClass[c]).map((c) => `${CHARTER_LABELS[c]} ${CHARTER_DAYS[c]}d: ${perf.resolution.byClass[c]}`).join(", ")})`],
    [TARGETS.network, perf.network.pct, `${perf.outages.length} outage(s) logged, ${Math.round(perf.network.downMinutes / 6) / 10} h down`],
    [
      TARGETS.maintenance,
      perf.maintenance.pct,
      perf.maintenance.quarters.map((q) => `${q.label.slice(0, 2)}: ${q.state === "done" ? "done" : `${q.done}/${q.total} visits${q.state === "pending" ? " (ongoing)" : ""}`}`).join(", "),
    ],
    [
      TARGETS.automation,
      perf.automation.pct,
      perf.recurring.length
        ? `${perf.automation.met} of ${perf.recurring.length} reports automated` +
          perf.recurring
            .filter((r) => r.automatedOn)
            .map((r) => `; ${r.name}${r.system ? ` (${r.system})` : ""}${r.notes ? `: ${r.notes}` : ""}`)
            .join("")
        : "No reports listed",
    ],
  ] as const;
  const tech = techs.find((x) => x.id === f.techId);
  const toDay = new Date(f.range.to.getTime() - 1);
  const statusText =
    f.status === "done" ? "Completed (resolved & closed)" : f.status === "all" ? "All statuses" : STATUS_LABELS[f.status as Status];
  const sum = [
    ["Total filed", c.total],
    ["Open", c.open],
    ["Not completed", c.notCompleted],
    ["Completed", c.completed],
    ["Closed", c.closed],
    ["Cancelled", c.cancelled],
  ] as const;

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <style>{css(paper)}</style>
      <div className="no-print mx-auto mb-4 flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Paper:</span>
          <div className="flex rounded-lg bg-card p-1 shadow-sm">
            {(Object.keys(PAPERS) as Paper[]).map((p) => (
              <Link
                key={p}
                href={`/print/report?${reportQuery(f, { paper: p })}`}
                aria-current={p === paper ? "true" : undefined}
                className={cn(
                  "rounded-md px-3 py-1 font-medium",
                  p === paper ? "bg-brand-purple-soft text-brand-purple" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {PAPERS[p].label}
              </Link>
            ))}
          </div>
          <span className="text-muted-foreground">landscape</span>
        </div>
        <PrintButton />
      </div>

      <div className="ar">
        <article className="ar-sheet">
          <header className="ar-hdr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="seal" src="/form/bisu-seal.png" alt="BISU seal" />
            <div className="txt">
              <div>Republic of the Philippines</div>
              <b>BOHOL ISLAND STATE UNIVERSITY</b>
              <div>Cogtong, Candijay, Bohol 6312 Philippines</div>
              <div>Office of the Management Information System</div>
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

          <h1>ACCOMPLISHMENT REPORT</h1>
          <p className="period">
            {long.format(f.range.from)} – {long.format(toDay)}
          </p>
          <p className="meta">
            Status: {statusText}
            {tech ? ` · Technician: ${tech.name}` : ""} · Generated {stamp.format(new Date())}
          </p>

          <div className="ar-sum">
            {sum.map(([k, v]) => (
              <div key={k}>
                <b>{v}</b>
                <span>{k}</span>
              </div>
            ))}
          </div>

          <table className="ar-tbl ar-tgt">
            <thead>
              <tr>
                <th style={{ width: "52%" }}>Performance target (Output 1: ICT Technical Support and Infrastructure Management)</th>
                <th style={{ width: "10%", textAlign: "center" }}>Target</th>
                <th style={{ width: "10%", textAlign: "center" }}>Actual</th>
                <th style={{ width: "18%" }}>Basis</th>
                <th style={{ width: "10%", textAlign: "center" }}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {targets.map(([t, v, basis]) => (
                <tr key={t.text}>
                  <td>{t.text}</td>
                  <td className="n">{"goalLabel" in t ? t.goalLabel : `${t.goal}%`}</td>
                  <td className="n">{pct(v)}</td>
                  <td>{basis}</td>
                  <td className={v === null ? "" : v >= t.goal ? "ok" : "no"}>{verdict(v, t.goal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="ar-tbl">
            <thead>
              <tr>
                <th style={{ width: "4%" }}>#</th>
                <th style={{ width: "10%" }}>Ticket No.</th>
                <th style={{ width: "20%" }}>Title</th>
                <th style={{ width: "13%" }}>Type of Request</th>
                <th style={{ width: "8%" }}>Filed</th>
                <th style={{ width: "8%" }}>Completed</th>
                <th style={{ width: "12%" }}>Requester</th>
                <th style={{ width: "11%" }}>Office</th>
                <th style={{ width: "8%" }}>Technician</th>
                <th style={{ width: "8%" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ textAlign: "center", padding: "6mm" }}>
                    No requests match the selected filters.
                  </td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td>
                  <td>{r.code}</td>
                  <td>{r.subject}</td>
                  <td>{describeTypes(r.requestTypes, r.requestTypeSpecify).join(", ") || "—"}</td>
                  <td>{day.format(r.createdAt)}</td>
                  <td>{r.completedAt ? day.format(r.completedAt) : "—"}</td>
                  <td>{r.requester ?? "—"}</td>
                  <td>{r.office ?? "—"}</td>
                  <td>{r.technician ?? "—"}</td>
                  <td>{STATUS_LABELS[r.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ar-sign">
            {(
              [
                ["Submitted by:", sig.sig1Name, sig.sig1Title],
                ["Recommending Approval:", sig.sig2Name, sig.sig2Title],
                ["Approved by:", sig.sig3Name, sig.sig3Title],
              ] as const
            ).map(([label, name, title]) => (
              <div key={label}>
                <div>{label}</div>
                <div className="line">
                  <b>{name}</b>
                  <span>{title}</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
