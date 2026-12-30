import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Scale } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import type { Product } from "@/types";
import { packRows } from "@/lib/pack-compare";
import { isEnquiryOnly } from "@/lib/catalog";
import { formatINR } from "@/components/brand/PriceTag";
import { PackNote } from "@/components/shop/PackNote";
import { ProductImage } from "@/components/shop/ProductImage";

export function PackCompareSection({ products }: { products: Product[] }) {
  const comparisons = products
    .filter((product) => product.categorySlug === "honey" && !isEnquiryOnly(product))
    .map((product) => ({ product, rows: packRows(product) }))
    .filter(({ rows }) => rows.length > 1)
    .slice(0, 3);

  if (!comparisons.length) return null;

  return (
    <section
      aria-labelledby="pack-compare-title"
      className="relative isolate overflow-hidden py-10 sm:py-14 lg:py-20"
    >
      <Image src="/images/nuts/Pastel%20Honeycomb%20Meadow%20Background.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-center" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background: "linear-gradient(90deg, rgba(250, 248, 225, 0.96), rgba(220, 238, 190, 0.85))",
        }}
      />
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-7 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-leaf-700/15 bg-cream/85 px-3 py-1.5 text-sm font-semibold text-leaf-800">
            <Scale aria-hidden="true" className="size-4" />
            Choose your honey
          </span>
          <h2 id="pack-compare-title" className="lk-display-2 mb-2 mt-4 text-[#173D20]">
            Compare the <em className="text-[#C58A16]">packs</em>
          </h2>
          <p className="m-0 max-w-lg text-base leading-relaxed text-[#354B36] sm:text-lg">
            Compare the listed pack prices and price per 100 g to find a size that suits you.
          </p>
        </div>

        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3">
          {comparisons.map(({ product, rows }) => (
            <li key={product.id}>
              <article className="flex h-full flex-col rounded-3xl border border-champagne-500/55 bg-cream/95 p-4 shadow-med backdrop-blur-sm sm:p-5">
                <div className="grid grid-cols-[7rem_1fr] items-center gap-4">
                  <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`} className="relative block aspect-square overflow-hidden rounded-2xl bg-honey-tint">
                    <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="112px" />
                  </Link>
                  <div className="min-w-0">
                    <h3 className="lk-display-4 m-0 text-leaf-950">{product.name}</h3>
                    <p className="mb-0 mt-1 text-sm text-secondary">{product.description || `From ${product.category}.`}</p>
                  </div>
                </div>

                <dl className="mb-4 mt-4">
                  {rows.map((row) => (
                    <div key={row.size} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-t border-champagne-500/45 py-2.5 text-sm">
                      <dt className="font-semibold text-leaf-900">{row.size}</dt>
                      <dd className="m-0 font-semibold tabular-nums text-ink">{formatINR(row.price)}</dd>
                      <dd className="m-0 text-right tabular-nums text-secondary">{formatINR(row.per100)} / 100 g</dd>
                    </div>
                  ))}
                </dl>

                <Button
                  label={`View ${product.name}`}
                  variant="secondary"
                  href={`/product/${product.slug}`}
                  as={Link}
                  className="mt-auto min-h-11 w-full rounded-full border-leaf-700/50 text-leaf-900 hover:bg-leaf-50"
                  endContent={<ArrowRight aria-hidden="true" className="size-4" />}
                />
              </article>
            </li>
          ))}
        </ul>

        <PackNote images={comparisons.map(({ product }) => product.image)} className="mt-4 !text-ink" />
        <div className="mt-7 flex justify-center">
          <Button
            label="Shop all honey"
            variant="primary"
            href="/category/honey"
            as={Link}
            className="min-h-12 rounded-full !bg-leaf-800 !text-white hover:!bg-leaf-700"
            style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}
            icon={<ArrowRight aria-hidden="true" className="size-4" />}
          />
        </div>
      </div>
    </section>
  );
}
