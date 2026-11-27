import type { Metadata } from "next";
import Link from "next/link";
import { count, desc, eq, sql } from "drizzle-orm";
import { ClipboardCheckIcon, PlusIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "ICT maintenance checklists" };

const STATUS = {
  draft: { label: "Draft", variant: "secondary" },
  completed: { label: "Completed", variant: "success" },
  reviewed: { label: "Reviewed", variant: "info" },
} as const;

export default async function ChecklistsPage() {
  await requireUser(["technician", "admin"]);
  const { ictChecklists: l, ictChecklistItems: i, departments } = schema;
  const rows = await db
    .select({
      id: l.id,
      department: l.department,
      office: departments.name,
      checkDate: l.checkDate,
      status: l.status,
      checkedByName: l.checkedByName,
      total: count(i.id),
      done: sql<number>`count(*) filter (where ${i.checked})`.mapWith(Number),
    })
    .from(l)
    .leftJoin(departments, eq(l.departmentId, departments.id))
    .leftJoin(i, eq(i.checklistId, l.id))
    .groupBy(l.id, departments.name)
    .orderBy(desc(l.checkDate), desc(l.id))
    .limit(300);

  return (
    <>
      <PageHeader title="ICT maintenance checklists" description="Form F-ADF-MIS-004 — one checklist per office visit.">
        <Button asChild>
          <Link href="/checklists/new">
            <PlusIcon aria-hidden /> New checklist
          </Link>
        </Button>
      </PageHeader>
      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Office</TableHead>
              <TableHead className="hidden sm:table-cell">Check date</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden pr-4 md:table-cell">Checked by</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                  <ClipboardCheckIcon className="mx-auto mb-2 size-8 opacity-50" aria-hidden />
                  No checklists yet. Start one on your next office visit.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="pl-4">
                  <Link href={`/checklists/${r.id}`} className="font-medium text-primary hover:underline">
                    {r.office ?? r.department}
                  </Link>
                  <span className="block text-xs text-muted-foreground">{r.department}</span>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{fmtDate(r.checkDate)}</TableCell>
                <TableCell>
                  {r.done} / {r.total}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
                </TableCell>
                <TableCell className="hidden pr-4 md:table-cell">{r.checkedByName}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
