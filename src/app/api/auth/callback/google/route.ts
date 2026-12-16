import { NextRequest, NextResponse } from "next/server";
import { findOrCreateGoogleCustomerInDb } from "@/lib/customers-store";
import { CUSTOMER_COOKIE, OAUTH_STATE_COOKIE, createToken, cookieOptions, oauthStateMatches } from "@/lib/session";
import { BRAND } from "@/config/brand";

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
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  const appUrl = getAppUrl(request);

  // Handle user cancellation or Google authorization error
  if (error || !code) {
    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", error || "google_auth_cancelled");
    return NextResponse.redirect(errorUrl);
  }

  // CSRF: the state Google echoes back must match the cookie we set.
  if (!oauthStateMatches(request.cookies.get(OAUTH_STATE_COOKIE)?.value, searchParams.get("state"))) {
    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", "invalid_state");
    const bad = NextResponse.redirect(errorUrl);
    bad.cookies.delete(OAUTH_STATE_COOKIE);
    return bad;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = `${appUrl}/api/auth/callback/google`;

  if (!clientId || !clientSecret) {
    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", "google_config_missing");
    return NextResponse.redirect(errorUrl);
  }

  try {
    // 1. Exchange authorization code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("Google token exchange error:", tokenData);
      const errorUrl = new URL("/login", request.url);
      errorUrl.searchParams.set("error", "token_exchange_failed");
      return NextResponse.redirect(errorUrl);
    }

    // 2. Fetch authenticated user profile from Google UserInfo endpoint
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const profile = await profileRes.json();

    if (!profileRes.ok || !profile.email || profile.email_verified === false) {
      console.error("Google userinfo error:", profile);
      const errorUrl = new URL("/login", request.url);
      errorUrl.searchParams.set("error", "profile_fetch_failed");
      return NextResponse.redirect(errorUrl);
    }

    // 3. Register or load existing customer in store & DB
    const customer = await findOrCreateGoogleCustomerInDb({
      email: profile.email,
      name: profile.name || "Google User",
      picture: profile.picture,
      sub: profile.sub,
    });

    // Strip password if any before sending to client
    const { password, ...safeCustomer } = customer;
    const customerJson = JSON.stringify(safeCustomer);

    // 4. Return an elegant transitional page that writes to localStorage and redirects to /account
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Signing in with Google | ${BRAND.name.replace(/[<>&"]/g, "")}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #fdf8fa;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #2d1238;
    }
    .card {
      background: white;
      padding: 40px 32px;
      border-radius: 24px;
      box-shadow: 0 12px 35px rgba(123,45,142, 0.08);
      text-align: center;
      max-width: 380px;
      width: 90%;
      border: 1px solid #efd9ea;
    }
    .spinner {
      width: 48px;
      height: 48px;
      border: 4px solid #f8edf5;
      border-top-color: #7b2d8e;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 20px;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    h2 {
      margin: 0 0 8px;
      font-size: 20px;
      font-weight: 700;
    }
    p {
      margin: 0;
      color: #64748b;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h2>Welcome to ${BRAND.name.replace(/[<>&"]/g, "")}</h2>
    <p>Connecting your Google account securely...</p>
  </div>
  <script>
    try {
      var user = ${JSON.stringify(safeCustomer).replace(/</g, "\\u003c")};
      localStorage.setItem("lk_user", JSON.stringify(user));
      // Dispatch storage event so open tabs/components sync immediately
      window.dispatchEvent(new Event("storage"));
      setTimeout(function() {
        window.location.href = "/account";
      }, 500);
    } catch (e) {
      window.location.href = "/login?error=storage_failed";
    }
  </script>
</body>
</html>`;

    const response = new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    });

    response.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/api/auth", maxAge: 0 });

    // Server-side customer session (httpOnly, signed)
    response.cookies.set(
      CUSTOMER_COOKIE,
      createToken("customer", safeCustomer.id, safeCustomer.email),
      cookieOptions("customer")
    );

    return response;
  } catch (err: any) {
    console.error("Google OAuth callback exception:", err);
    const errorUrl = new URL("/login", request.url);
    errorUrl.searchParams.set("error", "server_error");
    return NextResponse.redirect(errorUrl);
  }
}
