// Server-only (uses fs).
import fs from "fs";
import path from "path";
import type { Product } from "@/types";

/**
 * Returns the image URL only if it can actually be shown: remote URLs and uploads pass through; local "/..." paths
 * must exist under /public. Anything else returns null so the caller renders the illustrated fallback.
 * Existence answers are cached for a short time so a catalogue page does not hit the disk once per image per request.
 */
const TTL_MS = 30_000;
const cache = new Map<string, { ok: boolean; at: number }>();
const PUBLIC_ROOT = path.join(process.cwd(), "public");

function localExists(src: string): boolean {
  const hit = cache.get(src);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.ok;
  let ok = false;
  try {
    const file = path.join(PUBLIC_ROOT, decodeURIComponent(src.split("?")[0]));
    ok = file.startsWith(PUBLIC_ROOT) && fs.existsSync(file);
  } catch {
    ok = false;
  }
  if (cache.size > 500) cache.clear();
  cache.set(src, { ok, at: Date.now() });
  return ok;
}

export function usableImage(src: string | null | undefined): string | null {
  const s = (src || "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (!s.startsWith("/") || s.startsWith("//")) return null;
  if (s.startsWith("/uploads/") || s.startsWith("/api/")) return s;
  return localExists(s) ? s : null;
}

/** A copy of the product whose photo paths all exist ("" when there is no usable photo), so the page renders the right thing on the server. */
export function withUsableImages<T extends Pick<Product, "image" | "images">>(p: T): T {
  const images = (p.images || []).map((i) => usableImage(i)).filter((i): i is string => !!i);
  const image = usableImage(p.image) || images[0] || "";
  return { ...p, image, images };
}
