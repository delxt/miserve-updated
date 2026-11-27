import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { KeyRoundIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { ApproveResetButton, RejectResetButton } from "@/components/reset-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Password requests" };

const STATUS = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "secondary" },
} as const;

export default async function PasswordRequestsPage() {
  await requireUser(["admin"]);
  const { passwordResetRequests: p, users } = schema;
  const handler = alias(users, "handler");
  const rows = await db
    .select({ p, name: users.fullName, role: users.role, handler: handler.fullName })
    .from(p)
    .innerJoin(users, eq(p.userId, users.id))
    .leftJoin(handler, eq(p.handledById, handler.id))
    .orderBy(desc(p.createdAt))
    .limit(200);
  const pending = rows.filter((r) => r.p.status === "pending").length;

  return (
    <>
      <PageHeader
        title="Password requests"
        description={pending ? `${pending} waiting for you. Approve only after you're sure who is asking.` : "People who forgot their password ask here."}
      />
      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Account</TableHead>
              <TableHead className="hidden md:table-cell">Reason</TableHead>
              <TableHead className="hidden sm:table-cell">Asked</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-4 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                  <KeyRoundIcon className="mx-auto mb-2 size-8 opacity-50" aria-hidden />
                  No password requests.
                </TableCell>
              </TableRow>
            )}
            {rows.map(({ p: r, name, handler: by }) => (
              <TableRow key={r.id}>
                <TableCell className="pl-4">
                  <span className="block font-medium">{name}</span>
                  <span className="block text-xs text-muted-foreground">{r.email}</span>
                </TableCell>
                <TableCell className="hidden max-w-72 md:table-cell">
                  <span className="line-clamp-2 text-sm">{r.reason ?? "—"}</span>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{fmtDateTime(r.createdAt)}</TableCell>
                <TableCell>
                  <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
                  {by && <span className="mt-1 block text-xs text-muted-foreground">by {by}</span>}
                </TableCell>
                <TableCell className="pr-4 text-right whitespace-nowrap">
                  {r.status === "pending" ? (
                    <div className="flex justify-end gap-1">
                      <RejectResetButton id={r.id} />
                      <ApproveResetButton id={r.id} name={name} email={r.email} />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">{r.adminNotes ?? ""}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
