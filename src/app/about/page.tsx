import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Leaf, MapPin, MessageCircle } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton, WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { ProductImage } from "@/components/shop/ProductImage";
import { BRAND } from "@/config/brand";
import { getProductsFromDb } from "@/lib/products-store";
import type { Product } from "@/types";

// The range comes from the live product list, so it must not be frozen at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About",
  description: `${BRAND.name} is based in ${BRAND.contact.locality}, ${BRAND.contact.city}, and offers honey and honey mixed nuts.`,
  alternates: { canonical: "/about" },
  openGraph: { title: `About | ${BRAND.name}`, url: "/about", siteName: BRAND.name, locale: "en_IN", type: "website" },
};

const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.contact.mapsQuery)}`;
const GRID = "m-0 grid list-none grid-cols-2 gap-x-4 gap-y-8 p-0 lg:grid-cols-4 lg:gap-x-6";

async function Range() {
  const products = await getProductsFromDb("published").catch(() => [] as Product[]);
  if (!products.length) return <p className="m-0 text-secondary">Our range is being updated. Please check back soon.</p>;
  return (
    <ul className={GRID}>
      {products.map((product) => (
        <li key={product.id}>
          <Link href={`/product/${product.slug}`} className="press flex flex-col gap-2 no-underline">
            <span className="relative block aspect-square overflow-hidden rounded-container border border-border bg-surface">
              <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="(min-width: 1024px) 300px, 50vw" />
            </span>
            <span className="lk-card-title text-ink">{product.name}</span>
            <span className="text-sm text-secondary">{(product.variants?.length ? product.variants.map((variant) => variant.size) : [product.weight]).filter(Boolean).join(", ")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RangeLoading() {
  return (
    <ul className={GRID} aria-busy aria-label="Loading our range">
      {[0, 1, 2, 3].map((index) => (
        <li key={index}>
          <Skeleton height={160} index={index} />
        </li>
      ))}
    </ul>
  );
}

const highlights = [
  { icon: MapPin, label: `Based in ${BRAND.contact.city}`, href: mapsUrl, external: true },
  { icon: Leaf, label: "Honey & honey mixed nuts", href: "/shop" },
  { icon: MessageCircle, label: "Here to help", href: "/contact" },
];

export default function AboutPage() {
  return (
    <PageShell>
      <section className="relative isolate min-h-[340px] overflow-hidden sm:min-h-[380px] md:min-h-[300px]">
        <Image
          src="/images/hero/bg-mobile.webp"
          alt=""
          fill
          sizes="calc(100vw - 8px)"
          className="-z-10 object-cover object-[62%_center] md:hidden"
        />
        <Image
          src="/images/hero/bg-desktop.webp"
          alt=""
          fill
          sizes="calc(100vw - 8px)"
          className="-z-10 hidden object-cover object-center md:block"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-cream/85 via-cream/55 to-transparent md:from-cream/80 md:via-cream/35" />
        <div className="mx-auto flex min-h-[340px] w-full max-w-7xl items-center px-4 py-12 sm:min-h-[380px] sm:px-6 md:min-h-[300px] md:py-14 lg:px-8">
          <div className="max-w-xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-honey-deep">Our story</p>
            <h1 className="m-0 lk-display-2 text-ink">
              Rooted in <em className="italic text-honey-deep">{BRAND.contact.city}.</em>
              <br />
              Made with care.
            </h1>
            <p className="mb-0 mt-4 max-w-lg text-base leading-relaxed text-ink sm:text-lg">
              {BRAND.name} is based in {BRAND.contact.locality}, {BRAND.contact.city}, Tamil Nadu. Explore our range of honey and honey mixed nuts.
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Our story" className="bg-cream px-4 py-8 sm:px-6 md:py-10 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-6 md:grid-cols-2 md:gap-10">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-honey-tint md:aspect-[16/8]">
            <Image
              src="/images/about/taste-of-tirunelveli.webp"
              alt="A beekeeper holding a honeycomb frame"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <div className="max-w-lg py-2 md:px-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-honey-deep">A taste of Tirunelveli</p>
            <h2 className="m-0 lk-display-3 text-ink">A local story, shared with you.</h2>
            <p className="mb-0 mt-3 leading-relaxed text-secondary">
              From KTC Nagar, we bring together a thoughtful selection of honey and honey mixed nuts. Get to know the range and choose what suits your table.
            </p>
            <Link href="/shop" className="mt-4 inline-flex items-center gap-2 border-b border-honey-deep pb-1 text-sm font-semibold text-ink transition-colors hover:text-honey-deep">
              Discover our range <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-8 grid max-w-7xl items-center gap-6 md:mt-5 md:grid-cols-2 md:gap-10">
          <div className="order-2 max-w-lg py-2 md:order-1 md:px-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-honey-deep">Our range</p>
            <h2 className="m-0 lk-display-3 text-ink">The Golden Goodness of Our Hometown.</h2>
            <p className="mb-0 mt-3 leading-relaxed text-secondary">
              Explore Eucalyptus, Wild Forest and Kashmir Saffron honey, alongside our honey mixed nuts. Each product has its own details to help you find your favourite.
            </p>
            <Link href="/shop" className="mt-4 inline-flex items-center gap-2 border-b border-honey-deep pb-1 text-sm font-semibold text-ink transition-colors hover:text-honey-deep">
              Browse the shop <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div className="relative order-1 aspect-[4/3] overflow-hidden rounded-3xl bg-honey-tint md:order-2 md:aspect-[16/8]">
            <Image
              src="/images/about/Golden Honey Harvest by the Temple.webp"
              alt="A jar of honey and honeycomb with a temple in the background"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl">
          <h2 className="lk-display-3 mb-6 text-ink">Explore our range</h2>
          <Suspense fallback={<RangeLoading />}>
            <Range />
          </Suspense>
        </div>

        <ul className="mx-auto mt-8 grid max-w-7xl list-none gap-3 rounded-3xl bg-honey-tint px-5 py-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-champagne-500/60 sm:px-2">
          {highlights.map(({ icon: Icon, label, href, external }) => {
            const content = (
              <>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-honey-deep" />
                <span>{label}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-1" />
              </>
            );
            const className = "group flex min-h-14 items-center justify-center gap-3 rounded-2xl px-3 py-2 text-center font-medium text-ink transition-colors hover:bg-cream hover:text-honey-deep focus-visible:bg-cream";

            return (
              <li key={label}>
                {external ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
                    {content}
                  </a>
                ) : (
                  <Link href={href} className={className}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Get in touch" className="relative overflow-hidden bg-ink px-4 py-10 text-cream sm:px-6 md:py-12 lg:px-8">
        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-honey-light">From Tirunelveli, Tamil Nadu</p>
            <h2 className="m-0 lk-display-3 text-cream">
              Good things begin close to home.
            </h2>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm text-cream/90 underline underline-offset-4">
              <MapPin aria-hidden="true" className="size-4" /> {BRAND.contact.mapsQuery}
            </a>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button label="Shop honey" variant="honey" size="lg" className="min-h-12" href="/shop" as={Link} endContent={<ArrowRight aria-hidden="true" className="size-4" />} />
            <WhatsAppButton variant="ghost" size="lg" className="lk-story-ghost min-h-12" message={`Hi ${BRAND.shortName}, I'd like to know more about your honey.`} />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
