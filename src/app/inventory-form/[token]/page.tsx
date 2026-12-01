import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { LockIcon } from "lucide-react";
import { db, schema } from "@/db";
import { PublicShell } from "@/components/landing/public-shell";
import { InventoryPublicForm } from "@/components/inventory-public-form";

export const metadata: Metadata = { title: "ICT inventory form", robots: { index: false, follow: false } };

export default async function InventoryFormPage({ params, searchParams }: PageProps<"/inventory-form/[token]">) {
  const { token } = await params;
  const officeRaw = (await searchParams).office;
  const officeId = Number(Array.isArray(officeRaw) ? officeRaw[0] : officeRaw) || null;
  const [f] = await db.select().from(schema.inventoryForms).where(eq(schema.inventoryForms.token, token)).limit(1);
  const offices = await db
    .select({ id: schema.departments.id, name: schema.departments.name })
    .from(schema.departments)
    .where(eq(schema.departments.active, true))
    .orderBy(asc(schema.departments.name));
  const office = offices.find((o) => o.id === officeId) ?? null;

  return (
    <PublicShell>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:py-14">
        {!f || !f.active ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
            <LockIcon className="size-10 text-muted-foreground" aria-hidden />
            <h1 className="text-2xl font-bold">{f ? "This form is closed" : "Form not found"}</h1>
            <p className="text-muted-foreground">
              {f ? "The MIS office is not collecting inventory lists right now." : "Check the link the MIS office sent you."}
            </p>
          </div>
        ) : (
          <>
            <div>
              <span className="inline-flex rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-semibold text-brand-purple">
                MIS Office · ICT inventory
              </span>
              <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{f.title}</h1>
              <p className="mt-2 text-muted-foreground">
                {office ? `For ${office.name}. ` : ""}List the computers, printers and other ICT items your office uses. A photo of
                each one helps a lot — tap the camera box on your phone.
              </p>
            </div>
            <InventoryPublicForm token={token} offices={offices} officeId={office?.id ?? null} instructions={f.instructions} />
          </>
        )}
      </div>
    </PublicShell>
  );
}
