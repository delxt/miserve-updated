import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { ArrowLeftIcon, CheckCircle2Icon, CircleDashedIcon, ExternalLinkIcon, ImageIcon, Trash2Icon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { deleteInventoryForm } from "@/app/actions/inventory-forms";
import { PageHeader } from "@/components/page-header";
import { FormDialog } from "@/components/form-dialog";
import { AcceptAll, CopyLink, FormActiveSwitch, ItemReview } from "@/components/inventory-form-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory form" };

const CONDITION = {
  serviceable: { label: "Working", cls: "bg-emerald-50 text-emerald-700" },
  needs_repair: { label: "Needs repair", cls: "bg-amber-50 text-amber-800" },
  unserviceable: { label: "Not working", cls: "bg-red-50 text-red-700" },
} as const;
const STATUS = {
  pending: { label: "Waiting for approval", cls: "bg-brand-gold-soft text-brand-midnight" },
  added: { label: "Added", cls: "bg-emerald-50 text-emerald-700" },
  updated: { label: "Updated existing", cls: "bg-sky-50 text-sky-800" },
  rejected: { label: "Not approved", cls: "bg-muted text-muted-foreground" },
} as const;

export default async function InventoryFormDetail({ params, searchParams }: PageProps<"/equipment/forms/[id]">) {
  const user = await requireUser(["technician", "admin"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const showAll = (await searchParams).show === "all";
  const { inventoryForms: f, inventorySubmissions: s, inventorySubmissionItems: it, departments, equipment } = schema;
  const [form] = await db.select().from(f).where(eq(f.id, id)).limit(1);
  if (!form) notFound();

  const [offices, submissions] = await Promise.all([
    db
      .select({ id: departments.id, name: departments.name })
      .from(departments)
      .where(eq(departments.active, true))
      .orderBy(asc(departments.name)),
    db
      .select({ s, office: departments.name })
      .from(s)
      .leftJoin(departments, eq(s.departmentId, departments.id))
      .where(eq(s.formId, id))
      .orderBy(desc(s.createdAt)),
  ]);
  const subIds = submissions.map((x) => x.s.id);
  const itemRows = subIds.length ? await db.select().from(it).where(inArray(it.submissionId, subIds)).orderBy(asc(it.id)) : [];

  // Existing inventory items with the same serial or property number.
  const keys = itemRows.filter((x) => x.status === "pending").flatMap((x) => [x.serialNo, x.propertyNo]).filter(Boolean) as string[];
  const matches = keys.length
    ? await db
        .select({ id: equipment.id, name: equipment.name, serialNo: equipment.serialNo, propertyNo: equipment.propertyNo })
        .from(equipment)
        .where(
          or(
            inArray(sql`lower(${equipment.serialNo})`, keys.map((k) => k.toLowerCase())),
            inArray(sql`lower(${equipment.propertyNo})`, keys.map((k) => k.toLowerCase())),
          ),
        )
    : [];
  const matchFor = (x: (typeof itemRows)[number]) =>
    matches.find(
      (m) =>
        (x.serialNo && m.serialNo?.toLowerCase() === x.serialNo.toLowerCase()) ||
        (x.propertyNo && m.propertyNo?.toLowerCase() === x.propertyNo.toLowerCase()),
    );

  const respondedBy = new Map<number, number>();
  for (const x of submissions) if (x.s.departmentId) respondedBy.set(x.s.departmentId, (respondedBy.get(x.s.departmentId) ?? 0) + itemRows.filter((i) => i.submissionId === x.s.id).length);
  const pendingCount = itemRows.filter((x) => x.status === "pending").length;
  const responded = offices.filter((o) => respondedBy.has(o.id)).length;

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/equipment/forms">
          <ArrowLeftIcon aria-hidden /> All inventory forms
        </Link>
      </Button>
      <PageHeader title={form.title} description={`${responded} of ${offices.length} offices sent a list · ${itemRows.length} items · ${pendingCount} waiting for your approval`}>
        <FormActiveSwitch id={form.id} active={form.active} />
        <Button variant="outline" asChild>
          <Link href={`/inventory-form/${form.token}`} target="_blank">
            <ExternalLinkIcon aria-hidden /> Open form
          </Link>
        </Button>
        {user.role === "admin" && (
          <FormDialog
            danger
            title={`Delete "${form.title}"?`}
            description="The form, its link and the lists offices sent are removed. Items already added to the inventory stay."
            submitLabel="Delete form"
            action={deleteInventoryForm}
            trigger={
              <Button variant="destructive">
                <Trash2Icon aria-hidden /> Delete
              </Button>
            }
          >
            <input type="hidden" name="id" value={form.id} />
          </FormDialog>
        )}
      </PageHeader>

      {!form.active && (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          This form is <span className="font-semibold">closed</span>. Offices who open the link see “This form is closed”. Switch it on to accept lists again.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <Card className="h-fit gap-0 py-0">
          <CardHeader className="border-b py-5">
            <CardTitle className="text-base">Links for each office</CardTitle>
            <CardDescription>Copy and send. The office is already filled in on its link.</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[70vh] overflow-y-auto px-0">
            <ul className="divide-y divide-border">
              {offices.map((o) => {
                const n = respondedBy.get(o.id);
                return (
                  <li key={o.id} className="flex items-center gap-3 px-5 py-2.5">
                    {n !== undefined ? (
                      <CheckCircle2Icon className="size-4 shrink-0 text-success" aria-label="Sent a list" />
                    ) : (
                      <CircleDashedIcon className="size-4 shrink-0 text-muted-foreground" aria-label="Not yet" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{o.name}</p>
                      <p className="text-xs text-muted-foreground">{n !== undefined ? `${n} item${n === 1 ? "" : "s"} sent` : "Not yet"}</p>
                    </div>
                    <CopyLink path={`/inventory-form/${form.token}?office=${o.id}`} label="Copy" />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Lists sent by offices</h2>
            <div className="flex rounded-lg bg-muted p-1 text-sm">
              <Link href={`/equipment/forms/${id}`} className={cn("rounded-md px-3 py-1 font-medium", !showAll ? "bg-card text-brand-purple shadow-sm" : "text-muted-foreground")}>
                Waiting for approval
              </Link>
              <Link href={`/equipment/forms/${id}?show=all`} className={cn("rounded-md px-3 py-1 font-medium", showAll ? "bg-card text-brand-purple shadow-sm" : "text-muted-foreground")}>
                All
              </Link>
            </div>
          </div>
          {submissions.length === 0 && (
            <p className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
              No lists yet. Send the office links on the left.
            </p>
          )}
          {submissions.map(({ s: sub, office }) => {
            const list = itemRows.filter((x) => x.submissionId === sub.id && (showAll || x.status === "pending"));
            const pending = itemRows.filter((x) => x.submissionId === sub.id && x.status === "pending").length;
            if (!list.length) return null;
            return (
              <Card key={sub.id} className="gap-0 py-0">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b py-4">
                  <div>
                    <CardTitle className="text-base">{office ?? "No office"}</CardTitle>
                    <CardDescription>
                      Sent by {sub.submitterName}
                      {sub.submitterEmail ? ` (${sub.submitterEmail})` : ""} · {fmtDateTime(sub.createdAt)}
                    </CardDescription>
                  </div>
                  {pending > 0 && <AcceptAll submissionId={sub.id} count={pending} />}
                </CardHeader>
                <ul className="divide-y divide-border">
                  {list.map((x) => {
                    const m = x.status === "pending" ? matchFor(x) : undefined;
                    const cond = CONDITION[x.condition as keyof typeof CONDITION] ?? CONDITION.serviceable;
                    return (
                      <li key={x.id} className="flex flex-col gap-3 p-4 sm:flex-row">
                        {x.photoPath ? (
                          <a href={`/media/${x.photoPath}`} target="_blank" className="shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/media/${x.photoPath}`} alt={x.name} className="size-24 rounded-lg object-cover ring-1 ring-black/5" />
                          </a>
                        ) : (
                          <span className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <ImageIcon className="size-6 opacity-50" aria-label="No photo" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{x.name}</p>
                            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", cond.cls)}>{cond.label}</span>
                            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS[x.status].cls)}>{STATUS[x.status].label}</span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {[x.type, x.propertyNo && `Prop. ${x.propertyNo}`, x.serialNo && `S/N ${x.serialNo}`, x.holderName && `held by ${x.holderName}`, x.location]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {x.notes && <p className="mt-1 text-sm">{x.notes}</p>}
                          {m && (
                            <p className="mt-1 text-xs text-sky-800">
                              Already in the inventory as{" "}
                              <Link href={`/equipment/${m.id}`} className="font-semibold underline">
                                {m.name}
                              </Link>{" "}
                              — “Approve &amp; update existing” refreshes its holder, room, condition and photo.
                            </p>
                          )}
                          {x.equipmentId && x.status !== "pending" && (
                            <Link href={`/equipment/${x.equipmentId}`} className="mt-1 inline-block text-xs font-semibold text-brand-purple hover:underline">
                              Open in inventory
                            </Link>
                          )}
                          {x.status === "pending" && (
                            <div className="mt-3">
                              <ItemReview id={x.id} hasMatch={!!m} />
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
          {!showAll && submissions.length > 0 && pendingCount === 0 && (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">All caught up — every item has been reviewed.</p>
          )}
        </div>
      </div>
    </div>
  );
}
