import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /shop/image-manifest -> the product/category image files that really exist under public/images/lk.
 * The storefront only requests a local catalogue photo when it is listed here, so missing photos never
 * produce 404s or broken images (the illustrated jar is shown instead).
 */
const ROOT = path.join(process.cwd(), "public");
const DIRS = ["images/lk"];

function walk(dir: string, out: string[], depth = 0) {
  if (depth > 4 || out.length > 2000) return;
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out, depth + 1);
    else if (/\.(webp|png|jpe?g|avif|svg)$/i.test(e.name)) out.push("/" + path.relative(ROOT, full).split(path.sep).join("/"));
  }
}

export async function GET() {
  const files: string[] = [];
  for (const d of DIRS) walk(path.join(ROOT, d), files);
  return NextResponse.json({ files }, { headers: { "Cache-Control": "public, max-age=300" } });
}
