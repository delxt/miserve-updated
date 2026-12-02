"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellIcon, BellRingIcon, CheckCheckIcon, HandIcon, InboxIcon } from "lucide-react";
import { toast } from "sonner";
import { markRead } from "@/app/actions/notifications";
import { takeTicket } from "@/app/actions/tickets";
import { replyUrl } from "@/lib/open-reply";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Item = {
  id: number;
  type: "new_request" | "assigned" | "reminder" | "scheduled" | "update";
  actorName: string | null;
  body: string | null;
  readAt: string | null;
  createdAt: string;
  code: string;
  subject: string;
  status: string;
  assignedToId: string | null;
  assigneeName: string | null;
};
type Waiting = { code: string; subject: string; requesterName: string | null; createdAt: string; priority: string };
type Data = { items: Item[]; unread: number; me: string; waiting: Waiting[] };

// Live updates wake the bell at once; this is only a fallback.
const POLL_MS = 60_000;

const titleOf = (i: Item) =>
  i.type === "new_request"
    ? "New MIS request"
    : i.type === "reminder"
      ? "Still waiting to be taken"
      : i.type === "scheduled"
        ? "Needed soon"
        : i.type === "update"
          ? "Update on your request"
          : "Request assigned to you";
const tagOf = (i: Item) =>
  i.type === "new_request"
    ? "New request"
    : i.type === "reminder"
      ? "Still waiting"
      : i.type === "scheduled"
        ? "Needed soon"
        : i.type === "update"
          ? "Update"
          : "Assigned to you";
const OPEN = ["pending", "assigned", "in_progress", "on_hold"];

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/**
 * MIS staff bell: new requests and requests assigned to you. Checks every 30 seconds,
 * shows a desktop notification for new ones (when allowed), and lets a free staff
 * member take an unassigned request straight from the list.
 */
export function NotificationBell({ staff = true }: { staff?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("unsupported");
  const [busy, startBusy] = useTransition();
  const seen = useRef<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const next = (await res.json()) as Data;
    const newest = next.items[0]?.id ?? 0;
    if (seen.current !== null && newest > seen.current) {
      const fresh = next.items.filter((i) => i.id > seen.current! && !i.readAt);
      for (const i of fresh.slice(0, 3)) {
        const title = titleOf(i);
        const body = i.type === "update" && i.body ? `${i.code} · ${i.body}` : `${i.code} · ${i.subject}${i.actorName ? ` — ${i.actorName}` : ""}`;
        toast(title, { description: body, action: { label: "Open", onClick: () => router.push(`/requests/${i.code}`) } });
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
          const note = new Notification(title, { body, tag: `miserve-${i.id}` });
          note.onclick = () => {
            window.focus();
            router.push(`/requests/${i.code}`);
          };
        }
      }
      if (fresh.length) router.refresh();
    }
    seen.current = Math.max(seen.current ?? 0, newest);
    setData(next);
  }, [router]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => !document.hidden && load(), POLL_MS);
    const onVisible = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onVisible);
    // Something changed (live update): re-read at once.
    let wait: ReturnType<typeof setTimeout> | undefined;
    const onLive = () => {
      clearTimeout(wait);
      wait = setTimeout(load, 300);
    };
    window.addEventListener("miserve:live", onLive);
    return () => {
      clearTimeout(first);
      clearTimeout(wait);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("miserve:live", onLive);
    };
  }, [load]);

  const take = (code: string) =>
    startBusy(async () => {
      const form = new FormData();
      form.set("code", code);
      const res = await takeTicket(undefined, form);
      if (res?.error) toast.error(res.error);
      else if (res?.ok) {
        toast.success(res.ok);
        // Straight to the request's messages.
        setOpen(false);
        router.push(replyUrl(code));
      }
      await load();
      router.refresh();
    });

  const readAll = () =>
    startBusy(async () => {
      await markRead();
      await load();
    });

  const unread = data?.unread ?? 0;
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
          load();
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}${data?.waiting.length ? `, ${data.waiting.length} waiting to be taken` : ""}`}>
          {unread ? <BellRingIcon aria-hidden /> : <BellIcon aria-hidden />}
          {unread === 0 && !!data?.waiting.length && (
            <span className="absolute top-1 right-1 size-2.5 rounded-full bg-amber-500 ring-2 ring-card" aria-hidden />
          )}
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gold px-1 text-[11px] font-bold text-brand-midnight ring-2 ring-card">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <p className="font-semibold">Notifications</p>
          {unread > 0 && (
            <Button variant="ghost" size="sm" onClick={readAll} disabled={busy}>
              <CheckCheckIcon aria-hidden /> Mark all read
            </Button>
          )}
        </div>
        {staff && perm === "default" && (
          <button
            type="button"
            onClick={async () => setPerm(await Notification.requestPermission())}
            className="flex w-full items-center gap-2 border-b bg-brand-purple-soft px-4 py-2.5 text-left text-sm font-medium text-brand-purple hover:bg-brand-purple-soft/70"
          >
            <BellRingIcon className="size-4" aria-hidden /> Turn on desktop alerts for new requests
          </button>
        )}
        <div className="max-h-[65vh] overflow-y-auto">
        {!!data?.waiting.length && (
          <section aria-label="Waiting to be taken" className="border-b bg-amber-50/60">
            <p className="flex items-center justify-between px-4 pt-3 pb-1 text-xs font-bold tracking-wide text-amber-800 uppercase">
              Waiting to be taken
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px]">{data.waiting.length}</span>
            </p>
            <ul className="divide-y divide-amber-100">
              {data.waiting.map((w) => (
                <li key={w.code} className="flex items-center gap-3 px-4 py-2.5">
                  <Link
                    href={`/requests/${w.code}`}
                    onClick={() => setOpen(false)}
                    className="min-w-0 flex-1 hover:underline"
                  >
                    <span className="block truncate text-sm font-medium text-foreground">{w.subject}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {w.code} · {w.requesterName ?? "Requester"} · waiting {ago(w.createdAt).replace(" ago", "")}
                    </span>
                  </Link>
                  <Button size="sm" variant="gold" onClick={() => take(w.code)} disabled={busy}>
                    <HandIcon aria-hidden /> Take
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ul className="divide-y divide-border">
          {!data?.items.length && (
            <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
              <InboxIcon className="size-7 opacity-50" aria-hidden />
              No notifications yet.
            </li>
          )}
          {data?.items.map((i) => {
            const isOpen = OPEN.includes(i.status);
            const free = isOpen && !i.assignedToId;
            const mine = i.assignedToId === data.me;
            return (
              <li key={i.id} className={cn("flex gap-3 px-4 py-3", !i.readAt && "bg-brand-purple-soft/40")}>
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", i.readAt ? "bg-transparent" : "bg-brand-purple")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/requests/${i.code}`}
                    onClick={() => {
                      setOpen(false);
                      if (!i.readAt) markRead([i.id]);
                    }}
                    className="block hover:underline"
                  >
                    <span className="block text-xs font-semibold text-brand-purple">
                      {tagOf(i)} · {i.code}
                    </span>
                    <span className="line-clamp-2 text-sm font-medium text-foreground">{i.type === "update" && i.body ? i.body : i.subject}</span>
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {i.type === "update"
                      ? i.subject
                      : i.type === "assigned"
                        ? `By ${i.actorName ?? "an admin"}`
                        : `From ${i.actorName ?? "a requester"}`}{" "}
                    · {ago(i.createdAt)}
                  </p>
                  {staff && (
                  <div className="mt-2">
                    {free ? (
                      <Button size="sm" variant="gold" onClick={() => take(i.code)} disabled={busy}>
                        <HandIcon aria-hidden /> Take this request
                      </Button>
                    ) : mine ? (
                      <span className="text-xs font-medium text-success">You have this request</span>
                    ) : i.assigneeName ? (
                      <span className="text-xs text-muted-foreground">Taken by {i.assigneeName}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Closed</span>
                    )}
                  </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        </div>
        <div className="border-t px-4 py-2.5 text-right">
          <Link
            href={staff ? "/requests?scope=unassigned" : "/requests"}
            onClick={() => setOpen(false)}
            className="text-sm font-semibold text-brand-purple hover:underline"
          >
            {staff ? "See all unassigned requests" : "See my requests"}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
