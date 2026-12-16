import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getProductsFromDb } from "@/lib/products-store";
import { getProductSalesCountMap } from "@/lib/orders-store";
import { ProductCard } from "@/components/shop/ProductCard";

export const FeaturedProducts = async () => {
  const [published, salesMap] = await Promise.all([
    getProductsFromDb("published"),
    getProductSalesCountMap(),
  ]);

  const featured = published.filter((p) => p.isFeatured);
  const featuredProducts = featured.length > 0 ? featured : published.slice(0, 4);
  return (
    <section className="py-14 sm:py-20 bg-[#fdf8fa] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header with Heading and View All link */}
        <div className="text-center mb-8 sm:mb-11">
          <p className="flex items-center justify-center gap-3 text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] text-[#a3266a]">
            <span aria-hidden className="h-px w-8 sm:w-12 bg-[#a3266a]/40" />
            Customer Favourites
            <span aria-hidden className="h-px w-8 sm:w-12 bg-[#a3266a]/40" />
          </p>
          <h2 className="mt-2.5 font-serif text-[30px] sm:text-4xl lg:text-[44px] font-bold text-[#45112f] tracking-tight leading-tight">
            Bestsellers, <span className="text-[#a3266a]">Ready to Shop</span>
          </h2>
          <p className="mt-2 text-[13px] sm:text-sm text-[#5b4a55] max-w-lg mx-auto leading-relaxed">
            Our most-loved hijabs, chosen for their comfort, quality and timeless style.
          </p>
        </div>


        {/* 4-up grid on desktop (matches the design), 2-up on phones */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {featuredProducts.slice(0, 4).map((product) => {
            const count = product.salesCountMode === "manual"
              ? (Number(product.manualSalesCount) || 0)
              : (salesMap[product.id] || salesMap[product.slug] || salesMap[product.name.toLowerCase().trim()] || 0);

            return (
              <ProductCard
                key={product.id}
                product={product}
                showBuyersBadge={true}
                buyersCount={count}
              />
            );
          })}
        </div>

        <div className="mt-8 sm:mt-10 text-center">
          <Link
            href="/shop"
            className="group inline-flex items-center gap-2 px-7 py-3 rounded-full border-2 border-[#6c1d4a] bg-white/85 text-[#6c1d4a] text-sm font-bold shadow-[0_6px_16px_-8px_rgba(108,29,74,0.35)] hover:bg-[#6c1d4a] hover:text-white hover:-translate-y-0.5 transition-all duration-300"
          >
            View All Products
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
};
