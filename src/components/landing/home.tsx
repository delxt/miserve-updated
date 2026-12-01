import Link from "next/link";
import {
  ArrowRightIcon,
  BellRingIcon,
  CheckIcon,
  ClipboardListIcon,
  FileTextIcon,
  HistoryIcon,
  MailIcon,
  MessagesSquareIcon,
  PrinterIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  StarIcon,
  TicketIcon,
  WrenchIcon,
} from "lucide-react";
import { GoogleButton } from "@/components/google-button";

// Landing layout: light hero with an accent second line, a row of feature cards,
// tinted bands with dark icon tiles, numbered steps and a dark call-to-action banner.

const CARD = "rounded-xl bg-card shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]";
const BTN_GOLD =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-gold px-6 text-base font-semibold text-brand-midnight shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-gold-hover hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]";
const BTN_LIGHT =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 text-base font-semibold text-foreground transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-purple-300 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]";

type Stats = { resolved: number; students: number; faculty: number; staff: number };

export function Hero({ stats, signedIn, domain }: { stats: Stats; signedIn: boolean; domain: string }) {
  const people = stats.students + stats.faculty + stats.staff;
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-14 pb-12 sm:pt-20 lg:grid-cols-[1.2fr_1fr] lg:pt-24">
        <div data-hero className="flex flex-col gap-6">
          <span className="hero-item inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-semibold text-brand-purple">
            BISU Candijay · Management Information System Office
          </span>
          <h1 className="hero-item text-[2.4rem] leading-[1.08] font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
            Something not working?{" "}
            <span className="text-brand-purple-400">Tell us. We&apos;ll fix it.</span>
          </h1>
          <p className="hero-item max-w-xl text-base text-muted-foreground sm:text-lg">
            Send an IT request to the MIS office in two minutes, then follow it from your phone until it&apos;s done.
            For students, faculty and staff of BISU Candijay.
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
          <ul className="hero-item flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {["No account needed", `Google sign-in for @${domain}`, "Ticket number right away", "RA 10173 compliant"].map(
              (t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckIcon className="size-4 text-success" aria-hidden /> {t}
                </li>
              ),
            )}
          </ul>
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

      <div className="mx-auto max-w-6xl px-4 pb-16">
        <div data-stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: SendIcon, title: "Send in minutes", text: "One short form. Tick the type of problem, add a photo, done." },
            { icon: HistoryIcon, title: "Follow every step", text: "See when it's assigned, being worked on and fixed." },
            { icon: MessagesSquareIcon, title: "Talk to the MIS team", text: "Reply, add details and send more photos on your ticket." },
            { icon: PrinterIcon, title: "Printable form", text: "Your answers fill in the official Request Support Form." },
          ].map((f) => (
            <div key={f.title} className={`${CARD} p-5`}>
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-brand-purple">
                <f.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-base font-bold text-foreground">{f.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AccountBand({ signedIn, domain }: { signedIn: boolean; domain: string }) {
  const items = [
    { icon: ClipboardListIcon, title: "All your requests in one list", text: "Every ticket you've sent with your BISU email, old ones included." },
    { icon: FileTextIcon, title: "Faster forms", text: "Your name and email are filled in for you each time." },
    { icon: BellRingIcon, title: "Always up to date", text: "Open a request to see its status and the MIS team's replies." },
    { icon: StarIcon, title: "Rate the service", text: "Confirm the fix and tell us how we did." },
    { icon: ShieldCheckIcon, title: "Only BISU accounts", text: `Sign-in works only with @${domain} Google accounts.` },
    { icon: WrenchIcon, title: "No password to remember", text: "Google handles the sign-in. Nothing new to set up." },
  ];
  return (
    <section className="bg-muted/70 py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div data-reveal className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-midnight px-3 py-1 text-xs font-semibold text-white">
            <ShieldCheckIcon className="size-3.5" aria-hidden /> BISU Google account
          </span>
          <h2 className="mt-4 text-3xl leading-tight font-extrabold text-foreground sm:text-4xl">
            Sign in with your school account.{" "}
            <span className="text-brand-purple-400">See every request in one place.</span>
          </h2>
          <p className="mt-3 text-muted-foreground">
            You can still send a request without an account. Signing in with your @{domain} Google account just keeps
            all of them together.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {signedIn ? (
              <Link href="/requests?scope=mine" className={BTN_GOLD}>
                Open my requests <ArrowRightIcon className="size-4" aria-hidden />
              </Link>
            ) : (
              <GoogleButton next="/requests?scope=mine" className="h-12 px-6 text-base" />
            )}
            <a href="#request" className="inline-flex h-12 items-center px-2 text-base font-semibold text-brand-purple hover:underline">
              Send without an account
            </a>
          </div>
        </div>
        <div data-stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <div key={f.title} className={`${CARD} flex gap-4 p-5`}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-midnight text-white">
                <f.icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-base font-bold text-foreground">{f.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Steps() {
  const steps = [
    { icon: SendIcon, title: "Send your request", text: "Fill in the form below. You get a ticket number and a private link right away." },
    { icon: TicketIcon, title: "We take it from there", text: "An MIS technician picks it up. Follow each step with your ticket number." },
    { icon: StarIcon, title: "Fixed — tell us how we did", text: "Confirm the fix, or reopen it if something is still wrong, then rate the service." },
  ];
  return (
    <section className="py-20">
      <div className="mx-auto max-w-6xl px-4">
        <h2 data-reveal className="text-center text-3xl font-extrabold text-foreground sm:text-4xl">
          Get help in three steps
        </h2>
        <ol data-stagger className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className={`${CARD} relative p-6 pt-8`}>
              <span className="absolute -top-3.5 left-6 flex size-7 items-center justify-center rounded-full bg-brand-gold text-sm font-bold text-brand-midnight ring-4 ring-background">
                {i + 1}
              </span>
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-brand-purple">
                <s.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-base font-bold text-foreground">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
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
