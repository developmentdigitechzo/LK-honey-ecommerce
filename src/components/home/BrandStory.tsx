import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Section } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Who LK is, in two lines. No invented history. Without an admin image it shows a wild honeycomb, with no claim that it is LK's own place. */
export function BrandStory({ image }: { image: string | null }) {
  const src = image || "/images/scene/wild-comb.webp";
  return (
    <Section tone="cream" space="lg" aria-label="Our story">
      <div className="grid items-center gap-6 md:grid-cols-2 md:gap-14">
        <div className="group/story relative aspect-[4/3] overflow-hidden rounded-page border-2 border-honey/90 shadow-med">
          <Image src={src} unoptimized={isRemoteImage(src)} alt={image ? `${BRAND.name}, ${BRAND.contact.city}` : ""} fill sizes="(max-width: 767px) 100vw, 45vw" className="object-cover transition-transform duration-500 ease-out group-hover/story:scale-105 motion-reduce:transition-none" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 transition-all duration-700 group-hover/story:left-full group-hover/story:opacity-100 motion-reduce:transition-none" />
        </div>
        <div className="flex flex-col items-start gap-4">
          <h2 className="lk-display-2 text-ink">A honey brand from {BRAND.contact.city}</h2>
          <p className="m-0 max-w-md text-lg leading-relaxed text-secondary">
            You will find {BRAND.name} in {BRAND.contact.locality}. We keep the range small.
          </p>
          <Button label="About us" variant="secondary" size="lg" href="/about" as={Link} />
        </div>
      </div>
    </Section>
  );
}
