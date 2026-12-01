import type { Metadata } from "next";
import { and, asc, eq } from "drizzle-orm";
import { CheckCircle2Icon, ClockIcon, SearchXIcon, XCircleIcon } from "lucide-react";
import { db, schema } from "@/db";
import { PublicShell } from "@/components/landing/public-shell";

export const metadata: Metadata = { title: "Inventory list status", robots: { index: false, follow: false } };

const { inventoryForms, inventorySubmissions, inventorySubmissionItems: items, equipment, departments } = schema;

export default async function InventoryStatusPage({ params }: PageProps<"/inventory-form/[token]/status/[key]">) {
  const { token, key } = await params;
  const [sub] = await db
    .select({
      id: inventorySubmissions.id,
      title: inventoryForms.title,
      office: departments.name,
      who: inventorySubmissions.submitterName,
      at: inventorySubmissions.createdAt,
    })
    .from(inventorySubmissions)
    .innerJoin(inventoryForms, eq(inventoryForms.id, inventorySubmissions.formId))
    .leftJoin(departments, eq(departments.id, inventorySubmissions.departmentId))
    .where(and(eq(inventoryForms.token, token), eq(inventorySubmissions.accessKey, key)))
    .limit(1);

  const rows = sub
    ? await db
        .select({ id: items.id, name: items.name, type: items.type, status: items.status, propertyNo: equipment.propertyNo })
        .from(items)
        .leftJoin(equipment, eq(equipment.id, items.equipmentId))
        .where(eq(items.submissionId, sub.id))
        .orderBy(asc(items.id))
    : [];
  const waiting = rows.filter((r) => r.status === "pending").length;

  return (
    <PublicShell>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:py-14">
        {!sub ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
            <SearchXIcon className="size-10 text-muted-foreground" aria-hidden />
            <h1 className="text-2xl font-bold">List not found</h1>
            <p className="text-muted-foreground">Check the status link you got after sending your list.</p>
          </div>
        ) : (
          <>
            <div>
              <span className="inline-flex rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-semibold text-brand-purple">
                MIS Office · {sub.title}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Your list&apos;s status</h1>
              <p className="mt-2 text-muted-foreground">
                Sent by {sub.who}
                {sub.office ? ` for ${sub.office}` : ""} on {sub.at.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" })}.{" "}
                {waiting > 0
                  ? `${waiting} of ${rows.length} item${rows.length === 1 ? " is" : "s are"} still waiting for MIS approval.`
                  : "MIS has checked every item."}
              </p>
            </div>
            <ul className="divide-y divide-border rounded-2xl bg-card shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.type}</p>
                  </div>
                  <Status status={r.status} propertyNo={r.propertyNo} />
                </li>
              ))}
            </ul>
            <a href={`/inventory-form/${token}`} className="self-start text-sm font-semibold text-primary hover:underline">
              ← Back to the form
            </a>
          </>
        )}
      </div>
    </PublicShell>
  );
}

function Status({ status, propertyNo }: { status: string; propertyNo: string | null }) {
  const pill = "inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-semibold sm:self-auto";
  if (status === "pending")
    return (
      <span className={`${pill} bg-amber-50 text-amber-700`}>
        <ClockIcon className="size-3.5" aria-hidden /> Waiting for MIS approval
      </span>
    );
  if (status === "rejected")
    return (
      <span className={`${pill} bg-red-50 text-red-700`}>
        <XCircleIcon className="size-3.5" aria-hidden /> Not approved
      </span>
    );
  return (
    <span className={`${pill} bg-emerald-50 text-emerald-700`}>
      <CheckCircle2Icon className="size-3.5" aria-hidden />
      {status === "added" ? `Approved — added${propertyNo ? ` as ${propertyNo}` : ""}` : `Approved — matched ${propertyNo ?? "an existing item"}`}
    </span>
  );
}
