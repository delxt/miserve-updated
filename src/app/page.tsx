import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { allowedDomain } from "@/lib/google-auth";
import { activeCategories, activeDepartments } from "@/lib/queries";
import { activeFaqs, activeTeam, galleryWithPhotos, getSettings, landingStats } from "@/lib/public-content";
import { PUBLIC_LIMITS } from "@/lib/uploads";
import { isStaff } from "@/lib/workflow";
import { GoogleButton } from "@/components/google-button";
import { Card, CardContent } from "@/components/ui/card";
import { Faq } from "@/components/landing/faq";
import { Gallery } from "@/components/landing/gallery";
import { AccountBand, CtaBanner, Hero, Steps } from "@/components/landing/home";
import { LandingMotion } from "@/components/landing/motion";
import { RequestForm } from "@/components/landing/request-form";
import { SectionTitle, Services, Team } from "@/components/landing/sections";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";

export default async function Home() {
  const [user, stats, categories, departments, team, faqs, albums, settings] = await Promise.all([
    getCurrentUser(),
    landingStats(),
    activeCategories(),
    activeDepartments(),
    activeTeam(),
    activeFaqs(),
    galleryWithPhotos(),
    getSettings(),
  ]);
  const domain = allowedDomain();
  const staff = !!user && isStaff(user.role);
  // A signed-in requester gets their details filled in on the form.
  const [me] =
    user && !staff
      ? await db
          .select({
            fullName: schema.users.fullName,
            email: schema.users.email,
            phone: schema.users.phone,
            idNumber: schema.users.idNumber,
            departmentId: schema.users.departmentId,
            requesterType: schema.users.requesterType,
          })
          .from(schema.users)
          .where(eq(schema.users.id, user.id))
          .limit(1)
      : [];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <noscript>
        <style>{`.hero-item{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <SiteHeader user={user ? { fullName: user.fullName, staff } : null} />
      <LandingMotion>
        <main>
          <Hero stats={stats} signedIn={!!user} domain={domain} />
          <AccountBand signedIn={!!user} domain={domain} />
          <Steps />

          <section id="request" className="bg-muted/70 py-20">
            <div className="mx-auto max-w-5xl px-4">
              <SectionTitle
                eyebrow="Ask for help"
                title="Send a support request"
                sub="Fill in the form and you'll get a ticket number right away, so you can follow your request."
              />
              {!user && (
                <div
                  data-reveal
                  className="mb-4 flex flex-col items-start justify-between gap-3 rounded-xl bg-card px-5 py-4 ring-1 ring-black/[0.04] sm:flex-row sm:items-center"
                >
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">Have a BISU account?</span> Sign in to fill this in
                    faster and keep all your requests together.
                  </p>
                  <GoogleButton next="/#request" className="shrink-0" />
                </div>
              )}
              {me && (
                <p data-reveal className="mb-4 rounded-xl bg-brand-purple-soft px-5 py-3 text-sm text-brand-purple">
                  Signed in as <span className="font-semibold">{me.email}</span>. This request will appear in{" "}
                  <Link href="/requests?scope=mine" className="font-semibold underline underline-offset-4">
                    My requests
                  </Link>
                  .
                </p>
              )}
              <Card data-reveal className="rounded-2xl">
                <CardContent className="p-5 sm:p-8">
                  <RequestForm
                    categories={categories}
                    departments={departments}
                    maxFiles={PUBLIC_LIMITS.maxFiles}
                    maxMb={PUBLIC_LIMITS.maxBytes / 1024 / 1024}
                    me={me ?? null}
                    onBehalf={staff}
                  />
                </CardContent>
              </Card>
            </div>
          </section>

          <Services />
          {albums.length > 0 && (
            <section id="gallery" className="bg-card py-20">
              <div className="mx-auto max-w-6xl px-4">
                <SectionTitle
                  eyebrow="Trainings"
                  title="Training gallery"
                  sub="IT trainings and workshops we have run. Open an album to see the photos."
                />
                <Gallery albums={albums} />
              </div>
            </section>
          )}
          <Team members={team} />

          {faqs.length > 0 && (
            <section id="faq" className="py-20">
              <div className="mx-auto max-w-3xl px-4">
                <SectionTitle eyebrow="Help center" title="Frequently asked questions" />
                <div data-reveal>
                  <Faq items={faqs} />
                </div>
              </div>
            </section>
          )}

          <CtaBanner email={settings.contactEmail} />
        </main>
      </LandingMotion>
      <SiteFooter settings={settings} />
    </div>
  );
}
