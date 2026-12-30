import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { LabelSeal } from "@/components/shop/LabelArt";
import { PackNote } from "@/components/shop/PackNote";
import { Clock } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import type { Product } from "@/types";
import { getAvailability, isEnquiryOnly, unitPriceOf } from "@/lib/catalog";
import { ProductVisual, Reveal, Section, SectionHeading, WhatsAppButton, formatINR } from "@/components/brand";
import { BRAND } from "@/config/brand";
import { deliveryCopy, type DeliveryInfo } from "./TrustStrip";
import { QuickAddButton } from "./QuickAddButton";
import { usableImage } from "./media";

function CollectionCard({ product, index }: { product: Product; index: number }) {
  const href = `/product/${product.slug}`;
  const image = usableImage(product.image);
  const enquiry = isEnquiryOnly(product);
  const packs = (product.variants?.length ? product.variants : [{ size: product.weight, price: product.price }]).filter((v) => v.size);
  // the first pack that can be bought, so one sold-out size does not hide the others
  const firstSize = (packs.find((v) => getAvailability(product, v.size).purchasable) || packs[0])?.size || product.weight;
  const first = getAvailability(product, product.variants?.length ? firstSize : null);

  return (
    <Reveal delay={index * 80} className="h-full">
      <article className="group relative flex h-full flex-col">
        <Link href={href} className="group/image relative block aspect-[4/5] overflow-hidden rounded-container bg-[var(--lk-leaf-tint)]">
          <span className="absolute inset-0 flex items-center justify-center p-4 sm:p-6">
            {image ? (
              <>
              <Image src={image} unoptimized={isRemoteImage(image)} alt={product.name} fill sizes="(max-width: 767px) 50vw, 25vw" className="object-cover transition-transform duration-500 ease-out group-hover/image:scale-105 motion-reduce:transition-none" />
              </>
            ) : (
              <>
                <ProductVisual slug={product.slug} name={product.name} decorative className="max-h-full w-auto" />
              </>
            )}
          </span>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/55 to-transparent opacity-0 transition-all duration-700 group-hover/image:left-full group-hover/image:opacity-100 group-focus-visible/image:left-full group-focus-visible/image:opacity-100 motion-reduce:transition-none" />
          <LabelSeal slug={product.slug} className="absolute bottom-2 right-2" />
          {enquiry && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-cream">
              <Clock aria-hidden="true" className="size-3.5" />
              On request
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col gap-2 px-0.5 pt-3">
          <h3 className="lk-card-title text-ink sm:text-xl">
            <Link href={href} className="hover:text-honey-deep">
              {product.name}
            </Link>
          </h3>

          {enquiry ? (
            <p className="m-0 text-sm text-secondary">
              {packs.map((p) => p.size).join(", ")}. Price on request.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Pack sizes">
              {packs.map((p) => {
                const price = unitPriceOf(product, product.variants?.length ? (p as NonNullable<Product["variants"]>[number]) : undefined);
                return (
                  <li key={p.size} className="flex items-baseline justify-between gap-2 text-[0.9375rem] text-secondary">
                    <span>{p.size}</span>
                    {price > 0 && <span className="font-semibold tabular-nums text-ink">{formatINR(price)}</span>}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-2">
            {enquiry ? (
              <WhatsAppButton
                label="Enquire"
                size="sm"
                variant="secondary"
                isFullWidth
                message={`Hi ${BRAND.shortName}, I'd like to know when ${product.name} is available and its price.`}
              />
            ) : (
              <>
                {first.purchasable ? (
                  <QuickAddButton product={product} size={firstSize} sizeLabel={firstSize} />
                ) : (
                  <Button label={first.label || "View"} variant="secondary" size="sm" width="100%" href={href} as={Link} />
                )}
              </>
            )}
          </div>
        </div>
      </article>
    </Reveal>
  );
}

/** "The collection": every published product, with real sizes and prices from the store. */
export function HoneyCollection({ products, delivery = null }: { products: Product[]; delivery?: DeliveryInfo | null }) {
  const d = deliveryCopy(delivery);
  const hasDelivery = !!delivery && d.label !== "Delivery";
  const soon = products.filter((p) => isEnquiryOnly(p)).map((p) => p.name);
  return (
    <Section tone="cream" space="lg" id="collection" aria-label="The collection">
      <SectionHeading
        title="All our honey"
        action={<span className="max-md:hidden"><Button label="Shop all" variant="secondary" href="/shop" as={Link} /></span>}
      />
      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-container border border-dashed border-border bg-cream p-10 text-center">
          <ProductVisual slug="honey" name="Honey" size={120} decorative />
          <p className="lk-card-title text-ink">Our honey is being restocked.</p>
          <WhatsAppButton label="Ask on WhatsApp" message={`Hi ${BRAND.shortName}, when will your honey be available?`} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {products.map((p, i) => (
            <CollectionCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
      {products.length > 0 && <PackNote images={products.map((p) => usableImage(p.image))} className="mt-6" />}
      {products.length > 0 && (
        <div className="mt-6 flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="m-0 text-sm text-secondary">
            {hasDelivery ? (
              <>
                <span className="font-semibold text-ink">{d.label}</span> · {d.sub}
              </>
            ) : (
              "Delivery details and charges are shown at checkout."
            )}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button label="Shop all honey" variant="honey" href="/shop" as={Link} />
            <WhatsAppButton label="Ask on WhatsApp" variant="secondary" message={`Hi ${BRAND.shortName}, I'd like help choosing a honey.`} />
          </div>
        </div>
      )}
    </Section>
  );
}
