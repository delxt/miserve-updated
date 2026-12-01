import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExternalLinkIcon, LogOutIcon } from "lucide-react";
import { needsProfile, requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { MobileNav, SidebarNav } from "@/components/app-nav";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/format";
import { navBadges } from "@/lib/nav-badges";
import { isStaff } from "@/lib/workflow";
import { NotificationBell } from "@/components/notification-bell";

const ROLE_LABEL = { requester: "Requester", technician: "MIS Technician", admin: "Administrator" } as const;

// Qyubie app shell: lavender-grey page, white rounded sidebar, one big white rounded-3xl
// panel holding the top bar and the scrolling page.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/change-password");
  if (needsProfile(user)) redirect("/welcome");
  const badges = await navBadges(user);
  return (
    <div className="flex h-screen bg-background md:gap-4 md:p-4">
      <aside className="hidden w-64 shrink-0 flex-col rounded-3xl bg-card p-4 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] lg:flex">
        <Link href="/dashboard" className="mb-6 rounded-lg px-2 py-1">
          <Logo />
        </Link>
        <div className="flex-1 overflow-y-auto">
          <Suspense>
            <SidebarNav role={user.role} badges={badges} />
          </Suspense>
        </div>
        <Link
          href="/"
          target="_blank"
          className="mt-4 flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLinkIcon className="size-4" aria-hidden /> Public page
        </Link>
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden md:rounded-3xl md:bg-card md:shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] md:ring-1 md:ring-black/[0.04]">
        <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 lg:px-8">
          <Suspense>
            <MobileNav role={user.role} badges={badges} />
          </Suspense>
          <Link href="/dashboard" className="lg:hidden">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-3">
            {isStaff(user.role) && <NotificationBell />}
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-semibold">{user.fullName}</p>
              <p className="text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</p>
            </div>
            <Avatar className="size-9">
              <AvatarFallback className="bg-brand-purple-soft text-xs font-semibold text-brand-purple">
                {initials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            <form action={logout}>
              <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
                <LogOutIcon aria-hidden />
              </Button>
            </form>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="page-enter mx-auto max-w-360">{children}</div>
        </main>
      </div>
    </div>
  );
}
