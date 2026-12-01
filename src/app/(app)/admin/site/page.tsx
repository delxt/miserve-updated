import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { ExternalLinkIcon } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/public-content";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlbumForm, FaqForm, PhotoThumb, SettingsForm, TeamForm } from "./site-forms";
import { LandingColorsForm } from "./landing-colors-form";

export const metadata: Metadata = { title: "Landing page" };

export default async function SiteContentPage() {
  await requireUser(["admin"]);
  const { teamMembers, faqs, galleryAlbums, galleryPhotos } = schema;
  const [settings, team, faqRows, albums, photos] = await Promise.all([
    getSettings(),
    db.select().from(teamMembers).orderBy(asc(teamMembers.sortOrder), asc(teamMembers.id)),
    db.select().from(faqs).orderBy(asc(faqs.sortOrder), asc(faqs.id)),
    db.select().from(galleryAlbums).orderBy(desc(galleryAlbums.createdAt)),
    db.select().from(galleryPhotos).orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.id)),
  ]);

  return (
    <>
      <PageHeader title="Landing page" description="Edit what visitors see on the public MIServe page.">
        <Button variant="outline" asChild>
          <Link href="/" target="_blank">
            <ExternalLinkIcon aria-hidden /> View page
          </Link>
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact & office</CardTitle>
            <CardDescription>Shown in the footer, the assistance box and the printed request form.</CardDescription>
          </CardHeader>
          <CardContent>
            <SettingsForm settings={settings} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Colors</CardTitle>
            <CardDescription>The top navigation bar and the main buttons on the public pages. Text color adjusts so it stays readable.</CardDescription>
          </CardHeader>
          <CardContent>
            <LandingColorsForm navColor={settings.navColor} buttonColor={settings.buttonColor} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Our Team</CardTitle>
            <CardDescription>Photos are optional; initials are shown without one. Lower order shows first.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {team.map((m) => (
              <TeamForm key={m.id} member={m} />
            ))}
            <TeamForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Training Gallery</CardTitle>
            <CardDescription>Albums with their photos. Up to 6 photos per upload, 8 MB each.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {albums.map((a) => (
              <div key={a.id} className="rounded-lg border p-4">
                <AlbumForm album={a} />
                {photos.some((p) => p.albumId === a.id) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {photos
                      .filter((p) => p.albumId === a.id)
                      .map((p) => (
                        <PhotoThumb key={p.id} id={p.id} path={p.path} />
                      ))}
                  </div>
                )}
              </div>
            ))}
            <div className="rounded-lg border border-dashed p-4">
              <p className="mb-3 text-sm font-medium">New album</p>
              <AlbumForm />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">FAQs</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {faqRows.map((f) => (
              <FaqForm key={f.id} faq={f} />
            ))}
            <FaqForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
