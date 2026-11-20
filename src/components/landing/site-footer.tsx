import Link from "next/link";
import { MailIcon } from "lucide-react";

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
    <footer className="bg-footer text-zinc-300">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 sm:grid-cols-3">
          <div>
            <p className="text-xl font-extrabold text-white">MIServe</p>
            <p className="mt-2 text-sm text-zinc-400">
              {settings.officeName}
              <br />
              {settings.campusName}
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">Quick Links</p>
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
                  Staff login
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">Contact Us</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              <li>
                <a href={`mailto:${settings.contactEmail}`} className="inline-flex items-center gap-2 hover:text-white">
                  <MailIcon className="size-4" /> {settings.contactEmail}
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
                    <FacebookIcon className="size-4" /> Facebook Page
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-zinc-700 p-4">
          <p className="text-sm font-semibold text-accent-light">Guidelines on Data Collection &amp; Privacy</p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            MIServe collects only the necessary personal information to process IT support requests and improve our
            services. All data is handled in accordance with the Philippine Data Privacy Act of 2012 (RA 10173). Your
            information is kept confidential, used solely for support purposes, and is not shared with unauthorized
            parties. You have the right to access, correct, or request deletion of your data. For concerns, contact{" "}
            <a href={`mailto:${settings.contactEmail}`} className="text-accent-light underline">
              {settings.contactEmail}
            </a>
            .
          </p>
        </div>

        <div className="mt-8 border-t border-zinc-700 pt-6 text-xs text-zinc-400">
          <p>© {year} MIServe | BISU Candijay</p>
          <p className="mt-1">Developed by: MIS Team BISU Candijay</p>
        </div>
      </div>
    </footer>
  );
}
