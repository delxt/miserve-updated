import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardListIcon, ShieldCheckIcon, TimerIcon } from "lucide-react";
import { getCurrentUser, needsProfile } from "@/lib/auth";
import { Seal } from "@/components/landing/seal";

const PILLS = [
  { icon: ClipboardListIcon, label: "One queue for every request" },
  { icon: TimerIcon, label: "Track time to resolve" },
  { icon: ShieldCheckIcon, label: "RA 10173 compliant" },
];

// Split-screen auth page (Qyubie): purple brand panel on the left (a short banner on
// phones that the card overlaps), the sign-in card on the right.
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Signed-in users skip these pages, except someone who must replace a temporary password
  // or a new Google user who still has to fill in their details.
  const user = await getCurrentUser();
  if (user && !user.mustChangePassword && !needsProfile(user)) redirect("/dashboard");
  return (
    <div className="grid min-h-svh grid-cols-1 content-start bg-muted/60 lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] lg:content-stretch">
      <aside className="relative overflow-hidden rounded-b-[2rem] bg-linear-to-br from-brand-purple via-brand-purple-500 to-brand-purple-400 px-6 pt-7 pb-20 text-white sm:px-10 sm:pb-24 lg:flex lg:flex-col lg:rounded-none lg:px-12 lg:py-10">
        <span aria-hidden className="brand-float-a absolute -top-28 -right-24 h-80 w-80 rounded-full bg-white/10" />
        <span aria-hidden className="brand-float-b absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-brand-midnight/25" />
        <Link href="/" className="relative flex w-fit items-center gap-2.5 rounded-lg" aria-label="MIServe home">
          <Seal size={36} />
          <span className="text-lg font-extrabold">MIServe</span>
        </Link>
        <div className="relative mt-8 lg:mt-auto lg:mb-auto">
          <span className="brand-rise inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            BISU Candijay · MIS Office
          </span>
          <h2
            className="brand-rise mt-4 text-[1.75rem] leading-tight font-extrabold sm:text-4xl"
            style={{ animationDelay: "120ms" }}
          >
            <span className="block">Every IT request,</span>
            <span className="block text-brand-gold">handled in one place.</span>
          </h2>
          <ul className="brand-rise mt-8 hidden flex-wrap gap-2 lg:flex" style={{ animationDelay: "240ms" }}>
            {PILLS.map((p) => (
              <li
                key={p.label}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 py-1 pr-3 pl-1 text-xs font-semibold"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-white text-brand-purple">
                  <p.icon className="size-3.5" aria-hidden />
                </span>
                {p.label}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="brand-rise relative z-10 -mt-14 flex flex-col items-center gap-5 px-4 pb-8 sm:-mt-16 sm:px-6 lg:mt-0 lg:justify-center lg:py-10">
        {children}
      </main>
    </div>
  );
}
