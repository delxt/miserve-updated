"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, Loader2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { bulkChangeStatus } from "@/app/actions/tickets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STATUS_LABELS, type Status } from "@/lib/workflow";

const TARGETS: Status[] = ["closed", "resolved", "in_progress", "on_hold", "cancelled"];

/**
 * Wraps the requests table. Rows carry <input type="checkbox" data-bulk value={id}>, the
 * header has one with data-bulk-all. Ticking any shows a bar to change all of their
 * statuses at once.
 */
export function BulkStatus({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [ids, setIds] = useState<number[]>([]);
  const [to, setTo] = useState<Status>("closed");
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();

  const rows = () => [...(box.current?.querySelectorAll<HTMLInputElement>("input[data-bulk]") ?? [])];
  const sync = useCallback(() => {
    const all = rows();
    const picked = all.filter((c) => c.checked).map((c) => Number(c.value));
    setIds(picked);
    const head = box.current?.querySelector<HTMLInputElement>("input[data-bulk-all]");
    if (head) {
      head.checked = picked.length > 0 && picked.length === all.length;
      head.indeterminate = picked.length > 0 && picked.length < all.length;
    }
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.matches("input[data-bulk-all]")) rows().forEach((c) => (c.checked = t.checked));
      if (t.matches("input[data-bulk], input[data-bulk-all]")) sync();
    };
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, [sync]);

  const clear = () => {
    rows().forEach((c) => (c.checked = false));
    sync();
  };

  const needsReason = to === "on_hold" || to === "cancelled";
  const apply = () =>
    start(async () => {
      const res = await bulkChangeStatus(ids, to, note);
      if (res?.error) return void toast.error(res.error);
      toast.success(res?.ok ?? "Done.");
      setNote("");
      clear();
      router.refresh();
    });

  return (
    <div ref={box}>
      {children}
      {ids.length > 0 && (
        <div
          role="region"
          aria-label="Change status of selected requests"
          className="sticky bottom-4 z-20 mx-auto mt-4 flex max-w-3xl flex-col gap-3 rounded-2xl bg-brand-midnight p-3 text-white shadow-[0_18px_40px_-12px_rgba(21,17,46,0.55)] sm:flex-row sm:items-center sm:p-4"
        >
          <p className="flex shrink-0 items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-full bg-brand-gold text-xs font-bold text-brand-midnight">{ids.length}</span>
            selected
          </p>
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm text-white/80">
              <span className="shrink-0">Change to</span>
              <select
                value={to}
                onChange={(e) => setTo(e.target.value as Status)}
                className="h-10 min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-2 text-sm text-white outline-none focus-visible:ring-3 focus-visible:ring-white/40 [&>option]:text-brand-midnight"
                aria-label="New status"
              >
                {TARGETS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            {needsReason && (
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason (required)"
                aria-label="Reason"
                maxLength={2000}
                className="h-10 min-w-0 flex-1 border-white/20 bg-white/10 text-white placeholder:text-white/60"
              />
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="ghost" onClick={clear} className="h-10 text-white hover:bg-white/10 hover:text-white">
              <XIcon aria-hidden /> Clear
            </Button>
            <Button type="button" variant="gold" onClick={apply} disabled={busy || (needsReason && !note.trim())} className="h-10">
              {busy ? <Loader2Icon className="animate-spin" aria-hidden /> : <CheckIcon aria-hidden />}
              Apply to {ids.length}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
