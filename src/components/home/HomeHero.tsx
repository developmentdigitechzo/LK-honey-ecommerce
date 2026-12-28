import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo, WhatsAppButton } from "@/components/brand";
import { Button } from "@astryxdesign/core/Button";
import { BRAND } from "@/config/brand";
import { HoneycombPattern } from "./HoneycombPattern";
import { HeroScroll } from "./HeroScroll";

export interface HomeHeroProps {
  /** Admin → Site images `home_hero_desktop` (already validated). Null = illustrated hero. */
  desktopImage: string | null;
  /** Admin → Site images `home_hero_mobile`. Falls back to the desktop image, then the illustration. */
  mobileImage: string | null;
}

/**
 * Cinematic homepage hero. Server-rendered text (fast LCP, no layout shift):
 * the art column has a fixed aspect ratio, and the header floats over the
 * reserved top padding.
 */
export function HomeHero({ desktopImage, mobileImage }: HomeHeroProps) {
  const mobile = mobileImage || desktopImage;
  const copy = (
    <>
      <span className="lk-home-hero-kicker inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 py-1 pl-1 pr-3 text-xs font-semibold text-honey-deep">
        <Logo size="xs" />
        {BRAND.contact.city}, {BRAND.contact.state}
      </span>
      <h1
        id="home-hero-title"
        className="lk-home-hero-title m-0 font-serif text-5xl font-semibold leading-[0.95] tracking-[-0.015em] text-ink sm:text-7xl lg:text-[clamp(4rem,7vw,5.75rem)]"
      >
        <span className="block">Honey, the way</span>
        <span className="block">
          it <em className="font-serif font-semibold italic text-honey-deep">should</em> taste.
        </span>
      </h1>
      <p className="lk-home-hero-body m-0 max-w-md text-base leading-relaxed text-secondary sm:text-lg">
        Eucalyptus, Wild Forest and Kashmir Saffron honey, packed in {BRAND.contact.city} and sent to your door.
      </p>
      <div className="flex w-full flex-row flex-wrap gap-3 pt-1 sm:w-auto [&>*]:shrink-0">
        <Button label="Shop honey" variant="honey" size="lg" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
        <span className="sm:hidden">
          <WhatsAppButton label="WhatsApp" variant="secondary" size="lg" className="lk-home-hero-whatsapp" message={`Hi ${BRAND.shortName}, I'd like to order honey.`} />
        </span>
        <span className="max-sm:hidden">
          <WhatsAppButton label="Order on WhatsApp" variant="secondary" size="lg" className="lk-home-hero-whatsapp" message={`Hi ${BRAND.shortName}, I'd like to order honey.`} />
        </span>
      </div>
    </>
  );
  // Default: the pinned scroll-story hero. An admin-uploaded hero image (Site images) overrides it.
  if (!desktopImage && !mobile) {
    return <HeroScroll alt="Illustration: a bee lands on a honeycomb and honey pours into a jar">{copy}</HeroScroll>;
  }
  return (
    <section aria-labelledby="home-hero-title" className="relative w-full overflow-hidden bg-cream">
      <HoneycombPattern className="text-champagne/25 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-8 px-4 pb-14 pt-24 sm:px-6 md:grid-cols-12 md:gap-6 md:pb-20 md:pt-32 lg:px-8 lg:pb-24">
        {/* Copy */}
        <div className="flex flex-col items-start gap-5 md:col-span-6 lg:col-span-6">{copy}</div>

        {/* Art */}
        <div className="relative mx-auto w-full max-w-sm md:col-span-6 md:max-w-none lg:col-span-5 lg:col-start-8">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-page bg-muted shadow-med">
              {mobile && (
                <Image
                  src={mobile}
                  unoptimized={isRemoteImage(mobile)}
                  alt={`${BRAND.name} honey`}
                  fill
                  priority
                  sizes={desktopImage ? "(max-width: 767px) 90vw, 1px" : "(max-width: 767px) 90vw, 45vw"}
                  className={`object-cover ${desktopImage ? "md:hidden" : ""}`}
                />
              )}
              {desktopImage && (
                <Image
                  src={desktopImage}
                  unoptimized={isRemoteImage(desktopImage)}
                  alt={`${BRAND.name} honey`}
                  fill
                  priority
                  sizes="(min-width: 768px) 45vw, 1px"
                  className="hidden object-cover md:block"
                />
              )}
          </div>
        </div>
      </div>
    </section>
  );
}
