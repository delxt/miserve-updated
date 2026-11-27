import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { CHECKLIST_SECTIONS, manilaToday } from "@/lib/mis-tools";
import { officeOptions } from "@/lib/tool-queries";
import { PageHeader } from "@/components/page-header";
import { ChecklistForm } from "@/components/checklist-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "New ICT checklist" };

export default async function NewChecklistPage() {
  await requireUser(["technician", "admin"]);
  const offices = await officeOptions();
  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 w-fit" asChild>
        <Link href="/checklists">
          <ArrowLeftIcon aria-hidden /> Back to checklists
        </Link>
      </Button>
      <PageHeader title="New ICT maintenance checklist" description="Tick each task as you finish it. You can save a draft and come back." />
      <ChecklistForm
        offices={offices}
        data={{
          department: "",
          departmentId: null,
          propertyNo: null,
          fundCluster: null,
          checkDate: manilaToday(),
          status: "draft",
          notes: null,
          items: CHECKLIST_SECTIONS.flatMap((s) =>
            s.items.map((text) => ({ section: s.key, text, checked: false, remarks: null })),
          ),
        }}
      />
    </>
  );
}
