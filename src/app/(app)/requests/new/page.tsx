import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { activeCategories, activeDepartments } from "@/lib/queries";
import { MAX_FILES, MAX_FILE_BYTES } from "@/lib/uploads";
import { isStaff } from "@/lib/workflow";
import { PageHeader } from "@/components/page-header";
import { RequestForm } from "@/components/landing/request-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "New request" };

export default async function NewRequestPage() {
  const user = await requireUser();
  const [categories, departments] = await Promise.all([activeCategories(), activeDepartments()]);
  const staff = isStaff(user.role);
  return (
    <>
      <PageHeader
        title={staff ? "File a request for someone" : "Request MIS support"}
        description={
          staff
            ? "For walk-ins and phone calls. Enter the requester's details; the request goes straight into the queue."
            : "Tell us what is wrong. The MIS office will review it and assign a technician."
        }
      />
      <Card>
        <CardContent className="p-5 sm:p-8">
          <RequestForm
            categories={categories}
            departments={departments}
            maxFiles={MAX_FILES}
            maxMb={MAX_FILE_BYTES / 1024 / 1024}
            onBehalf={staff}
          />
        </CardContent>
      </Card>
    </>
  );
}
