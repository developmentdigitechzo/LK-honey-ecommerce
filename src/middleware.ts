import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { canAccessApi, canAccessPage, roleOf } from "@/lib/permissions";

/**
 * Central access control.
 *  - /admin/* pages need a valid admin session cookie (except /admin/login).
 *  - /api/* is ADMIN-ONLY by default. Only the endpoints listed below are reachable without an admin session.
 *    "route" entries are public at this layer but enforce their own checks inside the route handler
 *    (customer session, ownership, role-dependent output, ...).
 */
export const config = {
  runtime: "nodejs",
  matcher: ["/api/:path*", "/admin/:path*"],
};

const PUBLIC_GET = [
  "/api/products",
  "/api/categories",
  "/api/reviews",
  "/api/coupons", // route returns only active coupons / validates a code
  "/api/settings", // route strips private fields for non-admins
  "/api/auth/google",
  "/api/auth/callback/google",
  "/api/customers", // route: lookup is minimal, full list is admin-only
  "/api/orders", // route: ?mine=1 needs a customer session, everything else is admin-only
  "/api/customers/me",
  "/api/whatsapp/webhook", // Meta webhook verification handshake (verify token checked in route)
  "/api/popups", // active storefront popups only
  "/api/announcements", // active announcement bar messages only
  "/api/blog", // published posts only
  "/api/unsubscribe", // email unsubscribe page (signed token checked in route)
  "/api/cron/whatsapp", // automation worker (CRON_SECRET checked in route)
  "/api/push/key", // VAPID public key
  "/api/order-status", // public order tracking: needs order id + matching phone/email (rate-limited in route)
  "/api/bestsellers", // product ids ranked by real sales (no counts, no customer data)
];

const PUBLIC_POST = [
  "/api/orders", // storefront checkout (server re-prices and verifies payment)
  "/api/customers", // sign-up
  "/api/customers/login",
  "/api/customers/logout",
  "/api/customers/cart", // signed-in customer's cart sync (customer session checked in route)
  "/api/customers/forgot",
  "/api/customers/reset",
  "/api/contact",
  "/api/subscribers",
  "/api/create-order",
  "/api/order-status", // public order tracking (POST keeps phone/email out of URLs and logs)
  "/api/reorder", // pack lines of an earlier order: owner session, or order id + matching phone/email (rate-limited in route)
  "/api/quote", // server-side cart price before payment; creates nothing (rate-limited in route)
  "/api/meta-event", // Meta Conversions API mirror of Pixel events (route allow-lists events, never Purchase)
  "/api/verify-payment",
  "/api/checkout-feedback",
  "/api/admin/login",
  "/api/admin/logout",
  "/api/razorpay-webhook", // authenticated by Razorpay's HMAC signature inside the route
  "/api/coupons", // route: only action "validate" is public
  "/api/reviews", // route: non-admin reviews are stored as pending
  "/api/whatsapp/webhook", // incoming WhatsApp Cloud API events (signature checked in route)
  "/api/whatsapp/digitechzo", // incoming Digitechzo gateway messages (signature checked in route)
  "/api/optin", // WhatsApp consent from popups / forms (rate-limited in route)
  "/api/cart-capture", // checkout phone + cart for abandoned-cart reminders (rate-limited in route)
  "/api/notify-me", // back-in-stock requests (rate-limited in route)
  "/api/popups", // anonymous popup view/convert counters (rate-limited in route)
  "/api/cron/whatsapp", // automation worker (CRON_SECRET checked in route)
  "/api/push/subscribe", // browser push subscription (rate-limited in route)
  "/api/unsubscribe", // signed email unsubscribe link (token checked in route)
  "/api/track", // wishlist sync, signed-in customers only (checked + rate-limited in route)
];

const PUBLIC_PUT = [
  "/api/customers", // route: a customer may only update their own profile
];

function matches(list: string[], pathname: string): boolean {
  return list.some((p) => pathname === p || pathname === p + "/");
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  // ---- Admin pages ----
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login" || pathname === "/admin/login/") return NextResponse.next();
    const session = getAdminSession(req);
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (!canAccessPage(roleOf(session.adminRole), pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/dashboard";
      url.search = "?denied=1";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // ---- API ----
  if (method === "OPTIONS") return NextResponse.next();

  const isPublic =
    ((method === "GET" || method === "HEAD") && matches(PUBLIC_GET, pathname)) ||
    (method === "POST" && matches(PUBLIC_POST, pathname)) ||
    (method === "PUT" && matches(PUBLIC_PUT, pathname));

  if (isPublic) return NextResponse.next();

  const session = getAdminSession(req);
  if (session) {
    if (canAccessApi(roleOf(session.adminRole), pathname, method)) return NextResponse.next();
    return NextResponse.json(
      { success: false, error: "Your role does not have access to this section. Ask the Super Admin." },
      { status: 403 }
    );
  }

  return NextResponse.json(
    { success: false, error: "Unauthorized. Please sign in as admin." },
    { status: 401 }
  );
}
