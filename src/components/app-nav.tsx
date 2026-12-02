"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3Icon,
  Building2Icon,
  CalendarCheckIcon,
  ClipboardCheckIcon,
  KeyRoundIcon,
  MessagesSquareIcon,
  MonitorSmartphoneIcon,
  FolderTreeIcon,
  GlobeIcon,
  InboxIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  MenuIcon,
  PlusCircleIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { sidebarVars } from "@/lib/sidebar-theme";
import type { Role } from "@/lib/workflow";

type Item = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: Role[];
  match?: (p: string, s: URLSearchParams) => boolean;
  /** Key into the badge counts (requests not taken, unread messages, password requests). */
  badge?: string;
};
export type NavBadges = Record<string, number>;

const SECTIONS: { title?: string; roles?: Role[]; items: Item[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
      { href: "/requests/new", label: "New Request", icon: PlusCircleIcon },
      {
        href: "/requests?scope=mine",
        label: "My Requests",
        icon: InboxIcon,
        roles: ["requester"],
        match: (p, s) => p === "/requests" && (s.get("scope") === "mine" || !s.get("scope")),
      },
    ],
  },
  {
    title: "MIS Office",
    roles: ["technician", "admin"],
    items: [
      {
        href: "/requests?scope=all",
        label: "Requests",
        icon: ListChecksIcon,
        badge: "requests",
        match: (p, s) => p === "/requests" && ["all", "assigned", "unassigned"].includes(s.get("scope") ?? ""),
      },
      { href: "/messages", label: "Messages", icon: MessagesSquareIcon, badge: "messages" },
      { href: "/equipment", label: "Inventory", icon: MonitorSmartphoneIcon },
      { href: "/maintenance", label: "Maintenance schedule", icon: CalendarCheckIcon },
      { href: "/checklists", label: "ICT checklists", icon: ClipboardCheckIcon },
      { href: "/reports", label: "Reports", icon: BarChart3Icon },
    ],
  },
  {
    title: "Administration",
    roles: ["admin"],
    items: [
      { href: "/admin/users", label: "Users", icon: UsersIcon },
      { href: "/admin/password-requests", label: "Password requests", icon: KeyRoundIcon, badge: "resets" },
      { href: "/admin/departments", label: "Offices", icon: Building2Icon },
      { href: "/admin/categories", label: "Categories", icon: FolderTreeIcon },
      { href: "/admin/site", label: "Landing page", icon: GlobeIcon },
    ],
  },
  { items: [{ href: "/profile", label: "My Profile", icon: UserCogIcon }] },
];

function NavLinks({ role, badges, onNavigate }: { role: Role; badges?: NavBadges; onNavigate?: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams();
  return (
    <nav className="flex flex-col gap-5">
      {SECTIONS.filter((s) => !s.roles || s.roles.includes(role)).map((section, i) => (
        <div key={i} className="flex flex-col gap-1">
          {section.title && (
            <p className="px-3 pb-1 text-[11px] font-bold tracking-widest text-[var(--sb-title,var(--muted-foreground))] uppercase">
              {section.title}
            </p>
          )}
          {section.items.filter((item) => !item.roles || item.roles.includes(role)).map((item) => {
            const active = item.match
              ? item.match(pathname, search)
              : pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--sb-active-bg,var(--brand-purple-soft))] text-[var(--sb-active-fg,var(--brand-purple))]"
                    : "text-[var(--sb-muted,var(--muted-foreground))] hover:bg-[var(--sb-hover,var(--muted))] hover:text-[var(--sb-fg,var(--foreground))]",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="flex-1">{item.label}</span>
                {item.badge && (badges?.[item.badge] ?? 0) > 0 && (
                  <span className="rounded-full bg-[var(--sb-badge-bg,var(--brand-purple))] px-1.5 py-px text-[11px] font-bold text-[var(--sb-badge-fg,#fff)]">
                    {badges![item.badge] > 99 ? "99+" : badges![item.badge]}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function SidebarNav({ role, badges }: { role: Role; badges?: NavBadges }) {
  return <NavLinks role={role} badges={badges} />;
}

export function MobileNav({ role, badges, color }: { role: Role; badges?: NavBadges; color?: string | null }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-xl lg:hidden" aria-label="Open menu">
          <MenuIcon aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-card p-4" style={{ ...sidebarVars(color), backgroundColor: color ?? undefined }}>
        <SheetHeader className="px-0">
          <SheetTitle className="text-[var(--sb-fg,var(--brand-purple))]">MIServe</SheetTitle>
        </SheetHeader>
        <NavLinks role={role} badges={badges} />
      </SheetContent>
    </Sheet>
  );
}
