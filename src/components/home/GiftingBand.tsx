import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import { Gift } from "lucide-react";
import { ProductVisual, Reveal, Section, WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Honey as a gift. No gift products are invented: it routes gift and bulk requests to WhatsApp. */
export function GiftingBand({ image }: { image: string | null }) {
  return (
    <Section tone="cream" space="lg" aria-label="Gifting">
      <div className="relative grid items-center gap-8 overflow-hidden rounded-page border border-border bg-surface p-6 shadow-low sm:p-10 md:grid-cols-12 md:p-12">
        <Reveal className="flex flex-col items-start gap-4 md:col-span-7">
          <span className="lk-eyebrow inline-flex items-center gap-2 text-honey-deep">
            <Gift aria-hidden="true" className="size-4" />
            Gifting
          </span>
          <h2 className="lk-display-3 text-ink">A jar of honey <em>says a lot.</em></h2>
          <p className="m-0 max-w-md text-base leading-relaxed text-secondary sm:text-lg">
            For festivals, family visits and thank-yous. Planning several jars? Message us for gift and bulk orders.
          </p>
          <WhatsAppButton label="Ask about gifting" variant="primary" message={`Hi ${BRAND.shortName}, I'd like to order honey as a gift.`} />
        </Reveal>
        <Reveal variant="zoom" className="relative mx-auto w-full max-w-xs md:col-span-5">
          {image ? (
            <div className="relative aspect-square overflow-hidden rounded-container">
              <Image src={image} unoptimized={isRemoteImage(image)} alt={`${BRAND.name} honey as a gift`} fill sizes="(max-width: 767px) 80vw, 30vw" className="object-cover" />
            </div>
          ) : (
            <div aria-hidden="true" className="relative flex aspect-[4/3] items-end justify-center gap-1 rounded-container bg-honey-tint px-4 pb-6 md:aspect-square md:pb-8">
              {/* gift trio: three jars side by side */}
              <ProductVisual slug="eucalyptus-honey" name="Eucalyptus" decorative className="w-1/3 -rotate-6" />
              <ProductVisual slug="kashmir-saffron-honey" name="Saffron" decorative className="z-10 w-[38%] -translate-y-3" />
              <ProductVisual slug="wild-forest-honey" name="Forest" decorative className="w-1/3 rotate-6" />
            </div>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
