import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Seal } from "./seal";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="MIServe BISU Candijay home">
          <Seal size={32} />
          <span className="text-sm font-extrabold tracking-tight text-ink sm:text-base">
            MISERVE<span className="hidden sm:inline"> BISU CANDIJAY</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <a
            href="#request"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink/80 hover:text-brand-600 md:inline"
          >
            Request
          </a>
          <a
            href="#services"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink/80 hover:text-brand-600 md:inline"
          >
            Services
          </a>
          <a
            href="#faq"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink/80 hover:text-brand-600 md:inline"
          >
            FAQs
          </a>
          {signedIn ? (
            <Button asChild size="sm" className="bg-brand-700 hover:bg-brand-800">
              <Link href="/dashboard">Go to dashboard</Link>
            </Button>
          ) : (
            <Button asChild size="sm" className="bg-brand-700 hover:bg-brand-800">
              <Link href="/login">Staff login</Link>
            </Button>
          )}
          <Button
            asChild
            size="sm"
            variant="outline"
            className="hidden border-brand-700 text-brand-700 hover:bg-brand-50 sm:inline-flex"
          >
            <a href="#request">Submit request</a>
          </Button>
        </nav>
      </div>
    </header>
  );
}
