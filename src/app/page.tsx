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
    <div className="flex min-h-screen flex-col bg-white">
      <noscript>
        <style>{`.hero-item{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <SiteHeader signedIn={!!user} />
      <LandingMotion>
        <main>
          <Hero stats={stats} />

          <section id="request" className="bg-brand-50/40 py-20">
            <div className="mx-auto max-w-5xl px-4">
              <SectionTitle
                title="Submit a Support Request"
                sub="No account needed. Fill in the form and you'll get a ticket number you can use to follow your request."
              />
              <Card data-reveal className="border-brand-100 shadow-xl shadow-brand-700/5">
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
            <section id="gallery" className="bg-white py-20">
              <div className="mx-auto max-w-6xl px-4">
                <SectionTitle
                  title="Training Gallery"
                  sub="Explore our conducted IT training sessions and workshops. Click on any album to view the photos."
                />
                <Gallery albums={albums} />
              </div>
            </section>
          )}

          <Services />
          <Team members={team} />

          {faqs.length > 0 && (
            <section id="faq" className="bg-white py-20">
              <div className="mx-auto max-w-3xl px-4">
                <SectionTitle title="Frequently Asked Questions" />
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
