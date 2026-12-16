import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { HoneyFlow, Logo, Reveal, Section } from "@/components/brand";
import { BRAND } from "@/config/brand";
import { HoneycombPattern } from "./HoneycombPattern";

/** The one ink band on the homepage: who LK is, in two lines. No invented history. */
export function BrandStory({ image }: { image: string | null }) {
  return (
    <>
      <HoneyFlow className="-mb-px h-8 w-full bg-honey-tint md:h-12" />
      <Section tone="ink" space="lg" aria-label="Our story" className="overflow-hidden">
        <HoneycombPattern className="text-champagne/10" size={36} />
        <div className="relative grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Reveal variant="left" className="relative mx-auto w-full max-w-sm md:max-w-md">
            {image ? (
              <div className="relative aspect-[4/5] overflow-hidden rounded-page border border-ink-soft">
                <Image src={image} unoptimized={isRemoteImage(image)} alt={`${BRAND.name}, ${BRAND.contact.city}`} fill sizes="(max-width: 767px) 90vw, 40vw" className="object-cover" />
              </div>
            ) : (
              <div className="relative flex aspect-square items-center justify-center">
                <span aria-hidden="true" className="absolute inset-0 rounded-full border border-champagne/30" />
                <span aria-hidden="true" className="absolute inset-8 rounded-full border border-dashed border-champagne/20" />
                <span aria-hidden="true" className="absolute inset-16 rounded-full bg-ink-soft" />
                <Logo size="hero" className="relative" />
              </div>
            )}
          </Reveal>

          <Reveal className="flex flex-col items-start gap-5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-champagne">
              <MapPin aria-hidden="true" className="size-4" />
              {BRAND.contact.locality}, {BRAND.contact.city}
            </span>
            <h2 className="m-0 font-serif text-4xl font-bold leading-tight text-cream [text-wrap:balance] md:text-5xl">
              A short list, <span className="lk-gold-text">kept with care.</span>
            </h2>
            <p className="m-0 max-w-md text-lg leading-relaxed text-cream/80">
              {BRAND.name} is a honey brand from {BRAND.contact.locality}, {BRAND.contact.city}. We keep the range small.
            </p>
            <Button label="Our story" variant="secondary" href="/about" as={Link} endContent={<ArrowRight className="size-4" />} />
          </Reveal>
        </div>
      </Section>
    </>
  );
}
