import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { ArrowLeftIcon, ClipboardListIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { CopyLink, FormActiveSwitch, NewInventoryFormDialog } from "@/components/inventory-form-controls";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Inventory forms" };

export default async function InventoryFormsPage() {
  await requireUser(["technician", "admin"]);
  const { inventoryForms: f, inventorySubmissions: s, inventorySubmissionItems: i } = schema;
  const rows = await db
    .select({
      id: f.id,
      title: f.title,
      token: f.token,
      active: f.active,
      createdAt: f.createdAt,
      offices: sql<number>`count(distinct ${s.departmentId})`.mapWith(Number),
      items: sql<number>`count(${i.id})`.mapWith(Number),
      pending: sql<number>`count(${i.id}) filter (where ${i.status} = 'pending')`.mapWith(Number),
    })
    .from(f)
    .leftJoin(s, eq(s.formId, f.id))
    .leftJoin(i, eq(i.submissionId, s.id))
    .groupBy(f.id)
    .orderBy(desc(f.createdAt));

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 w-fit" asChild>
        <Link href="/equipment">
          <ArrowLeftIcon aria-hidden /> Back to inventory
        </Link>
      </Button>
      <PageHeader
        title="Inventory forms"
        description="Send each office a link. They list the ICT items they hold, with photos, and you add them to the inventory."
      >
        <NewInventoryFormDialog />
      </PageHeader>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <ClipboardListIcon className="size-10 text-brand-purple" aria-hidden />
          <p className="text-lg font-semibold">No forms yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Create one, for example “ICT Inventory 2026”. You’ll get a link for each office to send by Messenger or email.
          </p>
          <NewInventoryFormDialog />
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/equipment/forms/${r.id}`} className="text-lg font-bold text-foreground hover:text-brand-purple hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">Created {fmtDate(r.createdAt)}</p>
                </div>
                <FormActiveSwitch id={r.id} active={r.active} />
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  ["Offices sent", r.offices],
                  ["Items listed", r.items],
                  ["Waiting for approval", r.pending],
                ].map(([k, v]) => (
                  <div key={k} className={`rounded-lg p-3 ${k === "Waiting for approval" && Number(v) > 0 ? "bg-brand-gold-soft" : "bg-muted/60"}`}>
                    <dd className="text-2xl font-bold">{v}</dd>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" asChild>
                  <Link href={`/equipment/forms/${r.id}`}>Office links &amp; review</Link>
                </Button>
                <CopyLink path={`/inventory-form/${r.token}`} label="Copy general link" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
