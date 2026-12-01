import { getCurrentUser } from "@/lib/auth";
import { getSignatories, parseReportFilters, reportCounts, reportRows } from "@/lib/accomplishment";
import { csvEscape } from "@/lib/report-range";
import { describeTypes } from "@/lib/request-types";
import { STATUS_LABELS, isStaff } from "@/lib/workflow";

const day = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "2-digit", day: "2-digit", year: "numeric" });

/** Accomplishment report as CSV (opens in Excel), laid out like the old MIServe export. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) return new Response("Forbidden", { status: 403 });
  const f = parseReportFilters(new URL(req.url).searchParams);
  const [rows, c, sig] = await Promise.all([reportRows(f, true), reportCounts(f), getSignatories()]);

  const lines: unknown[][] = [
    ["Republic of the Philippines"],
    ["BOHOL ISLAND STATE UNIVERSITY"],
    ["Cogtong, Candijay, Bohol 6312 Philippines"],
    ["Office of the Management Information System"],
    [],
    ["ACCOMPLISHMENT REPORT"],
    [`Requests filed ${f.range.fromStr} to ${f.range.toStr}`],
    [],
    ["Summary"],
    ["Total requests", c.total],
    ["Open", c.open],
    ["Not completed (on hold)", c.notCompleted],
    ["Completed (resolved)", c.completed],
    ["Closed", c.closed],
    ["Cancelled", c.cancelled],
    [],
    ["Ticket No", "Title", "Type of Request", "Filed", "Completed", "Requester", "Office", "Technician", "Status"],
    ...rows.map((r) => [
      r.code,
      r.subject,
      describeTypes(r.requestTypes, r.requestTypeSpecify).join(", "),
      day.format(r.createdAt),
      r.completedAt ? day.format(r.completedAt) : "",
      r.requester,
      r.office,
      r.technician,
      STATUS_LABELS[r.status],
    ]),
    [],
    [],
    ["Submitted by:", "", "Recommending Approval:", "", "Approved by:"],
    [],
    [sig.sig1Name, "", sig.sig2Name, "", sig.sig3Name],
    [sig.sig1Title, "", sig.sig2Title, "", sig.sig3Title],
  ];
  const body = lines.map((l) => l.map(csvEscape).join(",")).join("\r\n");
  return new Response("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mis-accomplishment-report-${f.range.fromStr}-to-${f.range.toStr}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
