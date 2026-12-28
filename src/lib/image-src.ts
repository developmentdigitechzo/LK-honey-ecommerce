/**
 * next/image only optimises remote images from hosts listed in IMAGE_HOSTS (next.config.mjs); there is no wildcard,
 * because /_next/image would otherwise fetch ANY URL for anyone. An admin can still paste an https picture link:
 * such images are loaded straight from their own host in the browser (`unoptimized`) instead of failing to render.
 */
export const isRemoteImage = (src?: string | null): boolean => /^https?:\/\//i.test(String(src || ""));
