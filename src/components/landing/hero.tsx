import { ArrowDownIcon, SearchIcon } from "lucide-react";
import { Seal } from "./seal";

type Stats = { resolved: number; students: number; faculty: number; staff: number };

export function Hero({ stats }: { stats: Stats }) {
  const items = [
    { value: stats.resolved, label: "Tickets resolved" },
    { value: stats.students, label: "Students" },
    { value: stats.faculty, label: "Faculty" },
    { value: stats.staff, label: "Staff" },
  ];
  return (
    <section className="relative overflow-hidden bg-linear-to-br from-brand-purple via-brand-purple-500 to-brand-purple-400 text-white">
      <span aria-hidden className="brand-float-a absolute -top-28 -right-24 h-96 w-96 rounded-full bg-white/10" />
      <span aria-hidden className="brand-float-b absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-brand-midnight/25" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.25fr_1fr] lg:py-24">
        <div data-hero className="flex flex-col gap-7">
          <span className="hero-item inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            BISU Candijay · MIS Office
          </span>

          <div className="hero-item flex flex-col gap-4">
            <h1 className="text-[2.25rem] leading-tight font-extrabold sm:text-5xl">
              <span className="block">Request</span>
              <span className="brand-shimmer block">MIS Support</span>
            </h1>
            <p className="max-w-lg text-base text-white/90 sm:text-lg">
              Something not working? Tell us what&apos;s wrong and our team will help you as soon as possible. You
              don&apos;t need an account.
            </p>
          </div>

          <div className="hero-item flex flex-wrap items-center gap-3">
            <a
              href="#request"
              className="inline-flex h-13 items-center gap-2 rounded-lg bg-brand-gold px-6 text-base font-semibold text-brand-midnight shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-gold-hover hover:shadow-md focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none active:scale-[0.97]"
            >
              Send a request <ArrowDownIcon className="size-4" aria-hidden />
            </a>
          </div>

          <form
            action="/track"
            method="get"
            role="search"
            className="hero-item flex max-w-md flex-col gap-2 rounded-lg bg-white/10 p-3 ring-1 ring-white/15"
          >
            <label htmlFor="ticket-search" className="text-sm font-semibold">
              Already sent one? Check its status
            </label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="ticket-search"
                  name="no"
                  required
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ticket no. e.g. 03032026-7755"
                  className="h-11 w-full rounded-lg border-0 bg-card pr-3 pl-10 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-white/60"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-lg bg-brand-midnight px-5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none active:scale-[0.97]"
              >
                Check
              </button>
            </div>
          </form>

          <dl className="hero-item grid max-w-lg grid-cols-4 gap-2 sm:gap-6">
            {items.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dt className="order-2 text-xs text-white/75 sm:text-sm">{s.label}</dt>
                <dd className="order-1 text-2xl font-extrabold sm:text-3xl" data-count={s.value}>
                  {s.value.toLocaleString("en-PH")}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="hero-item hidden justify-center sm:flex lg:justify-end">
          <div data-seal className="rounded-full bg-white/10 p-3 ring-1 ring-white/15">
            <Seal size={160} className="lg:hidden" />
            <Seal size={260} priority className="hidden lg:inline-flex" />
          </div>
        </div>
      </div>
    </section>
  );
}
