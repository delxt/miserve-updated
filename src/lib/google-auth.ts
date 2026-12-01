import "server-only";
import { createHash, randomBytes } from "node:crypto";

/**
 * Google sign-in (OAuth 2.0 code flow with PKCE) for BISU accounts. MIS staff sign in to
 * their existing accounts; anyone else with a BISU email gets a requester account so they
 * can follow all their requests. Off unless GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and
 * APP_URL are set.
 */
export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!clientId || !clientSecret || !appUrl) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${appUrl}/api/auth/google/callback`,
    domain: allowedDomain(),
  };
}

/** Only emails at this domain may sign in with Google (default bisu.edu.ph). */
export function allowedDomain() {
  return (process.env.GOOGLE_HOSTED_DOMAIN || "bisu.edu.ph").toLowerCase().replace(/^@/, "");
}

export function emailAllowed(email: string) {
  return email.toLowerCase().endsWith(`@${allowedDomain()}`);
}

export const OAUTH_COOKIE = "miserve_google_oauth";

export function newOAuthState() {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { state, verifier, challenge };
}

/** Only same-site paths, so the sign-in can't be used to send people elsewhere. */
export function safeNext(v: string | null | undefined) {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  return v.slice(0, 300);
}

export function authUrl(cfg: NonNullable<ReturnType<typeof googleConfig>>, state: string, challenge: string) {
  const p = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
    // Shows only BISU accounts in Google's picker (checked again after sign-in).
    hd: cfg.domain,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

/** Trades the code for the signed-in Google account's id, verified email and name. */
export async function fetchGoogleAccount(cfg: NonNullable<ReturnType<typeof googleConfig>>, code: string, verifier: string) {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!tokenRes.ok) return null;
  const { access_token } = (await tokenRes.json()) as { access_token?: string };
  if (!access_token) return null;
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!infoRes.ok) return null;
  const info = (await infoRes.json()) as { sub?: string; email?: string; email_verified?: boolean; name?: string };
  if (!info.sub || !info.email || info.email_verified !== true) return null;
  return { googleId: info.sub, email: info.email.toLowerCase(), name: info.name?.trim() || null };
}
