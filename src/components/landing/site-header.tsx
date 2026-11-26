import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Seal } from "./seal";

const NAV = [
  { href: "/#request", label: "Request" },
  { href: "/#services", label: "Services" },
  { href: "/track", label: "Track a ticket" },
  { href: "/#faq", label: "FAQs" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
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
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline"
            >
              {n.label}
            </Link>
          ))}
          <Button asChild size="sm" variant={signedIn ? "default" : "outline"} className="h-10 px-4 text-sm">
            <Link href={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Dashboard" : "Staff sign in"}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
