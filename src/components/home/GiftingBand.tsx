import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import { Gift } from "lucide-react";
import { Reveal, Section, WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

const GIFT_PHOTOS = [
  { src: "/images/lk/products/eucalyptus-honey.webp", pos: "left-0 top-[6%] w-[54%] -rotate-3" },
  { src: "/images/lk/products/wild-forest-honey.webp", pos: "right-0 top-0 w-[48%] rotate-3" },
  { src: "/images/lk/products/kashmir-saffron-honey.webp", pos: "bottom-0 left-[24%] w-[56%] rotate-1" },
];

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
          <h2 className="lk-display-3 text-ink">A jar of honey says a lot.</h2>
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
            <div aria-hidden="true" className="relative aspect-square">
              {GIFT_PHOTOS.map((g) => (
                <span key={g.src} className={`absolute block aspect-square overflow-hidden rounded-container border-4 border-surface shadow-med ${g.pos}`}>
                  <Image src={g.src} alt="" fill sizes="(max-width: 767px) 50vw, 18vw" className="object-cover" />
                </span>
              ))}
            </div>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
