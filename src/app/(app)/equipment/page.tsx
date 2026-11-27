import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { DownloadIcon, HistoryIcon, PackageIcon, SearchIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { EquipmentDialog } from "@/components/equipment-forms";
import { NativeSelect } from "@/components/form-dialog";
import { EquipmentStatusBadge } from "@/components/tool-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EQUIPMENT_STATUS, EQUIPMENT_STATUS_LABELS, EQUIPMENT_TYPES, fmtPeso } from "@/lib/mis-tools";
import { equipmentFilter, officeOptions, peopleOptions } from "@/lib/tool-queries";

export const metadata: Metadata = { title: "Equipment inventory" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function EquipmentPage({ searchParams }: PageProps<"/equipment">) {
  await requireUser(["technician", "admin"]);
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type);
  const status = one(sp.status);
  const office = Number(one(sp.office)) || 0;
  const { equipment, departments } = schema;


  const [rows, offices, people] = await Promise.all([
    db
      .select({ item: equipment, office: departments.name })
      .from(equipment)
      .leftJoin(departments, eq(equipment.departmentId, departments.id))
      .where(equipmentFilter({ q, type, status, office }))
      .orderBy(asc(equipment.name))
      .limit(500),
    officeOptions(),
    peopleOptions(),
  ]);
  const exportQs = new URLSearchParams({ q, type, status, office: office ? String(office) : "" }).toString();

  return (
    <>
      <PageHeader title="Equipment inventory" description="Every MIS-tracked item, who holds it, and its repair history.">
        <Button variant="outline" asChild>
          <Link href="/equipment/repairs">
            <HistoryIcon aria-hidden /> Repair history
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <a href={`/api/equipment/export?${exportQs}`}>
            <DownloadIcon aria-hidden /> Export CSV
          </a>
        </Button>
        <EquipmentDialog departments={offices} people={people} />
      </PageHeader>

      <Card className="mb-4 py-4">
        <CardContent className="px-4">
          <form className="flex flex-col gap-2 md:flex-row md:items-center" action="/equipment">
            <div className="relative min-w-0 flex-1 md:min-w-64">
              <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input name="q" defaultValue={q} placeholder="Search name, serial, property no. or holder" className="pl-9" />
            </div>
            <NativeSelect name="type" defaultValue={type} aria-label="Type" className="md:w-40">
              <option value="">Any type</option>
              {EQUIPMENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
            <NativeSelect name="status" defaultValue={status} aria-label="Status" className="md:w-36">
              <option value="">Any status</option>
              {EQUIPMENT_STATUS.map((s) => (
                <option key={s} value={s}>
                  {EQUIPMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect name="office" defaultValue={office || ""} aria-label="Office" className="md:w-56">
              <option value="">Any office</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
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
              <TableHead className="hidden md:table-cell">Office owner</TableHead>
              <TableHead className="hidden lg:table-cell">Current holder</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden xl:table-cell">Location</TableHead>
              <TableHead className="hidden pr-4 text-right sm:table-cell">Cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  <PackageIcon className="mx-auto mb-2 size-8 opacity-50" aria-hidden />
                  {q || type || status || office ? "No equipment matches these filters." : "No equipment yet. Add the first item."}
                </TableCell>
              </TableRow>
            )}
            {rows.map(({ item, office: officeName }) => (
              <TableRow key={item.id}>
                <TableCell className="pl-4">
                  <Link href={`/equipment/${item.id}`} className="font-medium text-primary hover:underline">
                    {item.name}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {[item.type, item.propertyNo, item.serialNo].filter(Boolean).join(" · ")}
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell">{officeName ?? "—"}</TableCell>
                <TableCell className="hidden lg:table-cell">{item.holderName || <span className="text-muted-foreground">In storage</span>}</TableCell>
                <TableCell>
                  <EquipmentStatusBadge status={item.status} />
                </TableCell>
                <TableCell className="hidden xl:table-cell">{item.location ?? "—"}</TableCell>
                <TableCell className="hidden pr-4 text-right sm:table-cell">{fmtPeso(item.purchaseCost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {rows.length === 500 && <p className="mt-3 text-sm text-muted-foreground">Showing the first 500 items. Narrow the search to see others.</p>}
    </>
  );
}
