"use client";

import { Suspense, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CheckIcon, ExternalLinkIcon, PaletteIcon, RotateCcwIcon } from "lucide-react";
import { toast } from "sonner";
import { saveSidebarColor } from "@/app/actions/profile";
import { SidebarNav, type NavBadges } from "@/components/app-nav";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SIDEBAR_PRESETS, isHexColor, sidebarFg, sidebarVars } from "@/lib/sidebar-theme";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/workflow";

/**
 * The desktop sidebar. Each user can pick its color (presets or any custom color);
 * it changes right away and is saved to their account.
 */
export function SidebarFrame({
  role,
  badges,
  initialColor,
  logo,
}: {
  role: Role;
  badges?: NavBadges;
  initialColor: string | null;
  /** Rendered on the server (the seal checks for the logo file). */
  logo: React.ReactNode;
}) {
  const [color, setColor] = useState<string | null>(initialColor);
  const saved = useRef(initialColor);
  const [, start] = useTransition();

  const save = (next: string | null) => {
    setColor(next);
    if (next === saved.current) return;
    start(async () => {
      const res = await saveSidebarColor(next);
      if (res?.error) toast.error(res.error);
      else saved.current = next;
    });
  };

  return (
    <aside
      style={{ ...sidebarVars(color), backgroundColor: color ?? undefined }}
      className="hidden w-64 shrink-0 flex-col rounded-3xl bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] transition-colors duration-300 lg:flex"
    >
      <Link href="/dashboard" className="mb-6 rounded-lg px-2 py-1">
        {logo}
      </Link>
      <div className="flex-1 overflow-y-auto">
        <Suspense>
          <SidebarNav role={role} badges={badges} />
        </Suspense>
      </div>
      <div className="mt-4 flex items-center gap-1">
        <Link
          href="/"
          target="_blank"
          className="flex min-h-10 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[var(--sb-muted,var(--muted-foreground))] hover:bg-[var(--sb-hover,var(--muted))] hover:text-[var(--sb-fg,var(--foreground))]"
        >
          <ExternalLinkIcon className="size-4" aria-hidden /> Public page
        </Link>
        <Popover onOpenChange={(o) => !o && save(color)}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Change sidebar color"
              title="Change sidebar color"
              className="flex size-10 items-center justify-center rounded-lg text-[var(--sb-muted,var(--muted-foreground))] transition-colors hover:bg-[var(--sb-hover,var(--muted))] hover:text-[var(--sb-fg,var(--foreground))] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <PaletteIcon className="size-4" aria-hidden />
            </button>
          </PopoverTrigger>
          <PopoverContent side="right" align="end" className="w-72 p-4">
            <p className="font-semibold">Sidebar color</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Only you see this. Text switches to light or dark to stay readable.</p>
            <div role="radiogroup" aria-label="Sidebar color" className="mt-4 grid grid-cols-6 gap-2">
              {SIDEBAR_PRESETS.map((p) => {
                const on = (p.color ?? null) === (color ?? null);
                return (
                  <button
                    key={p.name}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={p.name}
                    title={p.name}
                    onClick={() => save(p.color)}
                    style={{ backgroundColor: p.color ?? "#ffffff" }}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-lg ring-1 ring-black/10 transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      on && "ring-2 ring-brand-purple ring-offset-2",
                    )}
                  >
                    {on && (
<CheckIcon className="size-4" style={{ color: sidebarFg(p.color) }} aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
            <label className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="font-medium">Custom color</span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground uppercase">{color ?? "#ffffff"}</span>
                <input
                  type="color"
                  value={color ?? "#ffffff"}
                  onChange={(e) => setColor(e.target.value)}
                  onBlur={(e) => isHexColor(e.target.value) && save(e.target.value)}
                  className="size-8 cursor-pointer rounded-md border-0 bg-transparent p-0"
                  aria-label="Pick any color"
                />
              </span>
            </label>
            {color && (
              <button
                type="button"
                onClick={() => save(null)}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple hover:underline"
              >
                <RotateCcwIcon className="size-3.5" aria-hidden /> Back to default
              </button>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </aside>
  );
}
