import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { checkTrackingKey } from "@/lib/guest";
import { getTicketByCode } from "@/lib/queries";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { PRIORITY_LABELS, STATUS_LABELS, canView } from "@/lib/workflow";
import { getSettings } from "@/lib/public-content";
import { Seal } from "@/components/landing/seal";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "MIS Support Request Form", robots: { index: false } };

const TYPE_LABEL = { student: "Student", faculty: "Faculty", staff: "Staff" } as const;

function Row({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex border-b border-zinc-400 ${wide ? "col-span-2" : ""}`}>
      <div className="w-40 shrink-0 border-r border-zinc-400 bg-zinc-100 px-2 py-1.5 text-[11px] font-semibold uppercase">
        {label}
      </div>
      <div className="min-h-8 min-w-0 flex-1 px-2 py-1.5 text-sm break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
        {value || " "}
      </div>
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-zinc-500">
      <h2 className="border-b border-zinc-500 bg-brand-purple px-2 py-1 text-xs font-bold tracking-wide text-white uppercase print:bg-brand-midnight">
        {title}
      </h2>
      <div className="grid grid-cols-2 [&>*:nth-last-child(-n+1)]:border-b-0">{children}</div>
    </section>
  );
}

function Sign({ label, name }: { label: string; name?: string | null }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className="h-8 w-full border-b border-white/10 text-sm leading-8 font-semibold uppercase">{name ?? ""}</div>
      <span className="text-[11px] text-zinc-600">{label}</span>
    </div>
  );
}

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

  const [settings, [resolution]] = await Promise.all([
    getSettings(),
    db
      .select({ body: schema.ticketEvents.body })
      .from(schema.ticketEvents)
      .where(and(eq(schema.ticketEvents.ticketId, t.id), eq(schema.ticketEvents.toStatus, "resolved")))
      .orderBy(desc(schema.ticketEvents.createdAt))
      .limit(1),
  ]);

  return (
    <div className="min-h-screen bg-border py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 px-4">
        <PrintButton />
      </div>
      <article className="mx-auto flex max-w-[210mm] flex-col gap-4 bg-white p-[12mm] text-zinc-900 shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-center gap-4 border-b-2 border-brand-purple pb-3">
          <Seal size={64} />
          <div className="flex-1 text-center">
            <p className="text-xs">Republic of the Philippines</p>
            <p className="text-base font-bold uppercase">Bohol Island State University</p>
            <p className="text-sm">{settings.campusName}</p>
            <p className="text-sm font-semibold">{settings.officeName}</p>
          </div>
          <div className="w-16" />
        </header>

        <div className="flex items-end justify-between">
          <h1 className="text-lg font-extrabold tracking-wide uppercase">MIS Support Request Form</h1>
          <div className="text-right text-sm">
            <p>
              Ticket No.: <span className="font-bold">{t.code}</span>
            </p>
            <p>Date filed: {fmtDateTime(t.createdAt)}</p>
          </div>
        </div>

        <Box title="Requester information">
          <Row label="Full name" value={row.requesterName} wide />
          <Row label="Classification" value={row.requesterType ? TYPE_LABEL[row.requesterType] : ""} />
          <Row label="ID number" value={row.requesterIdNumber} />
          <Row label="Office / Dept." value={row.department} wide />
          <Row label="Email" value={row.requesterEmail} />
          <Row label="Contact no." value={row.requesterPhone ?? t.contactNumber} />
        </Box>

        <Box title="Request details">
          <Row
            label="Type of problem"
            value={
              t.requestTypes
                ? [...(JSON.parse(t.requestTypes) as string[]), t.requestTypeSpecify].filter(Boolean).join(", ")
                : row.category
            }
          />
          <Row label="Urgency" value={PRIORITY_LABELS[t.priority]} />
          <Row label="Subject" value={t.subject} wide />
          <Row label="Description" value={t.description} wide />
          <Row label="Location" value={t.location} wide />
        </Box>

        <Box title="For MIS office use">
          <Row label="Status" value={STATUS_LABELS[t.status]} />
          <Row label="Technician" value={row.assigneeName} />
          <Row label="Date resolved" value={t.resolvedAt ? fmtDate(t.resolvedAt) : ""} />
          <Row label="Date closed" value={t.closedAt ? fmtDate(t.closedAt) : ""} />
          <Row label="Action taken" value={t.actionTaken ?? resolution?.body} wide />
          {t.furtherActions && <Row label="Further actions" value={t.furtherActions} wide />}
          {t.remarks && <Row label="Remarks" value={t.remarks} wide />}
          <Row label="Rating" value={t.rating ? `${t.rating} / 5${t.feedback ? ` — ${t.feedback}` : ""}` : ""} wide />
        </Box>

        <div className="mt-6 grid grid-cols-3 gap-8">
          <Sign label="Requested by (signature over printed name)" name={row.requesterName} />
          <Sign label="Attended by (MIS)" name={row.assigneeName} />
          <Sign label="Noted by (MIS Director)" />
        </div>

        <p className="mt-4 text-[10px] leading-snug text-zinc-500">
          Personal information on this form is collected only to process this IT support request, in accordance with
          the Data Privacy Act of 2012 (RA 10173). Generated by MIServe on {fmtDateTime(new Date())}.
        </p>
      </article>
    </div>
  );
}
