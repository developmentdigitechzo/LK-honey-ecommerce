import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { saveUploadToDb } from "@/lib/uploads-store";
import { MAX_VIDEO_BYTES, validateUpload } from "@/lib/upload-validate";
import { requireAdmin } from "@/lib/admin-guard";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 });
    }

    // Cheap pre-check before reading the body into memory.
    if (typeof file.size === "number" && file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ success: false, error: "File is too large." }, { status: 413 });
    }
    const origName = file.name || "upload";
    const buffer = Buffer.from(await file.arrayBuffer());
    // Type is decided by magic bytes, not by the name or browser MIME type.
    const check = validateUpload(buffer);
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.error }, { status: check.status });
    }
    const { mime, ext } = check.type;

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
        await logAudit(req, "Uploaded file", `${publicUrl} (${Math.ceil(buffer.length / 1024)} KB)`);
        return NextResponse.json({ success: true, url: publicUrl });
      } catch (diskErr) {
        console.error("Disk upload failed, trying database:", diskErr);
      }
    }

    // 2) Database (works on Vercel)
    try {
      if (await saveUploadToDb(filename, mime, buffer)) {
        await logAudit(req, "Uploaded file", `${publicUrl} (${Math.ceil(buffer.length / 1024)} KB)`);
        return NextResponse.json({ success: true, url: publicUrl });
      }
    } catch (dbErr: any) {
      console.error("Database upload failed:", dbErr);
      return NextResponse.json(
        { success: false, error: "Could not save the file to the database." },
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
      { success: false, error: "Failed to upload file" },
      { status: 500 }
    );
  }
}
