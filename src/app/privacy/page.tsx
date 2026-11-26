import type { Metadata } from "next";
import { getSettings } from "@/lib/public-content";
import { PublicShell } from "@/components/landing/public-shell";

export const metadata: Metadata = { title: "Data Privacy" };

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Guidelines on Data Collection &amp; Privacy</h1>
        <p className="mt-6 leading-relaxed text-foreground/90">
          MIServe collects only the necessary personal information to process IT support requests and improve our
          services. All data is handled in accordance with the Philippine Data Privacy Act of 2012 (RA 10173). Your
          information is kept confidential, used solely for support purposes, and is not shared with unauthorized
          parties. You have the right to access, correct, or request deletion of your data. For concerns, contact{" "}
          <a href={`mailto:${s.contactEmail}`} className="font-medium text-brand-purple-400 underline">
            {s.contactEmail}
          </a>
          .
        </p>
        <h2 className="mt-10 text-xl font-bold text-foreground">What we collect on a request</h2>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-foreground/90">
          <li>Your name, email, contact number, classification (student, faculty or staff) and ID number</li>
          <li>Your office or department and where the problem is</li>
          <li>The description of the problem and any files you attach</li>
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          {s.officeName}, {s.campusName}
        </p>
      </article>
    </PublicShell>
  );
}
