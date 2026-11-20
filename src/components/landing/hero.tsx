import { ArrowDownIcon, SearchIcon } from "lucide-react";
import { Seal } from "./seal";

type Stats = { resolved: number; students: number; faculty: number; staff: number };

export function Hero({ stats }: { stats: Stats }) {
  const items = [
    { value: stats.resolved, label: "Tickets Resolved" },
    { value: stats.students, label: "Students" },
    { value: stats.faculty, label: "Faculty" },
    { value: stats.staff, label: "Staff" },
  ];
  return (
    <section className="relative overflow-hidden bg-linear-to-br from-brand-950 via-brand-900 to-brand-700 text-white">
      {/* soft glow shapes */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-accent-light/10 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:py-24">
        <div data-hero className="flex flex-col gap-8">
          <form action="/track" method="get" role="search" className="hero-item flex max-w-md flex-col gap-2">
            <label htmlFor="ticket-search" className="text-lg font-bold">
              Search Your Ticket
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="ticket-search"
                  name="no"
                  required
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Enter Ticket Number (e.g. 03032026-7755)"
                  className="h-11 w-full rounded-md border-0 bg-white pr-3 pl-9 text-sm text-zinc-900 shadow-sm outline-none placeholder:text-zinc-400 focus-visible:ring-[3px] focus-visible:ring-accent-light/70"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-md bg-brand-500 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 focus-visible:ring-[3px] focus-visible:ring-accent-light/70 focus-visible:outline-none"
              >
                Search
              </button>
            </div>
          </form>

          <div className="hero-item flex flex-col gap-4">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              Request <span className="text-accent-light">MIS Support</span>
            </h1>
            <p className="max-w-lg text-lg text-white">
              Need help? Submit your request and our team will assist you as soon as possible. No account needed.
            </p>
          </div>

          <div className="hero-item flex flex-wrap gap-3">
            <a
              href="#request"
              className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-brand-800 shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-accent-light/70 focus-visible:outline-none"
            >
              Submit a request <ArrowDownIcon className="size-4" />
            </a>
          </div>

          <dl className="hero-item grid max-w-lg grid-cols-4 gap-2 sm:gap-6">
            {items.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dt className="order-2 text-xs text-white sm:text-sm">{s.label}</dt>
                <dd className="order-1 text-2xl font-extrabold text-accent-light sm:text-3xl" data-count={s.value}>
                  {s.value.toLocaleString("en-PH")}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="hero-item flex justify-center lg:justify-end">
          <div data-seal className="rounded-full p-2 shadow-[0_0_80px_-10px] shadow-accent-light/40">
            <Seal size={140} className="lg:hidden" />
            <Seal size={240} priority className="hidden lg:inline-flex" />
          </div>
        </div>
      </div>
    </section>
  );
}
