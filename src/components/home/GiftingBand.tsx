import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import { Phone } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Section, WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

const GIFT_PHOTOS = [
  { src: "/images/lk/products/eucalyptus-honey.webp", pos: "left-0 top-0 h-full w-[60%]" },
  { src: "/images/lk/products/wild-forest-honey.webp", pos: "right-0 top-0 h-[calc(50%-4px)] w-[calc(40%-8px)]" },
  { src: "/images/lk/products/kashmir-saffron-honey.webp", pos: "bottom-0 right-0 h-[calc(50%-4px)] w-[calc(40%-8px)]" },
];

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
        <div className="relative mx-auto w-full max-w-md">
          {image ? (
            <div className="relative aspect-square overflow-hidden rounded-container">
              <Image src={image} unoptimized={isRemoteImage(image)} alt={`${BRAND.name} honey as a gift`} fill sizes="(max-width: 767px) 80vw, 30vw" className="object-cover" />
            </div>
          ) : (
            <div className="relative aspect-square">
              {GIFT_PHOTOS.map((g) => (
                <span key={g.src} className={`absolute block overflow-hidden rounded-container ${g.pos}`}>
                  <Image src={g.src} alt="" fill sizes="(max-width: 767px) 50vw, 18vw" className="object-cover" />
                </span>
              ))}
              <span className="absolute bottom-2 left-2 rounded-full bg-surface/85 px-2 py-0.5 text-xs text-secondary">Illustrative images</span>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
