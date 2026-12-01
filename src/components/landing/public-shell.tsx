import { getCurrentUser } from "@/lib/auth";
import { landingVars } from "@/lib/landing-theme";
import { getSettings } from "@/lib/public-content";
import { isStaff } from "@/lib/workflow";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Header + footer for public pages other than the landing page. */
export async function PublicShell({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  return (
    <div className="lp-theme flex min-h-screen flex-col bg-background" style={landingVars(settings)}>
      <SiteHeader user={user ? { fullName: user.fullName, staff: isStaff(user.role) } : null} />
      <main className="flex-1">{children}</main>
      <SiteFooter settings={settings} />
    </div>
  );
}
