import Link from "next/link";
import { Seal } from "./seal";

const NAV = [
  { href: "/#services", label: "Services" },
  { href: "/track", label: "Track a ticket" },
  { href: "/#team", label: "Team" },
  { href: "/#faq", label: "FAQs" },
];

export function SiteHeader({ user }: { user: { fullName: string; staff: boolean } | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg" aria-label="MIServe BISU Candijay home">
          <Seal size={34} />
          <span className="leading-tight">
            <span className="block text-base font-extrabold text-brand-purple">MIServe</span>
            <span className="hidden text-[11px] font-medium text-muted-foreground sm:block">BISU Candijay</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground lg:inline"
            >
              {n.label}
            </Link>
          ))}
          {user ? (
            <Link
              href={user.staff ? "/dashboard" : "/requests?scope=mine"}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-foreground hover:text-brand-purple"
            >
              {user.staff ? "Dashboard" : "My requests"}
            </Link>
          ) : (
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-foreground hover:text-brand-purple">
              Sign in
            </Link>
          )}
          <Link
            href="/#request"
            className="inline-flex h-10 items-center rounded-lg bg-brand-gold px-4 text-sm font-semibold text-brand-midnight shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-gold-hover hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
          >
            Send a request
          </Link>
        </nav>
      </div>
    </header>
  );
}
