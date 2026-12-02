import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { needsProfile, requireUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { MobileNav } from "@/components/app-nav";
import { SidebarFrame } from "@/components/sidebar-frame";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { navBadges } from "@/lib/nav-badges";
import { isStaff } from "@/lib/workflow";
import { NotificationBell } from "@/components/notification-bell";
import { LiveUpdates } from "@/components/live-updates";

const ROLE_LABEL = { requester: "Requester", technician: "MIS Technician", admin: "Administrator" } as const;

// Qyubie app shell: lavender-grey page, white rounded sidebar, one big white rounded-3xl
// panel holding the top bar and the scrolling page.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/change-password");
  if (needsProfile(user)) redirect("/welcome");
  const badges = await navBadges(user);
  return (
    // overflow-hidden + a positioned <main>: hidden form inputs (checkbox/select helpers are
    // position:absolute) stay inside the scrolling panel instead of making the whole page scroll.
    <div className="flex h-dvh overflow-hidden bg-background md:gap-4 md:p-4">
      <SidebarFrame role={user.role} badges={badges} initialColor={user.sidebarColor} logo={<Logo />} />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden md:rounded-3xl md:bg-card md:shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] md:ring-1 md:ring-black/[0.04]">
        <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 lg:px-8">
          <Suspense>
            <MobileNav role={user.role} badges={badges} color={user.sidebarColor} />
          </Suspense>
          <Link href="/dashboard" className="lg:hidden">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <NotificationBell staff={isStaff(user.role)} />
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-semibold">{user.fullName}</p>
              <p className="text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</p>
            </div>
            <Avatar className="size-9">
              <AvatarFallback className="bg-brand-purple-soft text-xs font-semibold text-brand-purple">
                {initials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            <SignOutButton />
          </div>
        </header>
        <LiveUpdates />
        <main className="relative flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="page-enter mx-auto max-w-360">{children}</div>
        </main>
      </div>
    </div>
  );
}
