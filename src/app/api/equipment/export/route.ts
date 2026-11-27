import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { csvEscape } from "@/lib/report-range";
import { EQUIPMENT_STATUS_LABELS, manilaToday } from "@/lib/mis-tools";
import { equipmentFilter } from "@/lib/tool-queries";
import { isStaff } from "@/lib/workflow";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const { equipment: e, departments } = schema;
  const rows = await db
    .select({ e, office: departments.name })
    .from(e)
    .leftJoin(departments, eq(e.departmentId, departments.id))
    .where(
      equipmentFilter({
        q: sp.get("q")?.trim() || undefined,
        type: sp.get("type") || undefined,
        status: sp.get("status") || undefined,
        office: Number(sp.get("office")) || undefined,
      }),
    )
    .orderBy(asc(e.name));

  const header = [
    "Name", "Type", "Model", "Serial no.", "Property no.", "Office owner", "Current holder", "Released",
    "Expected return", "Status", "Location", "Fund cluster", "Purchase date", "Purchase cost", "Current value",
    "Description", "Notes",
  ];
  const lines = [header.join(",")];
  for (const { e: x, office } of rows) {
    lines.push(
      [
        x.name, x.type, x.model, x.serialNo, x.propertyNo, office, x.holderName, x.releasedAt?.toISOString(),
        x.expectedReturnAt?.toISOString(), EQUIPMENT_STATUS_LABELS[x.status], x.location, x.fundCluster,
        x.purchaseDate, x.purchaseCost, x.currentValue, x.description, x.notes,
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="miserve-equipment-${manilaToday()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
