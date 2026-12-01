import type { Metadata } from "next";
import Link from "next/link";
import { asc, count, desc, eq, sql } from "drizzle-orm";
import {
  BoxesIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClipboardListIcon,
  DownloadIcon,
  HistoryIcon,
  LaptopIcon,
  MonitorIcon,
  MouseIcon,
  PackageIcon,
  PrinterIcon,
  RouterIcon,
  ServerIcon,
  UserRoundIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { EquipmentDialog } from "@/components/equipment-forms";
import { InventoryFilters } from "@/components/inventory-filters";
import { PasteImport, QuickAdd } from "@/components/inventory-tools";
import { EquipmentStatusBadge } from "@/components/tool-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fmtPeso } from "@/lib/mis-tools";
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
  const link = (over: { type?: string; status?: string }) => {
    const p = new URLSearchParams();
    const t = over.type ?? type;
    const s = over.status ?? status;
    if (q) p.set("q", q);
    if (t) p.set("type", t);
    if (s) p.set("status", s);
    if (office) p.set("office", String(office));
    const str = p.toString();
    return `/equipment${str ? `?${str}` : ""}`;
  };
  const filtered = !!(q || type || status || office);
  const tiles = [
    { icon: BoxesIcon, label: "All items", value: stats.total, sub: stats.value ? `${fmtPeso(stats.value)} total` : "in the inventory", href: link({ status: "" }), on: !status },
    { icon: CheckCircle2Icon, label: "Working", value: stats.active, sub: "active", href: link({ status: "active" }), on: status === "active" },
    { icon: WrenchIcon, label: "In repair", value: stats.repair, sub: "being fixed", href: link({ status: "in_repair" }), on: status === "in_repair" },
    { icon: UserRoundIcon, label: "With a holder", value: stats.held, sub: "M.R. to a person", href: null, on: false },
  ];

  return (
    <>
      <PageHeader title="Inventory" description="Every ICT item the MIS office tracks: where it is and who holds it.">
        <Button variant="outline" asChild>
          <Link href="/equipment/forms">
            <ClipboardListIcon aria-hidden /> Office forms
            {toReview.n > 0 && <span className="rounded-full bg-brand-gold px-1.5 text-xs font-bold text-brand-midnight">{toReview.n}</span>}
          </Link>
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((c) => {
          const body = (
            <>
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg",
                  c.on ? "bg-brand-purple text-white" : "bg-brand-purple-soft text-brand-purple",
                )}
              >
                <c.icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-2xl leading-tight font-bold">{c.value}</p>
                <p className="truncate text-xs font-semibold">{c.label}</p>
                <p className="hidden truncate text-xs text-muted-foreground sm:block">{c.sub}</p>
              </div>
            </>
          );
          const cls = cn(
            "flex items-center gap-3 rounded-xl bg-card p-3 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:p-4",
            c.on && "ring-2 ring-brand-purple",
          );
          return c.href ? (
            <Link key={c.label} href={c.href} aria-current={c.on ? "true" : undefined} className={cn(cls, "transition-shadow hover:ring-brand-purple-300")}>
              {body}
            </Link>
          ) : (
            <div key={c.label} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
      <p className="mt-2 mb-4 text-right text-xs">
        <Link href="/equipment/repairs" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
          <HistoryIcon className="size-3.5" aria-hidden /> Repair history
        </Link>
      </p>

      <Card className="mb-4 py-4">
        <CardContent className="px-4">
          <QuickAdd offices={offices} />
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <InventoryFilters q={q} type={type} status={status} office={office} offices={offices} />
          {types.length > 0 && (
            <nav aria-label="Filter by type" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {[{ type: "", n: stats.total }, ...types].map((t) => {
                const on = (t.type || "") === type;
                const Icon = TYPE_ICON[t.type] ?? PackageIcon;
                return (
                  <Link
                    key={t.type || "all"}
                    href={link({ type: t.type })}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                      on
                        ? "border-brand-purple bg-brand-purple-soft text-brand-purple"
                        : "border-border text-muted-foreground hover:border-brand-purple-300 hover:text-foreground",
                    )}
                  >
                    {t.type && <Icon className="size-3.5" aria-hidden />}
                    {t.type || "All types"}
                    <span className={cn("rounded-full px-1.5 text-xs", on ? "bg-brand-purple text-white" : "bg-muted")}>{t.n}</span>
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">
              {filtered ? "Found" : "Showing"} <strong className="text-foreground">{rows.length}</strong> item{rows.length === 1 ? "" : "s"}
              {rows.length === 500 ? " (newest 500)" : ""}
            </p>
            <a href={`/api/equipment/export?${exportQs}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <DownloadIcon className="size-4" aria-hidden /> Export{filtered ? " these" : ""}
            </a>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-sm text-muted-foreground">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
              <PackageIcon className="size-6" aria-hidden />
            </span>
            {filtered ? (
              <>
                <p className="font-semibold text-foreground">No items match.</p>
                <Link href="/equipment" className="font-semibold text-brand-purple hover:underline">
                  Clear the filters
                </Link>
              </>
            ) : (
              <>
                <p className="font-semibold text-foreground">Nothing here yet.</p>
                <p>Type a name in Quick add above, paste a list from Excel, or send office forms.</p>
              </>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map(({ item, office: officeName }) => {
              const Icon = TYPE_ICON[item.type] ?? PackageIcon;
              const where = item.location || officeName;
              return (
                <li key={item.id} className="relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                  {item.photoPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/media/${item.photoPath}`} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-muted object-cover" />
                  ) : (
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
                      <Icon className="size-5" aria-hidden />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/equipment/${item.id}`} className="truncate font-semibold text-foreground after:absolute after:inset-0 hover:text-primary">
                        {item.name}
                      </Link>
                      {item.propertyNo && <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{item.propertyNo}</span>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {[item.type, where].filter(Boolean).join(" · ")}
                      {item.holderName && <span className="lg:hidden"> · with {item.holderName}</span>}
                    </p>
                  </div>
                  <div className="hidden w-48 shrink-0 items-center gap-2 lg:flex">
                    {item.holderName ? (
                      <>
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-gold-soft text-[11px] font-bold text-brand-midnight">
                          {initials(item.holderName)}
                        </span>
                        <span className="truncate text-sm">{item.holderName}</span>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">No holder</span>
                    )}
                  </div>
                  <div className="hidden w-28 shrink-0 text-right text-sm text-muted-foreground xl:block">{item.purchaseCost ? fmtPeso(item.purchaseCost) : ""}</div>
                  <div className="shrink-0">
                    <EquipmentStatusBadge status={item.status} />
                  </div>
                  <ChevronRightIcon className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

const TYPE_ICON: Record<string, LucideIcon> = {
  Laptop: LaptopIcon,
  Desktop: MonitorIcon,
  Printer: PrinterIcon,
  Server: ServerIcon,
  "Network Device": RouterIcon,
  Peripheral: MouseIcon,
};

function initials(name: string) {
  return name
    .replace(/^(dr|prof|engr|mr|ms|mrs|atty)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
