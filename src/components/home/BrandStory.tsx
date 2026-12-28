import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Section } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Who LK is, in two lines. No invented history. Without an admin image it shows the forest artwork, never as a photo of LK's own place. */
export function BrandStory({ image }: { image: string | null }) {
  const src = image || "/images/scene/story.webp";
  return (
    <Section tone="cream" space="lg" aria-label="Our story">
      <div className="grid items-center gap-6 md:grid-cols-2 md:gap-14">
        <div className="relative aspect-[4/3] overflow-hidden rounded-page">
          <Image src={src} unoptimized={isRemoteImage(src)} alt={image ? `${BRAND.name}, ${BRAND.contact.city}` : ""} fill sizes="(max-width: 767px) 100vw, 45vw" className={`object-cover`} />
          {!image && <span className="absolute bottom-2 left-2 rounded-full bg-surface/85 px-2 py-0.5 text-xs text-secondary">Illustrative image</span>}
        </div>
        <div className="flex flex-col items-start gap-4">
          <h2 className="lk-display-2 text-ink">A short list, kept with care</h2>
          <p className="m-0 max-w-md text-lg leading-relaxed text-secondary">
            {BRAND.name} is a honey brand from {BRAND.contact.locality}, {BRAND.contact.city}. We keep the range small.
          </p>
          <Button label="About us" variant="secondary" size="lg" href="/about" as={Link} />
        </div>
      </div>
    </Section>
  );
}
