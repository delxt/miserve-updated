import { Badge } from "@/components/ui/badge";
import { PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from "@/lib/workflow";

// Soft-tint pills: brand = in the MIS queue, amber = waiting, green = done, red = stopped.
const STATUS_VARIANT = {
  pending: "warning",
  assigned: "default",
  in_progress: "info",
  on_hold: "warning",
  resolved: "success",
  closed: "secondary",
  cancelled: "destructive",
} as const satisfies Record<Status, string>;

const PRIORITY_VARIANT = {
  low: "secondary",
  normal: "secondary",
  high: "warning",
  urgent: "destructive",
} as const satisfies Record<Priority, string>;

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} className={className}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <Badge variant={PRIORITY_VARIANT[priority]} className={className}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}
