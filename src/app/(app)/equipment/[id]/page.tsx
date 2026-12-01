import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowLeftIcon, ImageIcon, TagIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { cap, fmtPeso } from "@/lib/mis-tools";
import { officeOptions, peopleOptions, staffOptions } from "@/lib/tool-queries";
import { DeleteEquipmentButton, DeleteRepairButton, EquipmentDialog, RepairDialog } from "@/components/equipment-forms";
import { EquipmentStatusBadge, RepairStatusBadge } from "@/components/tool-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Inventory item" };

export default async function EquipmentDetailPage({ params }: PageProps<"/equipment/[id]">) {
  const user = await requireUser(["technician", "admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { equipment, departments, equipmentRepairs, tickets } = schema;
  const [row] = await db
    .select({ item: equipment, office: departments.name })
    .from(equipment)
    .leftJoin(departments, eq(equipment.departmentId, departments.id))
    .where(eq(equipment.id, id))
    .limit(1);
  if (!row) notFound();
  const item = row.item;

  const [repairs, offices, people, staff] = await Promise.all([
    db
      .select({ r: equipmentRepairs, ticketCode: tickets.code })
      .from(equipmentRepairs)
      .leftJoin(tickets, eq(equipmentRepairs.ticketId, tickets.id))
      .where(eq(equipmentRepairs.equipmentId, id))
      .orderBy(desc(equipmentRepairs.createdAt)),
    officeOptions(),
    peopleOptions(),
    staffOptions(),
  ]);
  const totalCost = repairs.reduce((s, { r }) => s + Number(r.actualCost ?? 0), 0);

  const details: [string, React.ReactNode][] = [
    ["Type", item.type],
    ["Model", item.model],
    ["Serial number", item.serialNo],
    ["Property number", item.propertyNo],
    ["Office owner", row.office],
    ["Current holder", item.holderName || "In storage"],
    ["Released (M.R.)", item.releasedAt ? fmtDateTime(item.releasedAt) : null],
    ["Expected return", item.expectedReturnAt ? fmtDateTime(item.expectedReturnAt) : null],
    ["Location", item.location || row.office],
    ["Fund cluster", item.fundCluster],
    ["Purchase date", item.purchaseDate ? fmtDate(item.purchaseDate) : null],
    ["Purchase cost", item.purchaseCost ? fmtPeso(item.purchaseCost) : null],
    ["Current value", item.currentValue ? fmtPeso(item.currentValue) : null],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/equipment">
            <ArrowLeftIcon aria-hidden /> Back to inventory
          </Link>
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold sm:text-3xl">{item.name}</h1>
              <EquipmentStatusBadge status={item.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{[item.type, item.propertyNo].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/print/equipment/${item.id}`} target="_blank">
                <TagIcon aria-hidden /> Print sticker
              </Link>
            </Button>
            <EquipmentDialog item={item} departments={offices} people={people} copy />
            <EquipmentDialog item={item} departments={offices} people={people} />
            {user.role === "admin" && <DeleteEquipmentButton id={item.id} name={item.name} />}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardContent className="flex flex-col gap-4">
            {item.photoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/media/${item.photoPath}`} alt={item.name} className="aspect-[4/3] w-full rounded-lg object-cover" />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-lg bg-muted text-sm text-muted-foreground">
                <ImageIcon className="size-8 opacity-50" aria-hidden /> No photo yet
              </div>
            )}
            <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 text-sm">
              {details.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 break-words">{v || "—"}</dd>
                </div>
              ))}
            </dl>
            {(item.description || item.notes) && (
              <div className="flex flex-col gap-2 border-t pt-4 text-sm">
                {item.description && <p className="whitespace-pre-wrap">{item.description}</p>}
                {item.notes && <p className="whitespace-pre-wrap text-muted-foreground">{item.notes}</p>}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Repair history</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {repairs.length} record{repairs.length === 1 ? "" : "s"} · {fmtPeso(totalCost)} spent
              </p>
            </div>
            <RepairDialog equipmentId={item.id} staff={staff} />
          </CardHeader>
          <CardContent>
            {repairs.length === 0 ? (
              <p className="rounded-lg bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">
                No repairs yet. Log one when this item is serviced.
              </p>
            ) : (
              <ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {repairs.map(({ r, ticketCode }) => (
                  <li key={r.id} className="flex flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{cap(r.type)}</span>
                        <RepairStatusBadge status={r.status} />
                      </div>
                      <div className="flex items-center gap-1">
                        <RepairDialog
                          equipmentId={item.id}
                          staff={staff}
                          repair={{ ...r, ticketCode }}
                        />
                        {user.role === "admin" && <DeleteRepairButton id={r.id} />}
                      </div>
                    </div>
                    {r.issue && <p className="text-sm whitespace-pre-wrap">{r.issue}</p>}
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Technician</dt>
                        <dd className="font-medium">{r.technicianName}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Cost</dt>
                        <dd className="font-medium">{fmtPeso(r.actualCost ?? r.costEstimate)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">{r.completedAt ? "Completed" : "Logged"}</dt>
                        <dd className="font-medium">{fmtDate(r.completedAt ?? r.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Ticket</dt>
                        <dd className="font-medium">
                          {ticketCode ? (
                            <Link href={`/requests/${ticketCode}`} className="text-primary hover:underline">
                              {ticketCode}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                    </dl>
                    {r.partsReplaced && (
                      <p className="text-xs">
                        <span className="text-muted-foreground">Parts replaced:</span> {r.partsReplaced}
                      </p>
                    )}
                    {r.notes && <p className="text-xs whitespace-pre-wrap text-muted-foreground">{r.notes}</p>}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
