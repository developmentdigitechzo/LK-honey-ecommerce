import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readUploadFromDb } from "@/lib/uploads-store";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await context.params;
    const filename = slug.join("/");
    
    // Path traversal safety
    const safeFilename = path.normalize(filename).replace(/^(\.\.[\/\\])+/, "");
    const filePath = path.join(process.cwd(), "public", "uploads", safeFilename);

    const ext = path.extname(filePath).toLowerCase();
    let contentType = MIME_TYPES[ext] || "application/octet-stream";
    let fileBuffer: Buffer;

    if (fs.existsSync(filePath)) {
      fileBuffer = fs.readFileSync(filePath);
    } else {
      // Not on disk (e.g. Vercel): look in the database
      const stored = await readUploadFromDb(safeFilename);
      if (!stored) {
        return new NextResponse("File Not Found", { status: 404 });
      }
      fileBuffer = stored.data;
      contentType = stored.mime || contentType;
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err: any) {
    console.error("Error serving uploaded file:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
