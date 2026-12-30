import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import { Phone } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Section, WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Honey as a gift. No gift products are invented: it routes gift and bulk requests to WhatsApp. */
export function GiftingBand({ image }: { image: string | null }) {
  return (
    <Section tone="white" space="lg" aria-label="Gifts and bulk orders">
      <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
        <div className="flex flex-col items-start gap-4 md:order-2">
          <h2 className="lk-display-2 text-ink">Gifts and bulk orders</h2>
          <p className="m-0 max-w-md text-lg leading-relaxed text-secondary">
            Festivals, weddings, office boxes. Tell us how many jars and when you need them, and we will reply on WhatsApp.
          </p>
          <div className="flex flex-wrap gap-2">
            <WhatsAppButton label="Plan a gift order" variant="primary" size="lg" message={`Hi ${BRAND.shortName}, I'd like to order honey as a gift. Number of jars: `} />
            <Button label={BRAND.contact.phoneDisplay} variant="ghost" size="lg" href={`tel:${BRAND.contact.phoneE164}`} icon={<Phone className="size-5" />} />
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-md md:max-w-none">
          {image ? (
            <div className="group/gift relative aspect-square overflow-hidden rounded-container border-2 border-honey/90 shadow-med">
              <Image src={image} unoptimized={isRemoteImage(image)} alt={`${BRAND.name} honey as a gift`} fill sizes="(max-width: 767px) 80vw, 30vw" className="object-cover transition-transform duration-500 ease-out group-hover/gift:scale-105 motion-reduce:transition-none" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 transition-all duration-700 group-hover/gift:left-full group-hover/gift:opacity-100 motion-reduce:transition-none" />
            </div>
          ) : (
            <div className="group/gift relative aspect-[4/3] overflow-hidden rounded-container border-2 border-honey/90 shadow-med">
              <Image src="/images/scene/gift.webp" alt="" fill sizes="(max-width: 767px) 100vw, 40vw" className="object-cover transition-transform duration-500 ease-out group-hover/gift:scale-105 motion-reduce:transition-none" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 transition-all duration-700 group-hover/gift:left-full group-hover/gift:opacity-100 motion-reduce:transition-none" />
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
