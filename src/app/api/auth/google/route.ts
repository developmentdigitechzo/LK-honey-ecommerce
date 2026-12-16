import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { OAUTH_STATE_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

function getAppUrl(request: NextRequest): string {
  const fwdHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const fwdProto =
    request.headers.get("x-forwarded-proto") ||
    (fwdHost && (fwdHost.includes("localhost") || fwdHost.startsWith("127.0.0.1")) ? "http" : "https");
  if (fwdHost && !fwdHost.startsWith("127.0.0.1")) {
    return `${fwdProto.split(",")[0].trim()}://${fwdHost.split(",")[0].trim()}`;
  }
  return process.env.APP_URL?.replace(/\/$/, "") || request.nextUrl.origin || "http://localhost:3000";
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
