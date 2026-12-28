/** The bundled product pictures are generated artwork, and a missing picture falls back to a drawn jar: neither is a photo of the real pack. */
const isIllustration = (src?: string | null) => !src || src.startsWith("/images/lk/products/");

/**
 * One plain line per page that says the jar pictures are illustrations, instead of a tag on every picture.
 * It disappears by itself once every picture shown is a real photo uploaded in the admin.
 */
export function PackNote({ images, className = "" }: { images: (string | null | undefined)[]; className?: string }) {
  if (images.length > 0 && !images.some(isIllustration)) return null;
  return <p data-testid="pack-note" className={`m-0 text-sm text-secondary ${className}`}>Jar pictures are illustrations. Your jar, its label and contents can look different.</p>;
}
