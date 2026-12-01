import { cn } from "@/lib/utils";
import { Seal } from "./landing/seal";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 font-semibold", className)}>
      <Seal size={32} />
      <span className="leading-tight text-[var(--sb-fg,var(--foreground))]">
        MIServe
        <span className="block text-[11px] font-normal text-[var(--sb-muted,var(--muted-foreground))]">BISU Candijay</span>
      </span>
    </span>
  );
}
