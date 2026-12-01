"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Cards in a row that slides: 3 across on desktop, 2 on tablets, 1 (with a peek of the next)
 * on phones. Swipe or use the arrows; dots show where you are. Arrows and dots only appear
 * when there are more cards than fit. Uses CSS scroll-snap, so it works without JavaScript too.
 */
export function CardSlider({ label, children }: { label: string; children: React.ReactNode }) {
  const items = Children.toArray(children);
  const track = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ overflow: false, start: true, end: true, active: 0 });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 24 : el.clientWidth;
    setState({
      overflow: el.scrollWidth > el.clientWidth + 4,
      start: el.scrollLeft < 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      active: Math.round(el.scrollLeft / step),
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const go = (dir: -1 | 1 | number, absolute = false) => {
    const el = track.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const step = first.offsetWidth + 24;
    el.scrollTo({ left: absolute ? dir * step : el.scrollLeft + dir * step, behavior: "smooth" });
  };

  const arrow =
    "flex size-11 items-center justify-center rounded-full bg-card text-brand-purple shadow-[0_8px_24px_-10px_rgba(16,24,40,0.35)] ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:bg-brand-purple hover:text-white focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35";

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label} className="relative">
      <ul
        ref={track}
        onScroll={measure}
        data-stagger
        className="-mx-2 flex snap-x snap-mandatory justify-center-safe gap-6 overflow-x-auto scroll-smooth px-2 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((child, i) => (
          <li
            key={i}
            aria-label={`${i + 1} of ${items.length}`}
            className="flex shrink-0 basis-[85%] snap-start sm:basis-[calc((100%-1.5rem)/2)] lg:basis-[calc((100%-3rem)/3)]"
          >
            {child}
          </li>
        ))}
      </ul>
      {state.overflow && (
        <div className="mt-4 flex items-center justify-center gap-4">
          <button type="button" className={arrow} onClick={() => go(-1)} disabled={state.start} aria-label="Previous">
            <ChevronLeftIcon className="size-5" aria-hidden />
          </button>
          <div className="flex items-center gap-1.5">
            {items.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i, true)}
                aria-label={`Go to ${i + 1}`}
                aria-current={state.active === i ? "true" : undefined}
                className={cn(
                  "h-2 rounded-full transition-all",
                  state.active === i ? "w-6 bg-brand-purple" : "w-2 bg-brand-purple/25 hover:bg-brand-purple/50",
                )}
              />
            ))}
          </div>
          <button type="button" className={arrow} onClick={() => go(1)} disabled={state.end} aria-label="Next">
            <ChevronRightIcon className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
