import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Status } from "@/lib/workflow";

const STEPS = ["Received", "Assigned", "In progress", "Resolved", "Closed"] as const;

function reached(status: Status, assigned: boolean) {
  switch (status) {
    case "pending":
      return assigned ? 1 : 0;
    case "assigned":
      return 1;
    case "in_progress":
    case "on_hold":
      return 2;
    case "resolved":
      return 3;
    case "closed":
      return 4;
    default:
      return 0;
  }
}

/** Simple progress tracker so people can see where their request is. */
export function StatusSteps({ status, assigned }: { status: Status; assigned: boolean }) {
  if (status === "cancelled") {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">This request was cancelled.</p>;
  }
  const at = reached(status, assigned);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Request progress">
      {STEPS.map((label, i) => {
        const done = i <= at;
        return (
          <li key={label} className="flex flex-col items-center gap-1.5 text-center">
            <div className="flex w-full items-center">
              <span className={cn("h-px flex-1", i === 0 ? "invisible" : done ? "bg-brand-purple" : "bg-border")} />
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                  done ? "border-brand-purple bg-brand-purple text-white" : "border border-border bg-card text-muted-foreground",
                  i === at && "ring-4 ring-brand-purple-soft",
                )}
                aria-current={i === at ? "step" : undefined}
              >
                {done ? <CheckIcon className="size-4" aria-hidden /> : i + 1}
              </span>
              <span
                className={cn("h-px flex-1", i === STEPS.length - 1 ? "invisible" : i < at ? "bg-brand-purple" : "bg-border")}
              />
            </div>
            <span className={cn("text-[11px] leading-tight font-semibold sm:text-xs", done ? "text-foreground" : "text-muted-foreground")}>
              {label}
              {i === 2 && status === "on_hold" ? " (on hold)" : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
