/**
 * Browser-side image shrinker for admin uploads.
 * Vercel rejects request bodies above ~4.5 MB (before our API even runs), so large phone photos
 * are resized to max 2000px and re-encoded until they are comfortably under the limit.
 * Small files (and GIF/SVG) are returned untouched.
 */
const TARGET_BYTES = 3.5 * 1024 * 1024;
const MAX_SIDE = 2000;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

export async function prepareImageForUpload(file: File): Promise<File> {
  try {
    if (file.size <= TARGET_BYTES) return file;
    if (!/^image\/(jpeg|png|webp|avif)$/i.test(file.type)) return file;

    const img = await loadImage(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);

    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    for (const q of [0.9, 0.8, 0.7, 0.6]) {
      // WebP keeps transparency; fall back to JPEG where the browser cannot encode WebP
      let blob = await toBlob(canvas, "image/webp", q);
      let ext = "webp";
      if (!blob || blob.type !== "image/webp") {
        blob = await toBlob(canvas, "image/jpeg", q);
        ext = "jpg";
      }
      if (blob && blob.size <= TARGET_BYTES) {
        return new File([blob], `${base}.${ext}`, { type: blob.type });
      }
    }
    return file;
  } catch {
    return file;
  }
}
