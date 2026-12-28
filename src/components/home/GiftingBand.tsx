import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { ArrowRight, CalendarDays, Gift, Heart, UsersRound } from "lucide-react";
import { Reveal, Section, WhatsAppButton } from "@/components/brand";
import { ProductImage } from "@/components/shop/ProductImage";
import { BRAND } from "@/config/brand";

/** Honey as a gift. No gift products are invented: it routes gift and bulk requests to WhatsApp. */
export function GiftingBand({ image }: { image: string | null }) {
  const occasions = [
    { icon: <CalendarDays aria-hidden="true" className="size-4" />, label: "Festivals" },
    { icon: <UsersRound aria-hidden="true" className="size-4" />, label: "Family visits" },
    { icon: <Heart aria-hidden="true" className="size-4" />, label: "Thank-you gifts" },
  ];

  return (
    <Section tone="cream" space="lg" aria-label="Gifting">
      <div className="relative isolate grid items-center gap-8 overflow-hidden rounded-page border border-champagne-500/55 bg-gradient-to-br from-cream via-surface to-honey-tint/55 p-6 shadow-med sm:p-10 md:grid-cols-12 md:gap-10 md:p-12">
        <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 size-72 rounded-full bg-honey/10 blur-3xl" />
        <Reveal className="flex flex-col items-start gap-4 md:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-champagne-500/50 bg-cream/80 px-3 py-1.5 text-sm font-semibold uppercase tracking-wider text-leaf-800">
            <Gift aria-hidden="true" className="size-4" />
            Gifting
          </span>
          <h2 className="lk-display-3 text-leaf-800">A jar of honey <em className="text-honey-deep">says a lot.</em></h2>
          <p className="m-0 max-w-md text-base leading-relaxed text-secondary sm:text-lg">
            A thoughtful taste of Tirunelveli for festivals, family visits and thank-yous. Planning several jars? We&apos;re happy to help with gifting and bulk enquiries.
          </p>
          <ul aria-label="Gift occasions" className="m-0 flex list-none flex-wrap gap-2 p-0">
            {occasions.map((occasion) => (
              <li key={occasion.label} className="inline-flex items-center gap-1.5 rounded-full border border-leaf-700/15 bg-surface/75 px-3 py-1.5 text-sm font-medium text-leaf-800">
                {occasion.icon}
                {occasion.label}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <WhatsAppButton
              label="Ask about gifting"
              variant="primary"
              className="!bg-leaf-800 !text-white hover:!bg-leaf-700"
              message={`Hi ${BRAND.shortName}, I'd like to order honey as a gift.`}
            />
            <Button label="Browse honey" variant="secondary" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
          </div>
        </Reveal>
        <Reveal variant="zoom" className="relative mx-auto w-full max-w-xs md:col-span-5">
          {image ? (
            <div className="relative aspect-square overflow-hidden rounded-3xl border border-white/80 bg-honey-tint shadow-low">
              <Image src={image} unoptimized={isRemoteImage(image)} alt={`${BRAND.name} honey as a gift`} fill sizes="(max-width: 767px) 80vw, 30vw" className="object-cover" />
            </div>
          ) : (
            <figure aria-label="Illustrative assortment of LK honey jars" className="relative m-0 flex aspect-[5/4] items-center justify-center gap-1 overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-br from-[#fbf5e8] via-[#f3e5c9] to-[#ead6ad] px-3 pb-8 pt-4 shadow-low md:aspect-square md:px-4 md:pb-10">
              <span aria-hidden="true" className="absolute -left-8 top-4 size-32 rounded-full bg-white/55 blur-2xl" />
              <span aria-hidden="true" className="absolute -right-10 bottom-4 size-36 rounded-full bg-honey/20 blur-2xl" />
              <span className="relative z-10 aspect-[4/5] w-[31%] -rotate-3 overflow-hidden rounded-2xl shadow-low">
                <ProductImage src="/images/lk/products/eucalyptus-honey.webp" slug="eucalyptus-honey" name="Eucalyptus Honey" sizes="(max-width: 767px) 25vw, 120px" showIllustrationLabel={false} />
              </span>
              <span className="relative z-10 aspect-[4/5] w-[33%] -translate-y-2 overflow-hidden rounded-2xl shadow-med">
                <ProductImage src="/images/lk/products/wild-forest-honey.webp" slug="wild-forest-honey" name="Wild Forest Honey" sizes="(max-width: 767px) 25vw, 120px" showIllustrationLabel={false} />
              </span>
              <span className="relative z-10 aspect-[4/5] w-[31%] rotate-3 overflow-hidden rounded-2xl shadow-low">
                <ProductImage src="/images/lk/products/kashmir-saffron-honey.webp" slug="kashmir-saffron-honey" name="Kashmir Saffron Honey" sizes="(max-width: 767px) 25vw, 120px" showIllustrationLabel={false} />
              </span>
              <figcaption className="absolute bottom-3 left-0 right-0 z-10 text-center text-xs font-medium text-secondary">
                Illustrative honey assortment
              </figcaption>
            </figure>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
