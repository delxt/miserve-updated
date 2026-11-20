import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/public-content";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Header + footer for public pages other than the landing page. */
export async function PublicShell({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  return (
    <div className="flex min-h-screen flex-col bg-brand-50/40">
      <SiteHeader signedIn={!!user} />
      <main className="flex-1">{children}</main>
      <SiteFooter settings={settings} />
    </div>
  );
}
