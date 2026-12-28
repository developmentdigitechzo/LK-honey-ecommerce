import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton, WhatsAppButton } from "@/components/brand";
import { PAGE_X, PageIntro, PageShell } from "@/components/common/PageShell";
import { ProductImage } from "@/components/shop/ProductImage";
import { BRAND } from "@/config/brand";
import { getProductsFromDb } from "@/lib/products-store";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About",
  description: `${BRAND.name} is a honey brand from ${BRAND.contact.locality}, ${BRAND.contact.city}. Eucalyptus, Wild Forest and Kashmir Saffron honey, and honey mixed nuts.`,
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
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/product/${p.slug}`} className="press flex flex-col gap-2 no-underline">
            <span className="relative block aspect-square overflow-hidden rounded-container border border-border bg-surface">
              <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="(min-width: 1024px) 300px, 50vw" />
            </span>
            <span className="lk-card-title text-ink">{p.name}</span>
            <span className="text-sm text-secondary">{(p.variants?.length ? p.variants.map((v) => v.size) : [p.weight]).filter(Boolean).join(", ")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RangeLoading() {
  return (
    <ul className={GRID} aria-busy aria-label="Loading our range">
      {[0, 1, 2, 3].map((i) => (
        <li key={i}>
          <Skeleton height={160} index={i} />
        </li>
      ))}
    </ul>
  );
}

export default function AboutPage() {
  return (
    <PageShell>
      <PageIntro
        title={`Honey from ${BRAND.contact.city}.`}
        subtitle={`${BRAND.name} is a honey brand based in ${BRAND.contact.locality}, ${BRAND.contact.city}, ${BRAND.contact.state}. We make a short list of honeys, and honey mixed nuts.`}
      />

      <section aria-labelledby="range" className={`${PAGE_X} pb-12 md:pb-20`}>
        <h2 id="range" className="lk-display-2 mb-6 text-ink">
          Our range
        </h2>
        <Suspense fallback={<RangeLoading />}>
          <Range />
        </Suspense>
      </section>

      <section aria-labelledby="order" className={`${PAGE_X} pb-16 md:pb-24`}>
        <h2 id="order" className="lk-display-2 mb-6 text-ink">
          How to order
        </h2>
        <dl className="m-0 max-w-2xl">
          {[
            ["Online", "Pay securely online through Razorpay."],
            ["On WhatsApp", `Message ${BRAND.contact.phoneDisplay} for orders, questions and gifts.`],
            ["Where we are", `${BRAND.contact.locality}, ${BRAND.contact.city}, ${BRAND.contact.state}.`],
          ].map(([term, text]) => (
            <div key={term} className="grid gap-1 border-t border-border py-4 sm:grid-cols-[10rem_1fr]">
              <dt className="font-semibold text-ink">{term}</dt>
              <dd className="m-0 text-secondary">{text}</dd>
            </div>
          ))}
        </dl>
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 w-fit items-center text-base font-semibold text-ink underline underline-offset-4">
          Open in Google Maps
        </a>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button label="Shop honey" variant="honey" size="lg" href="/shop" as={Link} className="min-h-12" />
          <WhatsAppButton variant="secondary" size="lg" className="min-h-12" message={`Hi ${BRAND.shortName}, I'd like to know more about your honey.`} />
        </div>
      </section>
    </PageShell>
  );
}
