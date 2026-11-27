import { cookies } from "next/headers";
import { OAUTH_COOKIE, authUrl, googleConfig, newOAuthState } from "@/lib/google-auth";

export async function GET(req: Request) {
  const cfg = googleConfig();
  if (!cfg) return Response.redirect(new URL("/login?error=google-off", process.env.APP_URL || req.url), 303);
  const { state, verifier, challenge } = newOAuthState();
  (await cookies()).set(OAUTH_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return Response.redirect(authUrl(cfg, state, challenge), 303);
}
