import Link from "next/link";
import { ArrowRightIcon, CheckIcon, MailIcon, SearchIcon, TicketIcon } from "lucide-react";
import { GoogleButton } from "@/components/google-button";

// Landing layout: a light hero (headline, track box, three steps) and a dark call-to-action banner.

const CARD = "rounded-xl bg-card shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]";
const BTN_GOLD =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-gold px-6 text-base font-semibold text-brand-midnight shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-gold-hover hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]";
const BTN_LIGHT =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 text-base font-semibold text-foreground transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-purple-300 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]";

type Stats = { resolved: number; students: number; faculty: number; staff: number };

/** Splits a line into words that GSAP raises one after another (.hero-word). */
function words(text: string) {
  return text.split(" ").map((w, i, all) => (
    <span key={i} className="hero-word inline-block">
      {w}
      {i < all.length - 1 ? "\u00a0" : ""}
    </span>
  ));
}

export function Hero({ stats, signedIn, domain }: { stats: Stats; signedIn: boolean; domain: string }) {
  const people = stats.students + stats.faculty + stats.staff;
  return (
    <section className="relative overflow-hidden">
      <span aria-hidden data-float className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-brand-purple-soft blur-2xl" />
      <span aria-hidden data-float className="pointer-events-none absolute top-1/3 -right-20 size-64 rounded-full bg-brand-gold-soft blur-2xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-14 pb-16 sm:pt-20 lg:grid-cols-[1.2fr_1fr] lg:pt-24">
        <div data-hero className="flex flex-col gap-6">
          <span className="hero-item inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-semibold text-brand-purple">
            BISU Candijay · Management Information System Office
          </span>
          <h1 className="text-[2.4rem] leading-[1.08] font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
            {words("Something not working?")}{" "}
            <span className="text-brand-purple-400">{words("Tell us. We'll fix it.")}</span>
          </h1>
          <p className="hero-item max-w-xl text-base text-muted-foreground sm:text-lg">
            Send an IT request to the MIS office in two minutes, then follow it until it&apos;s done. For students,
            faculty and staff of BISU Candijay.
          </p>
          <div className="hero-item flex flex-wrap items-center gap-3">
            <a href="#request" className={BTN_GOLD}>
              Send a request <ArrowRightIcon className="size-4" aria-hidden />
            </a>
            {signedIn ? (
              <Link href="/requests?scope=mine" className={BTN_LIGHT}>
                My requests
              </Link>
            ) : (
              <GoogleButton next="/#request" className="h-12 px-6 text-base" />
            )}
          </div>
          <ol className="hero-item flex flex-wrap gap-2 text-sm">
            {["Send your request", "MIS fixes it", "Rate the service"].map((t, i) => (
              <li key={t} className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 font-medium text-foreground ring-1 ring-black/[0.06]">
                <span className="flex size-5 items-center justify-center rounded-full bg-brand-purple text-[11px] font-bold text-white">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <p className="hero-item flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckIcon className="size-3.5 text-success" aria-hidden /> No account needed · Google sign-in for @{domain} · RA 10173
          </p>
        </div>

        <div className="hero-item">
          <div className={`${CARD} relative overflow-hidden p-6 sm:p-7`}>
            <span aria-hidden className="absolute -top-16 -right-16 size-44 rounded-full bg-brand-purple-soft" />
            <div className="relative flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-lg bg-brand-midnight text-white">
                <TicketIcon className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-lg font-bold text-foreground">Track your ticket</h2>
                <p className="text-sm text-muted-foreground">Type the number you got when you sent it.</p>
              </div>
            </div>
            <form action="/track" method="get" role="search" className="relative mt-5 flex gap-2">
              <label htmlFor="ticket-search" className="sr-only">
                Ticket number
              </label>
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
                  placeholder="e.g. 03032026-7755"
                  className="h-11 w-full rounded-lg border border-transparent bg-muted pr-3 pl-10 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-brand-purple/50 focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-ring/30 md:text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-lg bg-brand-midnight px-5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
              >
                Check
              </button>
            </form>
            <dl className="relative mt-6 grid grid-cols-2 gap-3">
              <div className="flex flex-col rounded-lg bg-muted/70 p-4">
                <dt className="order-2 text-sm text-muted-foreground">requests resolved</dt>
                <dd className="order-1 text-3xl font-extrabold text-brand-purple" data-count={stats.resolved}>
                  {stats.resolved.toLocaleString("en-PH")}
                </dd>
              </div>
              <div className="flex flex-col rounded-lg bg-muted/70 p-4">
                <dt className="order-2 text-sm text-muted-foreground">students, faculty and staff helped</dt>
                <dd className="order-1 text-3xl font-extrabold text-brand-purple" data-count={people}>
                  {people.toLocaleString("en-PH")}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

    </section>
  );
}

export function CtaBanner({ email }: { email: string }) {
  return (
    <section className="px-4 py-20">
      <div
        data-reveal
        className="relative mx-auto flex max-w-6xl flex-col items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-brand-midnight via-brand-purple to-brand-purple-500 px-6 py-14 text-center text-white"
      >
        <span aria-hidden className="brand-float-a absolute -top-24 -right-16 size-64 rounded-full bg-white/10" />
        <span aria-hidden className="brand-float-b absolute -bottom-28 -left-20 size-72 rounded-full bg-brand-gold/15" />
        <h2 className="relative text-3xl font-extrabold sm:text-4xl">Need IT help today?</h2>
        <p className="relative max-w-xl text-white/85">
          Send a request now and follow it until it&apos;s fixed. For urgent concerns, email{" "}
          <a href={`mailto:${email}`} className="font-semibold text-white underline underline-offset-4">
            {email}
          </a>
          .
        </p>
        <div className="relative mt-2 flex flex-wrap justify-center gap-3">
          <a href="#request" className={BTN_GOLD}>
            Send a request <ArrowRightIcon className="size-4" aria-hidden />
          </a>
          <a
            href={`mailto:${email}`}
            className="inline-flex h-12 items-center gap-2 rounded-lg bg-white/10 px-6 text-base font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/15"
          >
            <MailIcon className="size-4" aria-hidden /> Email the MIS office
          </a>
        </div>
      </div>
    </section>
  );
}
