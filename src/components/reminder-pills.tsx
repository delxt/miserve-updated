import { CalendarClockIcon, HourglassIcon, MessageCircleWarningIcon } from "lucide-react";
import { manilaDay } from "@/lib/needed-date";
import { OPEN_STATUSES, type Status } from "@/lib/workflow";
import { cn } from "@/lib/utils";

const age = (from: Date, now: Date) => {
  const m = Math.max(0, Math.round((now.getTime() - from.getTime()) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} days`;
};

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00+08:00`).toLocaleDateString("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric" });

type Tone = "red" | "amber" | "muted";
const TONES: Record<Tone, string> = {
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-700",
  muted: "bg-muted text-muted-foreground",
};

function Pill({ tone, icon: Icon, children }: { tone: Tone; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone])}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

/** What needs attention on an open request: not taken / no action yet, an unanswered message, a date it's needed. */
export function ReminderPills({
  status,
  createdAt,
  assignedToId,
  responded,
  messageWaitingSince,
  neededOn,
  now = new Date(),
}: {
  status: Status;
  createdAt: Date;
  assignedToId: string | null;
  responded: boolean;
  messageWaitingSince: Date | null;
  neededOn: string | null;
  now?: Date;
}) {
  if (!OPEN_STATUSES.includes(status)) return null;
  const pills: React.ReactNode[] = [];
  const waitedH = (now.getTime() - createdAt.getTime()) / 3_600_000;
  if (!assignedToId && status === "pending")
    pills.push(
      <Pill key="take" tone={waitedH >= 24 ? "red" : "amber"} icon={HourglassIcon}>
        Not taken · {age(createdAt, now)}
      </Pill>,
    );
  else if (!responded)
    pills.push(
      <Pill key="act" tone={waitedH >= 24 ? "red" : "amber"} icon={HourglassIcon}>
        No action yet · {age(createdAt, now)}
      </Pill>,
    );
  if (messageWaitingSince)
    pills.push(
      <Pill key="msg" tone="red" icon={MessageCircleWarningIcon}>
        Message waiting · {age(messageWaitingSince, now)}
      </Pill>,
    );
  if (neededOn) {
    const today = manilaDay(now);
    const days = Math.round((Date.parse(neededOn) - Date.parse(today)) / 86_400_000);
    pills.push(
      <Pill key="day" tone={days <= 0 ? "red" : days === 1 ? "amber" : "muted"} icon={CalendarClockIcon}>
        {days < 0 ? `Date passed · ${shortDay(neededOn)}` : days === 0 ? "Needed today" : days === 1 ? "Needed tomorrow" : `Needed ${shortDay(neededOn)}`}
      </Pill>,
    );
  }
  return pills.length ? <span className="mt-1 flex flex-wrap gap-1">{pills}</span> : null;
}
