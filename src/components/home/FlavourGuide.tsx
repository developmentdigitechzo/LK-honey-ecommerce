import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Product } from "@/types";
import { isEnquiryOnly } from "@/lib/catalog";
import { packRows, lowestPer100 } from "@/lib/pack-compare";
import { Reveal, Section, SectionHeading, formatINR } from "@/components/brand";
import { ProductImage } from "@/components/shop/ProductImage";

/**
 * "Compare the packs": every buyable honey with its real packs, prices and price per 100 g.
 * All of it comes from the product store (names, packs, prices, and the owner's optional `tasteNote`).
 * Nothing about colour, taste or pairings is written here: if the owner has not supplied a taste line, none is shown.
 */
export function FlavourGuide({ products }: { products: Product[] }) {
  const list = products.filter((p) => !isEnquiryOnly(p)).slice(0, 4);
  if (list.length < 2) return null;

  return (
    <Section tone="honey" space="lg" aria-label="Compare the packs">
      <SectionHeading eyebrow="Choose your honey" title={<>Compare the <em>packs</em></>} align="center" subtitle="Real prices, with the price per 100 g so you can compare sizes." />
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3 md:gap-6">
        {list.map((p, i) => {
          const rows = packRows(p);
          const best = lowestPer100(rows);
          const packs = rows.length ? rows : (p.variants || []).filter((v) => Number(v.price) > 0).map((v) => ({ size: v.size, price: Number(v.price), per100: 0, grams: 0, purchasable: true }));
          return (
            <li key={p.id}>
              <Reveal delay={i * 80} className="h-full">
                <Link
                  href={`/product/${p.slug}`}
                  className="group flex h-full flex-col gap-4 rounded-container border border-border bg-surface p-4 shadow-low transition-[box-shadow,transform] duration-medium ease-standard hover:-translate-y-1 hover:shadow-med motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-5"
                >
                  <span className="flex items-center gap-4">
                    <span className="relative size-20 shrink-0 overflow-hidden rounded-element border border-border">
                      <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="80px" showIllustrationLabel={false} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="lk-card-title text-ink">{p.name}</span>
                      {p.tasteNote && <span className="text-sm text-secondary">{p.tasteNote}</span>}
                    </span>
                  </span>
                  <ul className="m-0 flex list-none flex-col divide-y divide-border border-t border-border p-0" aria-label={`${p.name} packs`}>
                    {packs.map((r) => (
                      <li key={r.size} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                        <span className="font-semibold text-ink">{r.size}</span>
                        <span className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-ink">{formatINR(r.price)}</span>
                          {r.per100 > 0 && <span className="text-secondary">{`${formatINR(r.per100)} / 100 g`}</span>}
                          {best?.size === r.size && <span className="sr-only">Lowest price per 100 g</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-honey-deep">
                    View {p.name}
                    <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-fast group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ul>
      <div className="mt-8 flex justify-center">
        <Button label="Shop all honey" variant="honey" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
      </div>
    </Section>
  );
}
