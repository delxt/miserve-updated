import Image from "next/image";
import { publicFileExists } from "@/lib/public-content";
import { cn } from "@/lib/utils";

/**
 * The BISU seal. Put the official logo at public/bisu-logo.png; until then a plain
 * placeholder is shown (we don't redraw the university seal).
 */
export function Seal({ size, className, priority }: { size: number; className?: string; priority?: boolean }) {
  if (publicFileExists("bisu-logo.png")) {
    return (
      <Image
        src="/bisu-logo.png"
        alt="Bohol Island State University seal"
        width={size}
        height={size}
        priority={priority}
        className={cn("rounded-full", className)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label="BISU logo placeholder"
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border-[3px] border-brand-gold bg-brand-purple font-bold text-brand-gold",
        className,
      )}
    >
      <span style={{ fontSize: Math.max(8, size * 0.22) }}>BISU</span>
    </span>
  );
}
