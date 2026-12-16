import React from "react";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { HeroBanner } from "@/components/home/HeroBanner";
import { ShopByCategory } from "@/components/home/ShopByCategory";
import { BrandPromise } from "@/components/home/BrandPromise";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { CombosSection } from "@/components/home/CombosSection";
import { LifestyleBanner } from "@/components/home/LifestyleBanner";
import { Footer } from "@/components/home/Footer";
import { CommunityBanner } from "@/components/home/CommunityBanner";
import { SignatureProductSection } from "@/components/home/SignatureProductSection";
import { DirectStoreSection } from "@/components/home/DirectStoreSection";
import { HijabSetBundle } from "@/components/home/HijabSetBundle";
import { getCombosFromDb } from "@/lib/combos-store";
import { getBundlesFromDb } from "@/lib/bundles-store";
import { ZuhiStorySection } from "@/components/home/ZuhiStorySection";
import { ReviewsSection } from "@/components/home/ReviewsSection";
import { InstagramReelsSection } from "@/components/home/InstagramReelsSection";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getSpotlightProductFromDb } from "@/lib/spotlight-store";
import { getProductsFromDb } from "@/lib/products-store";
import { getApprovedReviewsFromDb } from "@/lib/reviews-store";
import { getSiteImagesFromDb } from "@/lib/site-images-store";
import { getTopCollectionFromDb } from "@/lib/top-collection-store";
import { TopCollectionSection } from "@/components/home/TopCollectionSection";
import { PromoShippingBanner } from "@/components/home/PromoShippingBanner";
import { getStoreSettingsFromDb } from "@/lib/store-settings";
import { isPromoFreeShippingActive } from "@/lib/shipping";
import { Reveal } from "@/components/zuhi/Motion";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const allCategories = await getCategoriesFromDb();
  const publishedCategories = allCategories.filter((c) => c.status !== "Unpublished");
  const spotlightData = await getSpotlightProductFromDb();
  const publishedProducts = await getProductsFromDb("published").catch(() => []);
  const spotlightCleanTitle = (spotlightData?.title || "").toLowerCase().trim();
  const spotlightSlugGuess = spotlightCleanTitle.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const matchedSpotlightProduct = spotlightCleanTitle
    ? publishedProducts.find(
        (p) =>
          p.name.toLowerCase().trim() === spotlightCleanTitle ||
          p.slug.toLowerCase().trim() === spotlightSlugGuess
      )
    : undefined;
  const initialReviews = await getApprovedReviewsFromDb();
  const siteImages = await getSiteImagesFromDb();
  const topCollectionItems = await getTopCollectionFromDb();
  const storeSettings = await getStoreSettingsFromDb().catch(() => null);
  const showPromoBanner =
    !!storeSettings &&
    isPromoFreeShippingActive(storeSettings) &&
    storeSettings.promoFreeShippingBannerEnabled !== false &&
    Boolean((storeSettings.promoFreeShippingBannerText || "").trim());
  // Cheapest/featured live hijab bundle drives the "Hijab Set Bundle" CTA (falls back to cheapest combo).
  const liveBundles = await getBundlesFromDb(true).catch(() => []);
  const featuredBundle =
    liveBundles.find((b) => b.featured) || [...liveBundles].sort((x, y) => x.price - y.price)[0];
  const liveCombos = !featuredBundle ? await getCombosFromDb(true).catch(() => []) : [];
  const cheapestCombo = [...liveCombos].sort((x, y) => x.price - y.price)[0];
  const bundlePrice = featuredBundle?.price ?? cheapestCombo?.price;
  const bundleMrp = featuredBundle?.mrp ?? cheapestCombo?.mrp;

  return (
    <main className="min-h-screen flex flex-col bg-[#fdf7f9]">
      {/* Section 1: Announcement Bar */}
      <AnnouncementBar />

      {/* Section 2: Navigation Header */}
      <Header />

      {/* Section 3: Hero Banner */}
      <HeroBanner
        desktopImage={siteImages.home_hero_desktop}
        mobileImage1={siteImages.home_hero_mobile_1}
        mobileImage2={siteImages.home_hero_mobile_2}
        mobileImage3={siteImages.home_hero_mobile_3}
        shadeImages={{
          blush: siteImages.home_hero_blush,
          plum: siteImages.home_hero_plum,
          navy: siteImages.home_hero_navy,
          mauve: siteImages.home_hero_mauve,
        }}
      />

      {showPromoBanner && storeSettings?.promoFreeShippingBannerText && (
        <PromoShippingBanner
          text={storeSettings.promoFreeShippingBannerText}
          endDate={storeSettings.promoFreeShippingEndDate}
        />
      )}

      {/* Section 3.5: Top Collection (4 Cover-to-Video Showcase Cards) */}
      <Reveal><TopCollectionSection initialItems={topCollectionItems} /></Reveal>

      {/* Section 4: Shop by Category (Placed right after Home Hero) */}
      <Reveal><ShopByCategory initialCategories={publishedCategories} /></Reveal>

      {/* Section 4.5: Signature Product Spotlight - Handbag Section (Placed right after Category) */}
      <SignatureProductSection initialData={spotlightData} linkedProduct={matchedSpotlightProduct} />

      {/* Section 5: Curated Combos & Value Deals */}
      <div id="hijab-sets" className="scroll-mt-28"><Reveal><CombosSection /></Reveal></div>

      {/* Section 5: Featured Products (Combos ku apram) */}
      <Reveal><FeaturedProducts /></Reveal>

      {/* Section 5.4: Hijab Set Bundle CTA (24 Nov design) */}
      <HijabSetBundle
        price={bundlePrice}
        mrp={bundleMrp}
        href="/shop?bundles=1"
        imageSrc={siteImages.home_bundle_box || "/images/zuhi/bundle/bundle-box.webp"}
      />

      {/* Section 5.5: The Zuhi Story (24 Nov design) */}
      <ZuhiStorySection imageSrc={siteImages.home_story_image} />

      {/* Section 6: The Zuhi Promise */}
      <BrandPromise imageSrc={siteImages.home_brand_promise} />

      {/* Section 6.5: Customer Reviews (2-Row Dual-Direction Marquee) */}
      <Reveal><ReviewsSection initialReviews={initialReviews} /></Reveal>

      {/* Section 6.8: Instagram Reels & Videos (@zuhi_hijabs) */}
      <Reveal><InstagramReelsSection /></Reveal>

      {/* Section 7: Lifestyle / Family Wellness Banner */}
      <LifestyleBanner imageSrc={siteImages.home_lifestyle_family || "/images/lifestyle-banner-bg.jpg"} />

      {/* Section 7.5: Community Newsletter Banner (Right Above Footer) */}
      <Reveal><CommunityBanner bgImage={siteImages.home_community_bg} /></Reveal>

      {/* Section 8: Footer */}
      <Footer />
    </main>
  );
}
