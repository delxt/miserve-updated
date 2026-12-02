"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps the page current: listens to /api/live and re-reads the page when something
 * changes (a new request, a reply, a status change, …). The bell hears it too through
 * the "miserve:live" window event. Reconnects on its own after a drop or a deploy.
 */
export function LiveUpdates({ query = "" }: { query?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const es = new EventSource(`/api/live${query}`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let missed = false;
    const refresh = () => {
      // Wait while the tab is hidden; catch up when it's shown again.
      if (document.hidden) {
        missed = true;
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    es.onmessage = (m) => {
      let detail: unknown = null;
      try {
        detail = JSON.parse(m.data);
      } catch {}
      window.dispatchEvent(new CustomEvent("miserve:live", { detail }));
      refresh();
    };
    const onVisible = () => {
      if (!document.hidden && missed) {
        missed = false;
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      es.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, query]);
  return null;
}
