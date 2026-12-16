import { ADMIN_COOKIE, CUSTOMER_COOKIE } from "./session";

/**
 * Cache-Control helpers for PUBLIC GET endpoints (catalogue, categories, public settings).
 *
 * Shared caches (CDN) get `s-maxage` + `stale-while-revalidate` only when the request carries no login cookie.
 * A request with an admin or customer session cookie is answered `private, no-store`, so an admin never receives
 * (or causes the CDN to store) a response that differs from what visitors see. `Vary: Cookie` is always set.
 * Never use these for per-user data (cart, orders, customers, quote, admin).
 */
export const PRIVATE_NO_STORE: Record<string, string> = { "Cache-Control": "private, no-store", Vary: "Cookie" };

type HeaderReq = { headers: { get(name: string): string | null } };

export function publicCacheHeaders(req: HeaderReq, opts: { sMaxAge: number; swr: number; browser?: number }): Record<string, string> {
  const cookie = req.headers.get("cookie") || "";
  if (cookie.includes(ADMIN_COOKIE) || cookie.includes(CUSTOMER_COOKIE)) return PRIVATE_NO_STORE;
  return {
    "Cache-Control": `public, max-age=${opts.browser ?? 0}, s-maxage=${opts.sMaxAge}, stale-while-revalidate=${opts.swr}`,
    Vary: "Cookie",
  };
}
