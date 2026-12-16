import { BRAND } from "@/config/brand";

/**
 * The public base URL of the store, for links and OAuth redirect URIs.
 * Comes ONLY from NEXT_PUBLIC_APP_URL (never from Host / X-Forwarded-Host request headers, which a client
 * can set). Without it: the request origin in development, the brand site URL in production.
 */
export function appBaseUrl(devOrigin?: string): string {
  const fromEnv = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production" && devOrigin) return devOrigin.replace(/\/+$/, "");
  return BRAND.siteUrl.replace(/\/+$/, "");
}
