import { getCurrentUser } from "@/lib/auth";
import { activeCategories, activeDepartments } from "@/lib/queries";
import { activeFaqs, activeTeam, galleryWithPhotos, getSettings, landingStats } from "@/lib/public-content";
import { PUBLIC_LIMITS } from "@/lib/uploads";
import { Card, CardContent } from "@/components/ui/card";
import { Faq } from "@/components/landing/faq";
import { Gallery } from "@/components/landing/gallery";
import { Hero } from "@/components/landing/hero";
import { LandingMotion } from "@/components/landing/motion";
import { RequestForm } from "@/components/landing/request-form";
import { Assistance, SectionTitle, Services, Team } from "@/components/landing/sections";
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

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <noscript>
        <style>{`.hero-item{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <SiteHeader signedIn={!!user} />
      <LandingMotion>
        <main>
          <Hero stats={stats} />

          <section id="request" className="bg-background py-20">
            <div className="mx-auto max-w-5xl px-4">
              <SectionTitle
                eyebrow="Ask for help"
                title="Send a support request"
                sub="No account needed. Fill in the form and you'll get a ticket number right away, so you can follow your request."
              />
              <Card data-reveal className="rounded-2xl">
                <CardContent className="p-5 sm:p-8">
                  <RequestForm
                    categories={categories}
                    departments={departments}
                    maxFiles={PUBLIC_LIMITS.maxFiles}
                    maxMb={PUBLIC_LIMITS.maxBytes / 1024 / 1024}
                  />
                </CardContent>
              </Card>
            </div>
          </section>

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

          <Services />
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

          <Assistance email={settings.contactEmail} />
        </main>
      </LandingMotion>
      <SiteFooter settings={settings} />
    </div>
  );
}
