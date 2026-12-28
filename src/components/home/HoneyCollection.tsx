import "./honey-collection.css";
import { isRemoteImage } from "@/lib/image-src";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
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
  const first = getAvailability(product);
  const firstSize = first.variant?.size || product.weight;

  return (
    <Reveal delay={index * 80} className="h-full">
      <article className="lk-tilt-card group relative flex h-full flex-col overflow-hidden rounded-container border border-border bg-surface shadow-low transition-[box-shadow,transform] duration-medium ease-standard hover:-translate-y-1 hover:shadow-med">
        <Link href={href} className="relative block aspect-square overflow-hidden bg-honey-tint">
          <span className="lk-tilt-media absolute inset-0 flex items-center justify-center p-4 sm:p-6">
            {image ? (
              <Image src={image} unoptimized={isRemoteImage(image)} alt={product.name} fill sizes="(max-width: 767px) 50vw, 25vw" className="object-cover" />
            ) : (
              <>
                <ProductVisual slug={product.slug} name={product.name} decorative className="max-h-full w-auto" />
                <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-surface/85 px-2 py-0.5 text-xs font-medium text-secondary backdrop-blur-sm">
                  Illustration
                </span>
              </>
            )}
          </span>
          {enquiry && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-cream">
              <Clock aria-hidden="true" className="size-3.5" />
              Coming soon
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
          <h3 className="lk-card-title text-ink sm:text-[1.625rem]">
            <Link href={href} className="hover:text-honey-deep">
              {product.name}
            </Link>
          </h3>

          {enquiry ? (
            <p className="m-0 text-sm text-secondary">
              {packs.map((p) => p.size).join(" · ")} <span className="text-ink">· Price coming soon</span>
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Pack sizes">
              {packs.map((p) => {
                const price = unitPriceOf(product, product.variants?.length ? (p as NonNullable<Product["variants"]>[number]) : undefined);
                return (
                  <li key={p.size} className="rounded-full border border-border px-2 py-0.5 text-xs text-secondary">
                    <span className="font-medium text-ink">{p.size}</span>
                    {price > 0 && <span className="tabular-nums"> {formatINR(price)}</span>}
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
    <Section tone="white" space="lg" id="collection" aria-label="The collection" className="lk-home-collection">
      <SectionHeading
        eyebrow="The collection"
        title={<>The <em>range</em></>}
        subtitle={soon.length ? `${soon.join(" and ")} coming soon.` : "Small-batch honey, in the pack that suits your kitchen."}
        action={<span className="max-md:hidden"><Button label="Shop all" variant="secondary" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} /></span>}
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
      {products.length > 0 && (
        <div className="mt-8 flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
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
            <Button label="Shop all honey" variant="honey" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
            <WhatsAppButton label="Ask on WhatsApp" variant="secondary" message={`Hi ${BRAND.shortName}, I'd like help choosing a honey.`} />
          </div>
        </div>
      )}
    </Section>
  );
}
