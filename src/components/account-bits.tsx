import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Avatar + name + email cell (Watermelon table-15 pattern). */
export function PersonCell({ name, email, sub }: { name: string; email?: string | null; sub?: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className="size-9 shrink-0">
        <AvatarFallback className="bg-brand-purple-soft text-xs font-semibold text-brand-purple">{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{name}</p>
        {(email || sub) && (
          <p className="truncate text-xs text-muted-foreground">{[email, sub].filter(Boolean).join(" · ")}</p>
        )}
      </div>
    </div>
  );
}

const TONE = {
  success: "border-emerald-600/20 bg-emerald-50 text-emerald-700",
  danger: "border-red-600/20 bg-red-50 text-red-700",
  warning: "border-amber-600/20 bg-amber-50 text-amber-700",
  brand: "border-brand-purple/20 bg-brand-purple-soft text-brand-purple",
  muted: "border-border bg-muted text-muted-foreground",
} as const;
const DOT = {
  success: "bg-emerald-500",
  danger: "bg-red-500",
  warning: "bg-amber-500",
  brand: "bg-brand-purple",
  muted: "bg-muted-foreground/60",
} as const;

/** Bordered status pill with a dot (Watermelon table-13 pattern). */
export function StatusPill({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[tone])}>
      <span className={cn("size-1.5 rounded-full", DOT[tone])} aria-hidden />
      {children}
    </span>
  );
}

/** Small stat tile used above account lists. */
export function StatTile({ label, value, icon: Icon }: { label: string; value: number; icon: React.ElementType }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold text-foreground">{value}</p>
      </div>
      <span className="flex size-10 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
        <Icon className="size-5" aria-hidden />
      </span>
    </div>
  );
}

/** Header row look shared by the account tables. */
export const tableHeadRow = "bg-muted/50 hover:bg-muted/50";
