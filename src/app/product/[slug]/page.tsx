import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Star, CheckCircle, ArrowLeft } from "lucide-react";
import { Header } from "@/components/home/Header";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Footer } from "@/components/home/Footer";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";
import { ProductImageGallery } from "@/components/shop/ProductImageGallery";
import { ProductCard } from "@/components/shop/ProductCard";
import { getProductBySlugFromDb, getProductsFromDb } from "@/lib/products-store";
import { getCombosFromDb, ComboItem } from "@/lib/combos-store";
import { getBundlesFromDb, HijabBundleItem } from "@/lib/bundles-store";
import { parseBundleCardShades } from "@/lib/bundle-shades";
import { Product } from "@/types";

export const dynamic = "force-dynamic";

function mapComboToProduct(combo: ComboItem): Product {
  const stockNum = combo.stock !== undefined ? combo.stock : (combo.inStock ? 50 : 0);
  const benefitsList = Array.isArray(combo.benefits) && combo.benefits.length > 0
    ? combo.benefits.filter(Boolean)
    : (combo.includedItems ? combo.includedItems.split("+").map((s) => s.trim()).filter(Boolean) : []);

  const packSizeLabel = "Combo Bundle Pack";

  return {
    id: combo.id,
    name: combo.title,
    slug: combo.slug,
    price: combo.price,
    originalPrice: combo.mrp,
    mrp: combo.mrp,
    badge: combo.badge || "Special Combo",
    image: combo.image || "/images/zuhi/cat-modal-hijabs.svg",
    images: combo.images && combo.images.length > 0 ? combo.images : [combo.image || "/images/zuhi/cat-modal-hijabs.svg"],
    category: "Combos & Offers",
    categorySlug: "combos",
    rating: 5.0,
    reviewCount: 38,
    inStock: stockNum > 0 && combo.inStock !== false,
    stock: stockNum,
    hsnCode: combo.hsnCode || "",
    weight: packSizeLabel,
    description: combo.description || combo.includedItems || "",
    benefits: benefitsList,
    status: combo.status === "Unpublished" || combo.status === "draft" ? "Unpublished" : "Published",
    isFeatured: combo.featured ?? true,
    variants: [
      {
        size: packSizeLabel,
        price: combo.price,
        mrp: combo.mrp,
      },
    ],
  };
}

function mapBundleToProduct(bundle: HijabBundleItem): Product {
  const stockNum = bundle.stock !== undefined ? bundle.stock : (bundle.inStock ? 20 : 0);
  const packLabel = bundle.packCount || "Hijab Bundle Box";
  const galleryImages = Array.from(
    new Set([bundle.image, ...(bundle.images || [])].filter(Boolean))
  );
  const finalGallery =
    galleryImages.length > 0 ? galleryImages : ["/images/bundles/special-edition-shades.jpg"];
  const cardImages =
    bundle.images && bundle.images.length > 0 ? bundle.images : [finalGallery[0]];
  const hasSeparateCover = Boolean(
    bundle.image &&
      cardImages.length > 0 &&
      bundle.image !== cardImages[0] &&
      finalGallery[0] === bundle.image
  );
  const cardOffset = hasSeparateCover ? 1 : 0;
  const cardShadesMap = parseBundleCardShades(bundle.shadesIncluded);

  const variants = cardImages.map((_, idx) => {
    const cardLabel = `Card ${String.fromCharCode(65 + idx)}`;
    const shadesForCard = cardShadesMap[cardLabel] || cardShadesMap._default || [];
    const cardLimit =
      bundle.cardLimits && typeof bundle.cardLimits[cardLabel] === "number"
        ? bundle.cardLimits[cardLabel]
        : bundle.maxOrderQuantity ?? null;
    return {
      size: cardLabel,
      price: bundle.price,
      mrp: bundle.mrp,
      imageIndex: idx + cardOffset,
      shades: shadesForCard.join(", "),
      maxOrderQuantity: cardLimit && cardLimit > 0 ? cardLimit : null,
    };
  });

  return {
    id: bundle.id,
    name: bundle.title,
    slug: bundle.slug,
    price: bundle.price,
    originalPrice: bundle.mrp,
    mrp: bundle.mrp,
    badge: bundle.badge || "Hijab Bundle",
    image: finalGallery[0],
    images: finalGallery,
    category: "Hijab Bundles",
    categorySlug: "hijab-bundles",
    rating: 5.0,
    reviewCount: 24,
    inStock: stockNum > 0 && bundle.inStock !== false,
    stock: stockNum,
    weight: packLabel,
    description: bundle.description || "",
    benefits: [],
    status: bundle.status === "Unpublished" ? "Unpublished" : "Published",
    isFeatured: bundle.featured ?? true,
    maxOrderQuantity: bundle.maxOrderQuantity ?? null,
    variants,
  };
}

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(slug).toLowerCase().trim();
  let product = await getProductBySlugFromDb(slug);

  if (!product) {
    const combos = await getCombosFromDb();
    const match = combos.find(
      (c) => c.slug.toLowerCase().trim() === cleanSlug || c.id.toLowerCase().trim() === cleanSlug
    );
    if (match && match.status !== "Unpublished" && match.status !== "draft") {
      product = mapComboToProduct(match);
    }
  }

  if (!product) {
    const bundles = await getBundlesFromDb(true);
    const bMatch = bundles.find(
      (b) => b.slug.toLowerCase().trim() === cleanSlug || b.id.toLowerCase().trim() === cleanSlug
    );
    if (bMatch && bMatch.status !== "Unpublished") {
      product = mapBundleToProduct(bMatch);
    }
  }

  if (!product || product.status === "Unpublished") {
    return {
      title: "Product Not Found",
    };
  }

  const pageTitle = product.metaTitle || `${product.name} (${product.weight}) – Buy Online at ₹${product.price}`;
  const pageDesc = product.metaDescription || product.description;

  return {
    title: pageTitle,
    description: pageDesc,
    alternates: {
      canonical: `https://zuhihijabs.in/product/${product.slug}`,
    },
    openGraph: {
      title: product.metaTitle || `${product.name} | Zuhi Hijabs`,
      description: pageDesc,
      images: [product.image],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(slug).toLowerCase().trim();
  let product = await getProductBySlugFromDb(slug);

  let isCombo = false;
  let comboMatch: any = null;

  if (!product) {
    const combos = await getCombosFromDb();
    const match = combos.find(
      (c) => c.slug.toLowerCase().trim() === cleanSlug || c.id.toLowerCase().trim() === cleanSlug
    );
    if (match && match.status !== "Unpublished" && match.status !== "draft") {
      product = mapComboToProduct(match);
      isCombo = true;
      comboMatch = match;
    }
  }

  if (!product) {
    const bundles = await getBundlesFromDb(true);
    const bMatch = bundles.find(
      (b) => b.slug.toLowerCase().trim() === cleanSlug || b.id.toLowerCase().trim() === cleanSlug
    );
    if (bMatch && bMatch.status !== "Unpublished") {
      product = mapBundleToProduct(bMatch);
    }
  }

  if (!product || product.status === "Unpublished") {
    notFound();
  }

  const published = await getProductsFromDb("published");
  let relatedProducts: Product[] = [];

  if (isCombo && comboMatch) {
    const comboText = `${comboMatch.title} ${comboMatch.includedItems || ""} ${comboMatch.description || ""}`.toLowerCase();
    const scored: { product: Product; score: number }[] = [];

    for (const p of published) {
      if (p.id === product.id) continue;
      let score = 0;
      const pName = p.name.toLowerCase();
      const pCat = (p.category || "").toLowerCase();

      // Check item keywords from combo
      if (comboText.includes("jaggery") && pName.includes("jaggery")) score += 15;
      if (comboText.includes("honey") && (pName.includes("honey") || pCat.includes("sweetener"))) score += 10;
      if (comboText.includes("sukku") && (pName.includes("turmeric") || pCat.includes("spices"))) score += 12;
      if (comboText.includes("turmeric") && pName.includes("turmeric")) score += 15;
      if (comboText.includes("groundnut") && pName.includes("groundnut")) score += 15;
      if (comboText.includes("sesame") && pName.includes("sesame")) score += 15;
      if (comboText.includes("coconut") && pName.includes("coconut")) score += 15;
      if (comboText.includes("oil") && pName.includes("oil")) score += 10;
      if (comboText.includes("ghee") && pName.includes("ghee")) score += 15;
      if (comboText.includes("millet") && (pName.includes("millet") || pCat.includes("millet"))) score += 12;
      if (comboText.includes("sevai") && pName.includes("sevai")) score += 15;
      if (comboText.includes("podi") && (pName.includes("pickle") || pCat.includes("pickle") || pCat.includes("spices"))) score += 12;
      if (comboText.includes("immunity") && (pName.includes("turmeric") || pName.includes("jaggery") || pName.includes("sugar") || pName.includes("ghee"))) score += 8;
      if (comboText.includes("wellness") && (pName.includes("jaggery") || pName.includes("turmeric") || pName.includes("sugar"))) score += 6;

      // Word tokens overlap
      const tokens = pName.split(/\s+/).filter((t) => t.length > 3);
      for (const t of tokens) {
        if (comboText.includes(t)) score += 5;
      }

      if (score > 0) {
        scored.push({ product: p, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const matchedProducts = scored.map((s) => s.product);
    const remaining = published.filter(
      (p) => p.id !== product.id && !matchedProducts.some((m) => m.id === p.id)
    );
    relatedProducts = [...matchedProducts, ...remaining].slice(0, 4);
  } else {
    // For regular products: prioritize same category
    const sameCat = published.filter(
      (p) => p.id !== product.id && p.categorySlug === product.categorySlug
    );
    const otherCats = published.filter(
      (p) => p.id !== product.id && p.categorySlug !== product.categorySlug
    );
    relatedProducts = [...sameCat, ...otherCats].slice(0, 4);
  }

  // Schema.org Product JSON-LD structured data for Google SEO Rich Snippets
  const productJsonLd = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    image: [`https://zuhihijabs.in${product.image}`],
    description: product.description,
    sku: product.id,
    brand: {
      "@type": "Brand",
      name: "Zuhi Hijabs",
    },
    offers: {
      "@type": "Offer",
      url: `https://zuhihijabs.in/product/${product.slug}`,
      priceCurrency: "INR",
      price: product.price,
      availability:
        (product.stock !== undefined && product.stock <= 0) || product.inStock === false
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: "Zuhi Hijabs",
      },
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: product.rating,
      reviewCount: product.reviewCount,
    },
  };

  const isOutOfStock = (product.stock !== undefined && product.stock <= 0) || product.inStock === false;

  return (
    <div className="min-h-screen flex flex-col bg-cream-50/40">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <AnnouncementBar />
      <Header />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="text-xs text-stone-500 mb-6 flex items-center gap-2 flex-wrap">
            <Link href="/" className="hover:text-forest-800 transition-colors">Home</Link>
            <span>/</span>
            <Link href={product.categorySlug === "combos" ? "/shop" : `/category/${product.categorySlug}`} className="hover:text-forest-800 transition-colors">
              {product.category}
            </Link>
            <span>/</span>
            <span className="text-forest-900 font-semibold">{product.name}</span>
          </nav>

          {/* Product Overview Split Layout */}
          <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-10 border border-stone-100 shadow-card mb-16 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10">
            {/* Left: Product Image Gallery (Flipkart / Meesho style) */}
            <div className="lg:col-span-6 flex flex-col items-center justify-start">
              <ProductImageGallery
                productId={product.id}
                images={product.images && product.images.length > 0 ? product.images : [product.image]}
                productName={product.name}
                isOutOfStock={isOutOfStock}
                organicCert={product.organicCert}
                badge={product.badge}
              />
            </div>

            {/* Right: Info, Price, Actions */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md">
                    {product.category}
                  </span>
                  {product.reviewCount > 0 ? (
                    <div className="flex items-center text-amber-500 text-xs ml-2">
                      <Star className="w-4 h-4 fill-current mr-1" />
                      <span className="font-bold text-stone-800">{product.rating}</span>
                      <span className="text-stone-400 ml-1">({product.reviewCount} customer reviews)</span>
                    </div>
                  ) : (
                    <span className="ml-2 text-[11px] font-semibold text-[#b1276f] bg-[#fbeef5] px-2 py-0.5 rounded-full">✨ New arrival</span>
                  )}
                </div>

                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-900 tracking-tight mb-4">
                  {product.name}
                </h1>

                {/* Price Display */}
                <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-stone-100">
                  <span className="font-serif text-3xl font-bold text-forest-950">
                    ₹ {product.price}
                  </span>
                  {product.originalPrice && (
                    <span className="text-base text-stone-400 line-through">
                      ₹ {product.originalPrice}
                    </span>
                  )}
                  <span className="text-xs text-emerald-700 bg-emerald-50 font-semibold px-2.5 py-1 rounded-md">
                    Inclusive of all taxes
                  </span>
                </div>

                {/* Description */}
                <p className="text-sm text-stone-600 leading-relaxed mb-6">
                  {product.description}
                </p>

                {/* Key Points / Benefits List (Only shown if admin added key points) */}
                {product.benefits && product.benefits.length > 0 && (
                  <div className="space-y-2 mb-6">
                    <h3 className="text-xs font-semibold text-stone-800 uppercase tracking-wider">
                      Key Highlights &amp; Benefits
                    </h3>
                    {product.benefits.map((b, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-stone-600">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Client Add to Cart component */}
              <ProductDetailClient product={product} />
            </div>
          </div>

          {/* Related / Also Bought Products */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-2">
              <div>
                <h2 className="font-serif text-2xl font-bold text-forest-900">
                  {isCombo ? "Customers Also Bought With This Combo" : "Customers Also Bought"}
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  {isCombo
                    ? "Essential products included in or frequently paired with this combo bundle"
                    : "Popular items frequently paired with this product"}
                </p>
              </div>
              <Link href="/shop" className="text-xs font-semibold text-emerald-800 hover:underline shrink-0">
                View all products →
              </Link>
            </div>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
