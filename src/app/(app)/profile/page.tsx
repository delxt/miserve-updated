import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { Building2Icon, CalendarIcon, MailIcon, PhoneIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { activeDepartments } from "@/lib/queries";
import { fmtDate, initials } from "@/lib/format";
import { StatusPill } from "@/components/account-bits";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordForm, ProfileForm } from "./profile-forms";

export const metadata: Metadata = { title: "My profile" };

const ROLE_LABEL = { requester: "Requester", technician: "MIS Technician", admin: "Administrator" } as const;

export default async function ProfilePage() {
  const user = await requireUser();
  const [[me], departments] = await Promise.all([
    db
      .select({
        fullName: schema.users.fullName,
        email: schema.users.email,
        phone: schema.users.phone,
        idNumber: schema.users.idNumber,
        position: schema.users.position,
        role: schema.users.role,
        requesterType: schema.users.requesterType,
        googleId: schema.users.googleId,
        createdAt: schema.users.createdAt,
        departmentId: schema.users.departmentId,
        department: schema.departments.name,
      })
      .from(schema.users)
      .leftJoin(schema.departments, eq(schema.users.departmentId, schema.departments.id))
      .where(eq(schema.users.id, user.id))
      .limit(1),
    activeDepartments(),
  ]);

  const facts: [React.ElementType, string, string | null][] = [
    [MailIcon, "Email", me.email],
    [PhoneIcon, "Mobile", me.phone],
    [Building2Icon, "Office", me.department],
    [CalendarIcon, "Member since", fmtDate(me.createdAt)],
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Profile card (Watermelon profile-card pattern) */}
      <Card className="overflow-hidden py-0">
        <div className="h-24 bg-gradient-to-r from-brand-purple via-brand-purple-deep to-brand-midnight sm:h-28" aria-hidden />
        <CardContent className="flex flex-col gap-5 px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-10 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Avatar className="size-20 ring-4 ring-card">
                <AvatarFallback className="bg-brand-purple-soft text-2xl font-bold text-brand-purple">
                  {initials(me.fullName)}
                </AvatarFallback>
              </Avatar>
              <div className="sm:pb-1">
                <h1 className="text-2xl font-bold sm:text-3xl">{me.fullName}</h1>
                <p className="text-sm text-muted-foreground">{me.position ?? ROLE_LABEL[me.role]}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:pb-1">
              <StatusPill tone={me.role === "admin" ? "brand" : me.role === "technician" ? "warning" : "muted"}>
                {ROLE_LABEL[me.role]}
              </StatusPill>
              <StatusPill tone={me.googleId ? "success" : "muted"}>
                {me.googleId ? "Google linked" : "Password sign-in"}
              </StatusPill>
            </div>
          </div>
          <dl className="grid gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4">
            {facts.map(([Icon, k, v]) => (
              <div key={k} className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="truncate text-sm font-medium">{v || "—"}</dd>
                </div>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit your profile</CardTitle>
            <CardDescription>
              {me.role === "requester"
                ? "Used on your requests, so forms are filled in for you."
                : "Your name and position are printed on request forms you check."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileForm
              me={{ ...me, departmentId: me.departmentId ? String(me.departmentId) : "" }}
              departments={departments}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Change password</CardTitle>
            <CardDescription>Other devices will be signed out.</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
