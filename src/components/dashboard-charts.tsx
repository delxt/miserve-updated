"use client";

import { useEffect, useRef, useState } from "react";
import type { MovementPoint, StaffDone } from "@/lib/dashboard-stats";
import { cn } from "@/lib/utils";

/** Width of the element, kept current as the layout changes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A round axis top (1, 2, 5 × 10ⁿ) and its ticks. */
function niceScale(max: number, count = 4) {
  if (max <= 0) return { top: count, ticks: Array.from({ length: count + 1 }, (_, i) => i) };
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const top = Math.ceil(max / step) * step;
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            value === o.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SERIES = [
  { key: "received", label: "Received", color: "var(--viz-received)" },
  { key: "completed", label: "Completed", color: "var(--viz-done)" },
] as const;

const fmtPeriod = (start: string, unit: "week" | "month", long = false) => {
  const d = new Date(`${start}T00:00:00`);
  if (unit === "month") return d.toLocaleDateString("en-PH", { month: "short", ...(long && { year: "numeric" }) });
  const label = d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return long ? `Week of ${label}` : label;
};

/** Requests received vs completed over time: two lines on one count axis. */
export function MovementChart({ weeks, months }: { weeks: MovementPoint[]; months: MovementPoint[] }) {
  const [unit, setUnit] = useState<"week" | "month">("week");
  const [hover, setHover] = useState<number | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>();
  const data = unit === "week" ? weeks : months;
  const totals = { received: data.reduce((n, p) => n + p.received, 0), completed: data.reduce((n, p) => n + p.completed, 0) };

  const H = 240;
  const pad = { top: 12, right: 76, bottom: 24, left: 32 };
  const W = Math.max(width, 280);
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const { top, ticks } = niceScale(Math.max(1, ...data.flatMap((p) => [p.received, p.completed])));
  const x = (i: number) => pad.left + (data.length <= 1 ? iw / 2 : (i * iw) / (data.length - 1));
  const y = (v: number) => pad.top + ih - (v / top) * ih;
  const every = W < 420 ? 3 : W < 640 ? 2 : 1;
  const path = (k: "received" | "completed") => data.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p[k])}`).join("");

  // Direct labels at the line ends; nudge apart when they would overlap.
  const last = data.length - 1;
  const ends = SERIES.map((s) => ({ ...s, y: y(data[last]?.[s.key] ?? 0) }));
  if (Math.abs(ends[0].y - ends[1].y) < 14) {
    const mid = (ends[0].y + ends[1].y) / 2;
    const up = ends[0].y <= ends[1].y ? 0 : 1;
    ends[up].y = mid - 7;
    ends[1 - up].y = mid + 7;
  }
  // Keep them clear of the date labels under the chart.
  const floor = pad.top + ih - 6;
  const over = Math.max(...ends.map((e) => e.y)) - floor;
  if (over > 0) for (const e of ends) e.y -= over;

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.round((px / box.width) * last);
    setHover(Math.max(0, Math.min(last, i)));
  };
  const h = hover != null ? data[hover] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} aria-hidden />
              <span className="text-muted-foreground">{s.label}</span>
              <span className="font-bold text-foreground">{totals[s.key]}</span>
            </span>
          ))}
        </div>
        <Segmented
          label="Period"
          value={unit}
          onChange={(v) => {
            setUnit(v);
            setHover(null);
          }}
          options={[
            { value: "week", label: "12 weeks" },
            { value: "month", label: "12 months" },
          ]}
        />
      </div>
      <div ref={ref} className="relative w-full">
        {width > 0 && (
          <svg width={W} height={H} role="img" aria-label={`Requests received and completed per ${unit}`} className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={pad.left + iw} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px]">
                  {t}
                </text>
              </g>
            ))}
            {data.map((p, i) =>
              i % every === (last % every) ? (
                <text key={p.start} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                  {fmtPeriod(p.start, unit)}
                </text>
              ) : null,
            )}
            {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + ih} className="stroke-muted-foreground/50" strokeWidth={1} />}
            {SERIES.map((s) => (
              <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {SERIES.map((s) => (
              <circle key={s.key} cx={x(last)} cy={y(data[last]?.[s.key] ?? 0)} r={4} fill={s.color} className="stroke-card" strokeWidth={2} />
            ))}
            {ends.map((s) => (
              <text key={s.key} x={x(last) + 10} y={s.y} dy="0.32em" className="fill-foreground text-[11px] font-semibold">
                {s.label}
              </text>
            ))}
            {h &&
              SERIES.map((s) => (
                <circle key={s.key} cx={x(hover!)} cy={y(h[s.key])} r={5} fill={s.color} className="stroke-card" strokeWidth={2} />
              ))}
            <rect
              x={pad.left}
              y={pad.top}
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setHover(null)}
            />
          </svg>
        )}
        {h && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-lg bg-card px-3 py-2 text-xs shadow-[0_8px_30px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/[0.06]"
            style={{
              left: Math.min(Math.max(x(hover!) - 72, 0), W - 150),
            }}
          >
            <p className="mb-1 font-semibold text-foreground">{fmtPeriod(h.start, unit, true)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
                <span className="flex-1 text-muted-foreground">{s.label}</span>
                <span className="font-bold text-foreground">{h[s.key]}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Requests per {unit}</caption>
        <thead>
          <tr>
            <th>{unit === "week" ? "Week of" : "Month"}</th>
            <th>Received</th>
            <th>Completed</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr key={p.start}>
              <td>{fmtPeriod(p.start, unit, true)}</td>
              <td>{p.received}</td>
              <td>{p.completed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Range = "month" | "year" | "all";
const RANGE_TEXT: Record<Range, string> = { month: "this month", year: "this year", all: "all time" };

/** Requests each MIS staff member completed: one horizontal bar each, most first. */
export function StaffDoneChart({ staff, me }: { staff: StaffDone[]; me: string }) {
  const [range, setRange] = useState<Range>("month");
  const [hover, setHover] = useState<string | null>(null);
  const rows = [...staff].sort((a, b) => b.done[range] - a.done[range] || a.name.localeCompare(b.name));
  const max = Math.max(1, ...rows.map((r) => r.done[range]));
  const total = rows.reduce((n, r) => n + r.done[range], 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-bold text-foreground">{total}</span> completed {RANGE_TEXT[range]}
        </p>
        <Segmented
          label="Period"
          value={range}
          onChange={setRange}
          options={[
            { value: "month", label: "Month" },
            { value: "year", label: "Year" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => {
          const v = r.done[range];
          return (
            <li
              key={r.id}
              className={cn("rounded-md px-1.5 py-1 transition-colors", hover === r.id && "bg-muted/70")}
              onPointerEnter={() => setHover(r.id)}
              onPointerLeave={() => setHover(null)}
              title={`${r.name}: ${v} completed ${RANGE_TEXT[range]}, ${r.open} open now`}
            >
              <div className="grid grid-cols-[minmax(0,10rem)_1fr_2rem] items-center gap-3">
                <div className="min-w-0 text-xs leading-tight">
                  <p className="truncate font-medium text-foreground">
                    {r.name}
                    {r.id === me && <span className="font-normal text-muted-foreground"> (you)</span>}
                  </p>
                  <p className="text-muted-foreground">{r.open > 0 ? `${r.open} open now` : "No open requests"}</p>
                </div>
                <div className="h-3">
                  {v > 0 && (
                    <div
                      className="h-full rounded-r-[4px] transition-[width] duration-300 motion-reduce:transition-none"
                      style={{ width: `${Math.max(2, (v / max) * 100)}%`, background: "var(--viz-done)" }}
                    />
                  )}
                </div>
                <span className="text-right text-sm font-bold text-foreground">{v}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
