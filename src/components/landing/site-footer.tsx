import Link from "next/link";
import { MailIcon } from "lucide-react";
import { Seal } from "./seal";

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" />
    </svg>
  );
}
import type { SiteSettings } from "@/lib/public-content";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-brand-midnight text-white/80">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <Seal size={36} />
              <p className="text-xl font-extrabold text-white">MIServe</p>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
              IT support requests for students, faculty and staff of BISU Candijay. {settings.officeName},{" "}
              {settings.campusName}.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-white uppercase">Quick links</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              <li>
                <Link href="/#request" className="hover:text-white">
                  Submit a request
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-white">
                  Track a ticket
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-white">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Data Privacy
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-white uppercase">Contact us</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              <li>
                <a href={`mailto:${settings.contactEmail}`} className="inline-flex items-center gap-2 hover:text-white">
                  <MailIcon className="size-4" aria-hidden /> {settings.contactEmail}
                </a>
              </li>
              {settings.facebookUrl && (
                <li>
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 hover:text-white"
                  >
                    <FacebookIcon className="size-4" aria-hidden /> Facebook Page
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 rounded-lg bg-white/5 p-4 ring-1 ring-white/10">
          <p className="text-sm font-semibold text-white">Guidelines on Data Collection &amp; Privacy</p>
          <p className="mt-2 text-xs leading-relaxed text-white/60">
            MIServe collects only the necessary personal information to process IT support requests and improve our
            services. All data is handled in accordance with the Philippine Data Privacy Act of 2012 (RA 10173). Your
            information is kept confidential, used solely for support purposes, and is not shared with unauthorized
            parties. You have the right to access, correct, or request deletion of your data. For concerns, contact{" "}
            <a href={`mailto:${settings.contactEmail}`} className="text-white underline">
              {settings.contactEmail}
            </a>
            .
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} MIServe · BISU Candijay. Developed by the MIS Team.
          </p>
          <nav aria-label="Footer" className="flex gap-4">
            <Link href="/privacy" className="hover:text-white">
              Privacy Notice
            </Link>
            <Link href="/track" className="hover:text-white">
              Track a ticket
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
