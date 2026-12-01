import type { Metadata } from "next";
import Link from "next/link";
import { asc, count, desc, eq, sql } from "drizzle-orm";
import {
  BoxesIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  DownloadIcon,
  HistoryIcon,
  PackageIcon,
  SearchIcon,
  UserRoundIcon,
  WrenchIcon,
} from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { EquipmentDialog } from "@/components/equipment-forms";
import { NativeSelect } from "@/components/form-dialog";
import { PasteImport, QuickAdd } from "@/components/inventory-tools";
import { EquipmentStatusBadge } from "@/components/tool-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EQUIPMENT_STATUS, EQUIPMENT_STATUS_LABELS, fmtPeso } from "@/lib/mis-tools";
import { equipmentFilter, officeOptions, peopleOptions } from "@/lib/tool-queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function InventoryPage({ searchParams }: PageProps<"/equipment">) {
  await requireUser(["technician", "admin"]);
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type);
  const status = one(sp.status);
  const office = Number(one(sp.office)) || 0;
  const { equipment, departments } = schema;

  const [rows, offices, people, [stats], types, [toReview]] = await Promise.all([
    db
      .select({ item: equipment, office: departments.name })
      .from(equipment)
      .leftJoin(departments, eq(equipment.departmentId, departments.id))
      .where(equipmentFilter({ q, type, status, office }))
      .orderBy(desc(equipment.createdAt), asc(equipment.name))
      .limit(500),
    officeOptions(),
    peopleOptions(),
    db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${equipment.status} = 'active')`.mapWith(Number),
        repair: sql<number>`count(*) filter (where ${equipment.status} = 'in_repair')`.mapWith(Number),
        held: sql<number>`count(*) filter (where ${equipment.holderName} is not null and ${equipment.holderName} <> '')`.mapWith(Number),
        value: sql<string | null>`sum(${equipment.purchaseCost})`,
      })
      .from(equipment),
    db.select({ type: equipment.type, n: count() }).from(equipment).groupBy(equipment.type).orderBy(desc(count())),
    db
      .select({ n: count() })
      .from(schema.inventorySubmissionItems)
      .where(eq(schema.inventorySubmissionItems.status, "pending")),
  ]);
  const exportQs = new URLSearchParams({ q, type, status, office: office ? String(office) : "" }).toString();
  const link = (t: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (t) p.set("type", t);
    if (status) p.set("status", status);
    if (office) p.set("office", String(office));
    const s = p.toString();
    return `/equipment${s ? `?${s}` : ""}`;
  };
  const filtered = !!(q || type || status || office);

  return (
    <>
      <PageHeader title="Inventory" description="Every ICT item the MIS office tracks: where it is, who holds it, and its repairs.">
        <Button variant="outline" asChild>
          <Link href="/equipment/forms">
            <ClipboardListIcon aria-hidden /> Office forms
            {toReview.n > 0 && (
              <span className="rounded-full bg-brand-gold px-1.5 text-xs font-bold text-brand-midnight">{toReview.n} new</span>
            )}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/equipment/repairs">
            <HistoryIcon aria-hidden /> Repair history
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <a href={`/api/equipment/export?${exportQs}`}>
            <DownloadIcon aria-hidden /> Export
          </a>
        </Button>
        <PasteImport offices={offices} />
        <EquipmentDialog departments={offices} people={people} />
      </PageHeader>

      {toReview.n > 0 && (
        <Link
          href="/equipment/forms"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-gold-soft px-4 py-3 text-sm text-brand-midnight transition-colors hover:bg-brand-gold-soft/70"
        >
          <span>
            <strong>
              {toReview.n} item{toReview.n === 1 ? "" : "s"}
            </strong>{" "}
            from offices {toReview.n === 1 ? "is" : "are"} waiting for your approval.
          </span>
          <span className="font-semibold text-brand-purple">Review →</span>
        </Link>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: BoxesIcon, label: "Items", value: String(stats.total), sub: stats.value ? `${fmtPeso(stats.value)} total cost` : "in the inventory" },
          { icon: CheckCircle2Icon, label: "Serviceable", value: String(stats.active), sub: "active items" },
          { icon: WrenchIcon, label: "In repair", value: String(stats.repair), sub: "being fixed" },
          { icon: UserRoundIcon, label: "Borrowed", value: String(stats.held), sub: "with a holder (M.R.)" },
        ].map((c) => (
          <div key={c.label} className="flex items-center justify-between gap-3 rounded-xl bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{c.label}</p>
              <p className="text-2xl font-bold">{c.value}</p>
              <p className="truncate text-xs text-muted-foreground">{c.sub}</p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
              <c.icon className="size-5" aria-hidden />
            </span>
          </div>
        ))}
      </div>

      <Card className="mb-4 border-2 border-dashed border-brand-gold/60 py-4 shadow-none">
        <CardContent className="px-4">
          <QuickAdd offices={offices} />
        </CardContent>
      </Card>

      <Card className="mb-4 py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <form className="flex flex-col gap-2 md:flex-row md:items-center" action="/equipment">
            {type && <input type="hidden" name="type" value={type} />}
            <div className="relative min-w-0 flex-1 md:min-w-64">
              <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input name="q" defaultValue={q} placeholder="Search name, serial, property no. or holder" className="pl-9" />
            </div>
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
              Search
            </Button>
          </form>
          {types.length > 0 && (
            <nav aria-label="Filter by type" className="flex flex-wrap gap-2">
              {[{ type: "", n: stats.total }, ...types].map((t) => {
                const on = (t.type || "") === type;
                return (
                  <Link
                    key={t.type || "all"}
                    href={link(t.type)}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                      on
                        ? "border-brand-purple bg-brand-purple-soft text-brand-purple"
                        : "border-border text-muted-foreground hover:border-brand-purple-300 hover:text-foreground",
                    )}
                  >
                    {t.type || "All"}
                    <span className={cn("rounded-full px-1.5 text-xs", on ? "bg-brand-purple text-white" : "bg-muted")}>{t.n}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="pl-4">Item</TableHead>
              <TableHead className="hidden md:table-cell">Office</TableHead>
              <TableHead className="hidden lg:table-cell">Holder</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden xl:table-cell">Location</TableHead>
              <TableHead className="hidden pr-4 text-right sm:table-cell">Cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-14 text-center text-muted-foreground">
                  <PackageIcon className="mx-auto mb-2 size-8 opacity-50" aria-hidden />
                  {filtered ? (
                    <>
                      No items match.{" "}
                      <Link href="/equipment" className="font-semibold text-brand-purple hover:underline">
                        Show all
                      </Link>
                    </>
                  ) : (
                    "Nothing here yet. Use Quick add above, or paste a list from Excel."
                  )}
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
                <TableCell className="hidden xl:table-cell">{item.location || officeName || "—"}</TableCell>
                <TableCell className="hidden pr-4 text-right sm:table-cell">{fmtPeso(item.purchaseCost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {rows.length === 500 && <p className="mt-3 text-sm text-muted-foreground">Showing the newest 500 items. Search to find others.</p>}
    </>
  );
}
