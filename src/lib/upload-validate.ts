/**
 * Server-side upload validation: the file's real type is taken from its magic
 * bytes, never from the file name or the browser-supplied MIME type.
 * SVG (can carry script) and anything unrecognised are rejected.
 */
export type SniffedType = { mime: string; ext: string; kind: "image" | "video" };

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

function startsWith(buf: Uint8Array, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) if (buf[offset + i] !== bytes[i]) return false;
  return true;
}
function ascii(buf: Uint8Array, offset: number, len: number): string {
  return String.fromCharCode(...Array.from(buf.subarray(offset, offset + len)));
}

export function sniffFileType(buf: Uint8Array): SniffedType | null {
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: ".jpg", kind: "image" };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: ".png", kind: "image" };
  if (ascii(buf, 0, 6) === "GIF87a" || ascii(buf, 0, 6) === "GIF89a") return { mime: "image/gif", ext: ".gif", kind: "image" };
  if (ascii(buf, 0, 4) === "RIFF" && ascii(buf, 8, 4) === "WEBP") return { mime: "image/webp", ext: ".webp", kind: "image" };
  if (ascii(buf, 4, 4) === "ftyp") {
    const brand = ascii(buf, 8, 4);
    if (brand === "avif" || brand === "avis") return { mime: "image/avif", ext: ".avif", kind: "image" };
    if (brand === "qt  ") return { mime: "video/quicktime", ext: ".mov", kind: "video" };
    if (/^(isom|iso2|mp41|mp42|avc1|M4V |dash)$/.test(brand)) return { mime: "video/mp4", ext: ".mp4", kind: "video" };
    return null;
  }
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: "video/webm", ext: ".webm", kind: "video" };
  return null;
}

export function validateUpload(
  buf: Uint8Array
): { ok: true; type: SniffedType } | { ok: false; status: number; error: string } {
  if (!buf || buf.length === 0) return { ok: false, status: 400, error: "The file is empty." };
  const type = sniffFileType(buf);
  if (!type) {
    return {
      ok: false,
      status: 400,
      error: "Only PNG, JPG, WebP, GIF or AVIF images and MP4, WebM or MOV videos are allowed (SVG is not accepted).",
    };
  }
  const max = type.kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (buf.length > max) {
    return {
      ok: false,
      status: 413,
      error: type.kind === "video" ? "Video is larger than 25 MB." : "Image is larger than 4 MB.",
    };
  }
  return { ok: true, type };
}
