// Server-only (uses fs). Import from Server Components only.
import fs from "fs";
import path from "path";

/**
 * Returns the image URL only if it can actually be shown: remote/absolute URLs
 * pass through; local "/…" paths must exist under /public (or be served by the
 * uploads route). Anything else returns null so the caller renders its SVG fallback.
 */
export function usableImage(src: string | null | undefined): string | null {
  const s = (src || "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (!s.startsWith("/")) return null;
  if (s.startsWith("/uploads/") || s.startsWith("/api/")) return s;
  try {
    const clean = decodeURIComponent(s.split("?")[0]);
    const file = path.join(process.cwd(), "public", clean);
    if (!file.startsWith(path.join(process.cwd(), "public"))) return null;
    return fs.existsSync(file) ? s : null;
  } catch {
    return null;
  }
}
