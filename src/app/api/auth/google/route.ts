import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/app-url";
import { OAUTH_STATE_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

/** OAuth redirect base: NEXT_PUBLIC_APP_URL only (never request Host headers). Must match Google Console. */
function getAppUrl(request: NextRequest): string {
  return appBaseUrl(request.nextUrl.origin);
}

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  // If Google OAuth credentials are not configured yet
  if (!clientId || !clientSecret || clientId === "YOUR_GOOGLE_CLIENT_ID" || clientSecret === "YOUR_GOOGLE_CLIENT_SECRET") {
    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", "google_config_missing");
    return NextResponse.redirect(errorUrl);
  }

  // Determine base URL dynamically from request host (works on both localhost and production domain)
  const appUrl = getAppUrl(request);

  const redirectUri = `${appUrl}/api/auth/callback/google`;

  // Build official Google OAuth 2.0 authorization URL
  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("access_type", "offline");
  googleAuthUrl.searchParams.set("prompt", "select_account"); // forces Google account selection modal

  // CSRF protection: random state bound to a short-lived httpOnly cookie,
  // checked in /api/auth/callback/google.
  const state = crypto.randomBytes(24).toString("base64url");
  googleAuthUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(googleAuthUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 10 * 60,
  });
  return res;
}
