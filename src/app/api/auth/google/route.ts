import { cookies } from "next/headers";
import { OAUTH_COOKIE, authUrl, googleConfig, newOAuthState, safeNext } from "@/lib/google-auth";

export async function GET(req: Request) {
  const cfg = googleConfig();
  const base = process.env.APP_URL || req.url;
  if (!cfg) return Response.redirect(new URL("/login?error=google-off", base), 303);
  const next = safeNext(new URL(req.url).searchParams.get("next")) ?? "";
  const { state, verifier, challenge } = newOAuthState();
  (await cookies()).set(OAUTH_COOKIE, `${state}.${verifier}.${Buffer.from(next).toString("base64url")}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return Response.redirect(authUrl(cfg, state, challenge), 303);
}
