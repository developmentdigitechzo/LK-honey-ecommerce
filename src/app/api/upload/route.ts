import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { saveUploadToDb } from "@/lib/uploads-store";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 });
    }

    // Safe extension extraction
    const origName = file.name || "image.jpg";
    const extMatch = origName.match(/\.[0-9a-z]+$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
    const mime = MIME_BY_EXT[ext];
    if (!mime) {
      return NextResponse.json(
        { success: false, error: "Only PNG, JPG, WebP, GIF, AVIF images or MP4, WebM, MOV videos are allowed." },
        { status: 400 }
      );
    }
    const maxAllowed = mime.startsWith("video/") ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxAllowed) {
      return NextResponse.json(
        {
          success: false,
          error: mime.startsWith("video/")
            ? "Video is larger than 25 MB. Please compress it and try again."
            : "Image is larger than 4 MB. Please compress it and try again.",
        },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const cleanBaseName = origName
      .replace(/\.[0-9a-z]+$/i, "")
      .replace(/[^a-z0-9_-]/gi, "-")
      .toLowerCase();

    const filename = `${Date.now()}-${cleanBaseName.slice(0, 20)}${ext}`;
    const publicUrl = `/uploads/${filename}`;

    // 1) Local disk (dev server / cPanel). Read-only on Vercel, so this fails there.
    if (!process.env.VERCEL) {
      try {
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        fs.mkdirSync(uploadDir, { recursive: true });
        fs.writeFileSync(path.join(uploadDir, filename), buffer);
        return NextResponse.json({ success: true, url: publicUrl });
      } catch (diskErr) {
        console.error("Disk upload failed, trying database:", diskErr);
      }
    }

    // 2) Database (works on Vercel)
    try {
      if (await saveUploadToDb(filename, mime, buffer)) {
        return NextResponse.json({ success: true, url: publicUrl });
      }
    } catch (dbErr: any) {
      console.error("Database upload failed:", dbErr);
      return NextResponse.json(
        { success: false, error: `Could not save the image to the database: ${dbErr.message || "unknown error"}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error:
          "Image storage is not set up. Add DATABASE_URL (or DB_PASSWORD) in the Vercel environment variables and redeploy.",
      },
      { status: 500 }
    );
  } catch (err: any) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to upload file" },
      { status: 500 }
    );
  }
}
