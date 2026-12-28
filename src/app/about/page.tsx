import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { HoneyFlow, Logo, ProductVisual, Reveal, Section, SectionHeading, WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { HoneycombPattern } from "@/components/home/HoneycombPattern";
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

export default async function AboutPage() {
  const products = await getProductsFromDb("published").catch(() => [] as Product[]);

  return (
    <PageShell>
      {/* Intro */}
      <section className="relative overflow-hidden bg-[var(--color-background-green)]">
        <HoneycombPattern className="text-champagne/25 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-20 lg:px-8">
          <div className="flex flex-col items-start gap-5">
            <span className="text-xs font-semibold uppercase tracking-widest text-honey-deep">About {BRAND.shortName}</span>
            <h1 className="m-0 lk-display-2 text-ink">
              Honey from <em className="italic text-honey-deep">{BRAND.contact.city}</em>.
            </h1>
            <p className="m-0 max-w-md text-lg leading-relaxed text-secondary">
              {BRAND.name} is a honey brand based in {BRAND.contact.locality}, {BRAND.contact.city}, {BRAND.contact.state}. We make a short list of honeys, and honey mixed nuts.
            </p>
          </div>
          <div className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center">
            <span aria-hidden="true" className="absolute inset-0 rounded-full bg-honey-tint" />
            <span aria-hidden="true" className="absolute inset-6 rounded-full border border-dashed border-champagne-500" />
            <Logo size="hero" priority className="relative" />
          </div>
        </div>
      </section>

      <HoneyFlow className="h-8 w-full bg-[var(--color-background-green)] md:h-12" />

      {/* What we make */}
      <Section tone="honey" space="lg" className="!bg-[var(--color-background-green)]" aria-label="What we make">
        <SectionHeading eyebrow="What we make" title="Our range" align="center" />
        <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-4 md:gap-6">
          {(products.length ? products : []).map((p, i) => (
            <li key={p.id}>
              <Reveal delay={i * 80}>
                <Link
                  href={`/product/${p.slug}`}
                  className="lk-tilt-card group flex flex-col items-center gap-3 rounded-container border border-border bg-surface p-5 text-center shadow-low transition-shadow duration-medium hover:shadow-med"
                >
                  <span className="lk-tilt-media block w-24 md:w-28">
                    <ProductVisual slug={p.slug} name={p.name} decorative />
                  </span>
                  <span className="lk-card-title text-ink">{p.name}</span>
                  <span className="text-xs text-secondary">{(p.variants?.length ? p.variants.map((v) => v.size) : [p.weight]).filter(Boolean).join(" · ")}</span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
        {products.length === 0 && <p className="m-0 text-center text-secondary">Our range is being updated. Please check back soon.</p>}
      </Section>

      {/* How to reach us */}
      <Section tone="white" space="lg" className="!bg-[var(--color-background-green)]" aria-label="How we work">
        <SectionHeading eyebrow="How it works" title="Simple, direct, local" />
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
          {[
            { icon: <ShieldCheck />, title: "Order online", text: "Pay securely online through Razorpay." },
            { icon: <MessageCircle />, title: "Or on WhatsApp", text: `Message ${BRAND.contact.phoneDisplay} for orders, questions and gifts.` },
            { icon: <MapPin />, title: `${BRAND.contact.locality}, ${BRAND.contact.city}`, text: `Our home in ${BRAND.contact.state}.` },
          ].map((c, i) => (
            <li key={c.title}>
              <Reveal delay={i * 80} className="flex h-full flex-col gap-3 rounded-container border border-border bg-cream p-6">
                <span aria-hidden="true" className="inline-flex size-11 items-center justify-center rounded-full bg-honey-tint text-honey-deep [&>svg]:size-5">
                  {c.icon}
                </span>
                <h2 className="m-0 lk-card-title text-ink">{c.title}</h2>
                <p className="m-0 text-secondary">{c.text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </Section>

      {/* CTA */}
      <Section tone="ink" space="md" aria-label="Get in touch">
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="lk-display-3 text-cream">
              Taste it for <span className="lk-gold-text">yourself.</span>
            </h2>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-champagne underline underline-offset-4">
              <MapPin aria-hidden="true" className="size-4" /> {BRAND.contact.mapsQuery}
            </a>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button label="Shop honey" variant="honey" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
            <WhatsAppButton variant="secondary" message={`Hi ${BRAND.shortName}, I'd like to know more about your honey.`} />
          </div>
        </div>
      </Section>
    </PageShell>
  );
}
