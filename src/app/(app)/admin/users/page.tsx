import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { SearchIcon, ShieldCheckIcon, UserCheckIcon, UserXIcon, UsersIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { activeDepartments } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { PersonCell, StatTile, StatusPill, tableHeadRow } from "@/components/account-bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { CreateUserDialog, EditUserDialog } from "./user-dialogs";

export const metadata: Metadata = { title: "Users" };

const ROLE_LABEL = { requester: "Requester", technician: "MIS Technician", admin: "Administrator" } as const;
const TABS = [
  { key: "all", label: "All" },
  { key: "staff", label: "MIS staff" },
  { key: "requesters", label: "Requesters" },
  { key: "off", label: "Deactivated" },
] as const;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireUser(["admin"]);
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = one(sp.q)?.trim().slice(0, 100) ?? "";
  const tab = TABS.find((t) => t.key === one(sp.show))?.key ?? "all";
  const like = q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null;
  const { users, departments } = schema;

  const conds: SQL[] = [];
  if (like) conds.push(or(ilike(users.fullName, like), ilike(users.email, like), ilike(users.idNumber, like))!);
  if (tab === "staff") conds.push(inArray(users.role, ["technician", "admin"]));
  if (tab === "requesters") conds.push(eq(users.role, "requester"));
  if (tab === "off") conds.push(eq(users.active, false));

  const [rows, depts, [stats]] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        position: users.position,
        requesterType: users.requesterType,
        idNumber: users.idNumber,
        phone: users.phone,
        active: users.active,
        createdAt: users.createdAt,
        departmentId: users.departmentId,
        department: departments.name,
        google: sql<boolean>`${users.googleId} is not null`,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(sql`case ${users.role} when 'admin' then 0 when 'technician' then 1 else 2 end`, asc(users.fullName))
      .limit(300),
    activeDepartments(),
    db
      .select({
        total: count(),
        staff: sql<number>`count(*) filter (where ${users.role} <> 'requester')`.mapWith(Number),
        active: sql<number>`count(*) filter (where ${users.active})`.mapWith(Number),
        off: sql<number>`count(*) filter (where not ${users.active})`.mapWith(Number),
      })
      .from(users),
  ]);
  const href = (show: string) => {
    const p = new URLSearchParams();
    if (show !== "all") p.set("show", show);
    if (q) p.set("q", q);
    const s = p.toString();
    return `/admin/users${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Users" description="Open an account to see its own page: workload, requests and activity.">
        <CreateUserDialog departments={depts} />
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="All accounts" value={stats.total} icon={UsersIcon} />
        <StatTile label="MIS staff" value={stats.staff} icon={ShieldCheckIcon} />
        <StatTile label="Active" value={stats.active} icon={UserCheckIcon} />
        <StatTile label="Deactivated" value={stats.off} icon={UserXIcon} />
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Filter accounts" className="flex w-fit flex-wrap gap-1 rounded-lg bg-muted p-1">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={href(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === t.key ? "bg-card text-brand-purple shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="flex gap-2 md:w-96" action="/admin/users">
          {tab !== "all" && <input type="hidden" name="show" value={tab} />}
          <div className="relative flex-1">
            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="Search name, email or ID" className="pl-9" aria-label="Search accounts" />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className={tableHeadRow}>
              <TableHead className="pl-4">Account</TableHead>
              <TableHead className="hidden md:table-cell">Office</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden sm:table-cell">Status</TableHead>
              <TableHead className="hidden lg:table-cell">Joined</TableHead>
              <TableHead className="pr-4 text-right">
                <span className="sr-only">Manage</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  {q ? "No accounts match that search." : "No accounts here."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="max-w-72 pl-4">
                  <Link href={`/admin/users/${u.id}`} className="block rounded-lg hover:[&_p:first-child]:text-brand-purple hover:[&_p:first-child]:underline">
                    <PersonCell
                      name={u.id === me.id ? `${u.fullName} (you)` : u.fullName}
                      email={u.email}
                      sub={u.google ? "Google linked" : u.idNumber}
                    />
                  </Link>
                </TableCell>
                <TableCell className="hidden max-w-56 truncate md:table-cell">{u.department ?? "—"}</TableCell>
                <TableCell>
                  <StatusPill tone={u.role === "admin" ? "brand" : u.role === "technician" ? "warning" : "muted"}>
                    {ROLE_LABEL[u.role]}
                  </StatusPill>
                  {(u.position || (u.role === "requester" && u.requesterType)) && (
                    <span className="mt-1 block text-xs capitalize text-muted-foreground">
                      {u.position ?? u.requesterType}
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <StatusPill tone={u.active ? "success" : "danger"}>{u.active ? "Active" : "Deactivated"}</StatusPill>
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">{fmtDate(u.createdAt)}</TableCell>
                <TableCell className="pr-4 text-right">
                  <EditUserDialog user={u} departments={depts} isMe={u.id === me.id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
