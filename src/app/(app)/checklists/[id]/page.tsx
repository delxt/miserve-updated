import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeftIcon, PrinterIcon, Trash2Icon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { officeOptions } from "@/lib/tool-queries";
import { deleteChecklist } from "@/app/actions/checklists";
import { PageHeader } from "@/components/page-header";
import { ChecklistForm } from "@/components/checklist-form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "ICT checklist" };

export default async function ChecklistPage({ params }: PageProps<"/checklists/[id]">) {
  const user = await requireUser(["technician", "admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { ictChecklists: l, ictChecklistItems: i } = schema;
  const [[c], items, offices] = await Promise.all([
    db.select().from(l).where(eq(l.id, id)).limit(1),
    db.select().from(i).where(eq(i.checklistId, id)).orderBy(asc(i.sortOrder), asc(i.id)),
    officeOptions(),
  ]);
  if (!c) notFound();

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 w-fit" asChild>
        <Link href="/checklists">
          <ArrowLeftIcon aria-hidden /> Back to checklists
        </Link>
      </Button>
      <PageHeader
        title={`ICT checklist — ${c.department}`}
        description={`Checked by ${c.checkedByName} · last saved ${fmtDateTime(c.updatedAt)}`}
      >
        <Button variant="outline" asChild>
          <Link href={`/print/checklist/${c.id}`} target="_blank">
            <PrinterIcon aria-hidden /> Print form
          </Link>
        </Button>
        {user.role === "admin" && (
          <FormDialog
            danger
            title="Delete this checklist?"
            description="It will be removed for good."
            submitLabel="Delete checklist"
            action={deleteChecklist}
            trigger={
              <Button variant="destructive">
                <Trash2Icon aria-hidden /> Delete
              </Button>
            }
          >
            <input type="hidden" name="id" value={c.id} />
          </FormDialog>
        )}
      </PageHeader>
      <ChecklistForm
        key={c.updatedAt.toISOString()}
        offices={offices}
        data={{ ...c, items: items.map((x) => ({ section: x.section, text: x.text, checked: x.checked, remarks: x.remarks })) }}
      />
    </>
  );
}
