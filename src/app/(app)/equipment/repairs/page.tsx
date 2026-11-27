import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { ArrowLeftIcon, SearchIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { REPAIR_STATUS, REPAIR_STATUS_LABELS, REPAIR_TYPES, cap, fmtPeso } from "@/lib/mis-tools";
import { staffOptions } from "@/lib/tool-queries";
import { PageHeader } from "@/components/page-header";
import { DeleteRepairButton, RepairDialog } from "@/components/equipment-forms";
import { NativeSelect } from "@/components/form-dialog";
import { RepairStatusBadge } from "@/components/tool-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Repair history" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function RepairsPage({ searchParams }: PageProps<"/equipment/repairs">) {
  const user = await requireUser(["technician", "admin"]);
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type);
  const status = one(sp.status);
  const { equipmentRepairs: r, equipment, tickets } = schema;

  const conds: SQL[] = [];
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(r.equipmentName, like), ilike(r.equipmentSerial, like), ilike(r.technicianName, like), ilike(r.issue, like))!);
  }
  if ((REPAIR_TYPES as readonly string[]).includes(type)) conds.push(eq(r.type, type as (typeof REPAIR_TYPES)[number]));
  if ((REPAIR_STATUS as readonly string[]).includes(status)) conds.push(eq(r.status, status as (typeof REPAIR_STATUS)[number]));

  const [rows, items, staff] = await Promise.all([
    db
      .select({ r, ticketCode: tickets.code })
      .from(r)
      .leftJoin(tickets, eq(r.ticketId, tickets.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(r.createdAt))
      .limit(500),
    db.select({ id: equipment.id, name: equipment.name }).from(equipment).orderBy(asc(equipment.name)),
    staffOptions(),
  ]);
  const total = rows.reduce((s, { r: x }) => s + Number(x.actualCost ?? 0), 0);

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 w-fit" asChild>
        <Link href="/equipment">
          <ArrowLeftIcon aria-hidden /> Back to inventory
        </Link>
      </Button>
      <PageHeader
        title="Repair history"
        description={`Every repair, service and inspection — ${rows.length} record${rows.length === 1 ? "" : "s"}, ${fmtPeso(total)} spent.`}
      >
        <RepairDialog equipmentList={items} staff={staff} />
      </PageHeader>

      <Card className="mb-4 py-4">
        <CardContent className="px-4">
          <form className="flex flex-col gap-2 md:flex-row md:items-center" action="/equipment/repairs">
            <div className="relative min-w-0 flex-1 md:min-w-64">
              <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input name="q" defaultValue={q} placeholder="Search equipment, serial, technician or issue" className="pl-9" />
            </div>
            <NativeSelect name="type" defaultValue={type} aria-label="Type of work" className="md:w-40">
              <option value="">Any work</option>
              {REPAIR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {cap(t)}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect name="status" defaultValue={status} aria-label="Status" className="md:w-40">
              <option value="">Any status</option>
              {REPAIR_STATUS.map((s) => (
                <option key={s} value={s}>
                  {REPAIR_STATUS_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Equipment</TableHead>
              <TableHead>Work</TableHead>
              <TableHead className="hidden md:table-cell">Technician</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Cost</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead className="pr-4 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {q || type || status ? "No records match these filters." : "No repairs logged yet."}
                </TableCell>
              </TableRow>
            )}
            {rows.map(({ r: x, ticketCode }) => (
              <TableRow key={x.id}>
                <TableCell className="max-w-56 pl-4">
                  {x.equipmentId ? (
                    <Link href={`/equipment/${x.equipmentId}`} className="font-medium text-primary hover:underline">
                      {x.equipmentName}
                    </Link>
                  ) : (
                    <span className="font-medium">{x.equipmentName}</span>
                  )}
                  <span className="block truncate text-xs text-muted-foreground">{x.issue ?? x.equipmentSerial ?? ""}</span>
                </TableCell>
                <TableCell>{cap(x.type)}</TableCell>
                <TableCell className="hidden md:table-cell">{x.technicianName}</TableCell>
                <TableCell>
                  <RepairStatusBadge status={x.status} />
                </TableCell>
                <TableCell className="hidden lg:table-cell">{fmtPeso(x.actualCost ?? x.costEstimate)}</TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{fmtDate(x.completedAt ?? x.startedAt ?? x.createdAt)}</TableCell>
                <TableCell className="pr-4 text-right whitespace-nowrap">
                  <RepairDialog equipmentList={items} staff={staff} repair={{ ...x, ticketCode }} />
                  {user.role === "admin" && <DeleteRepairButton id={x.id} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
