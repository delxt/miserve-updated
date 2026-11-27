import { Badge } from "@/components/ui/badge";
import {
  EQUIPMENT_STATUS_LABELS,
  REPAIR_STATUS_LABELS,
  type EquipmentStatus,
  type RepairStatus,
} from "@/lib/mis-tools";

const EQUIPMENT_VARIANT = { active: "success", inactive: "secondary", in_repair: "warning", retired: "destructive" } as const;
const REPAIR_VARIANT = { pending: "warning", in_progress: "info", completed: "success", on_hold: "secondary" } as const;

export function EquipmentStatusBadge({ status }: { status: EquipmentStatus }) {
  return <Badge variant={EQUIPMENT_VARIANT[status]}>{EQUIPMENT_STATUS_LABELS[status]}</Badge>;
}

export function RepairStatusBadge({ status }: { status: RepairStatus }) {
  return <Badge variant={REPAIR_VARIANT[status]}>{REPAIR_STATUS_LABELS[status]}</Badge>;
}

