import { HoneyBenefits } from "@/components/home/HoneyBenefits";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { ProductDetailClient, type ProductReview } from "@/components/shop/ProductDetailClient";
import { getProductBySlugFromDb, getProductsFromDb } from "@/lib/products-store";
import { getReviewsFromDb } from "@/lib/reviews-store";
import { getAvailability, isEnquiryOnly, isPublished } from "@/lib/catalog";
import { BRAND } from "@/config/brand";
import { withUsableImages } from "@/lib/product-images";
import { pairsFor } from "@/lib/pairs";
import type { Product } from "@/types";

export const revalidate = 60;
export const dynamicParams = true;
/** No pages are built ahead of time; each product page is rendered on first visit, then cached for 60 s. */
export function generateStaticParams() {
  return [];
}

const siteUrl = BRAND.siteUrl.replace(/\/$/, "");

async function load(slug: string): Promise<Product | null> {
  const p = await getProductBySlugFromDb(slug).catch(() => null);
  return p && isPublished(p) ? withUsableImages(p) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) return { title: "Product not found" };
  const title = p.metaTitle?.replace(` | ${BRAND.name}`, "") || p.name;
  const description = p.metaDescription || p.description?.slice(0, 160) || `${p.name} from ${BRAND.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/product/${p.slug}` },
    openGraph: { title: p.metaTitle || `${p.name} | ${BRAND.name}`, description, url: `${siteUrl}/product/${p.slug}`, type: "website", siteName: BRAND.name, locale: "en_IN" },
  };
}

/** schema.org Product with real offers only; aggregateRating only when approved reviews exist. */
function productJsonLd(p: Product, reviews: ProductReview[]) {
  const url = `${siteUrl}/product/${p.slug}`;
  const offers = isEnquiryOnly(p)
    ? undefined
    : (p.variants?.length ? p.variants : [{ size: p.weight, price: p.price }])
        .filter((v) => Number(v.price) > 0)
        .map((v) => ({
          "@type": "Offer",
          name: `${p.name} ${v.size}`,
          price: Number(v.price).toFixed(2),
          priceCurrency: "INR",
          availability: getAvailability(p, v.size).purchasable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url,
          seller: { "@type": "Organization", name: BRAND.name },
        }));
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || p.metaDescription || p.name,
    sku: p.variants?.[0]?.sku || p.id,
    brand: { "@type": "Brand", name: BRAND.name },
    category: p.category,
    url,
  };
  if (p.image && /^https?:\/\//.test(p.image)) data.image = [p.image];
  if (offers?.length) data.offers = offers;
  if (reviews.length > 0) {
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
    data.aggregateRating = { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: reviews.length };
  }
  return data;
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await load(slug);
  if (!product) notFound();

  const [all, allReviews] = await Promise.all([
    getProductsFromDb("published").catch(() => [] as Product[]),
    getReviewsFromDb("approved").catch(() => []),
  ]);
  const reviews: ProductReview[] = allReviews
    .filter((r) => r.status === "approved" && (r.productName || "").trim().toLowerCase() === product.name.trim().toLowerCase())
    .map((r) => ({ id: r.id, name: r.name, rating: r.rating, title: r.title, comment: r.comment, date: r.date, verified: r.verified }));
  // "Pairs well with": the owner's list (product.relatedIds) or, by default, the other products of the same kind (other honeys).
  const pairs = pairsFor(product, all.map((p) => withUsableImages(p)), 4);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--lk-leaf-tint)]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <script
          type="application/ld+json"
          // JSON.stringify of catalogue data; "<" escaped so text cannot close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, reviews)).replace(/</g, "\\u003c") }}
        />
        <ProductDetailClient product={product} reviews={reviews} pairs={pairs} productUrl={`${siteUrl}/product/${product.slug}`} />
        {/* honey only: "no fat" and the rest are not true of a jar of nuts */}
        {product.categorySlug === "honey" && <HoneyBenefits hibiscus={/hibiscus/i.test(product.name)} />}
      </main>
      <Footer />
      {/* room for the phone buy bar */}
      <div aria-hidden="true" className="h-20 bg-ink lg:hidden" />
    </div>
  );
}
