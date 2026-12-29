import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { HomeHero } from "@/components/home/HomeHero";
import { HoneyBenefits } from "@/components/home/HoneyBenefits";
import { HoneyBench } from "@/components/home/HoneyBench";
import { PackCompareSection } from "@/components/home/PackCompareSection";
import { HoneyNutsStory } from "@/components/home/HoneyNutsStory";
import { HoneyCollection } from "@/components/home/HoneyCollection";
import { BrandStory } from "@/components/home/BrandStory";
import { TrustStrip, type DeliveryInfo } from "@/components/home/TrustStrip";
import { GiftingBand } from "@/components/home/GiftingBand";
import { ReviewsSection } from "@/components/home/ReviewsSection";
import { usableImage, withUsableImages } from "@/components/home/media";
import { WelcomeStrip } from "@/components/shop/WelcomeStrip";
import { getProductsFromDb } from "@/lib/products-store";
import { getApprovedReviewsFromDb } from "@/lib/reviews-store";
import { getSiteImagesFromDb } from "@/lib/site-images-store";
import { getStoreSettingsFromDb } from "@/lib/store-settings";
import type { Product } from "@/types";

export const revalidate = 60;

/** Purchasable products first (by sortOrder), enquiry-only (e.g. Honey Mixed Nuts) last. */
function orderProducts(list: Product[]): Product[] {
  const priced = (p: Product) => (p.variants?.length ? p.variants.some((v) => Number(v.price) > 0) : Number(p.price) > 0);
  return [...list].sort((a, b) => {
    const pa = priced(a) ? 0 : 1;
    const pb = priced(b) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });
}

export default async function HomePage() {
  const [products, reviews, siteImages, settings] = await Promise.all([
    getProductsFromDb("published").catch(() => [] as Product[]),
    getApprovedReviewsFromDb().catch(() => []),
    getSiteImagesFromDb().catch(() => ({}) as Record<string, string>),
    getStoreSettingsFromDb().catch(() => null),
  ]);

  const resolved = products.map((p) => withUsableImages(p));
  const ordered = orderProducts(resolved).slice(0, 8);
  const img = (k: string) => usableImage(siteImages[k]);
  const delivery: DeliveryInfo | null = settings
    ? {
        shippingMode: settings.shippingMode,
        freeShippingAbove: settings.freeShippingAbove,
        deliveryEstimate: settings.deliveryEstimate,
        serviceableStates: settings.serviceableStates,
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <Header overlay />
      <main id="main" className="flex-1">
        <HomeHero desktopImage={img("home_hero_desktop")} mobileImage={img("home_hero_mobile")} />
        <TrustStrip settings={delivery} />
        <PackCompareSection products={ordered} />
        <HoneyBench products={ordered} />
        <WelcomeStrip products={ordered} />
        <HoneyCollection products={ordered} delivery={delivery} />
        <HoneyNutsStory />
        <HoneyBenefits homepage />
        <BrandStory image={img("home_story_image")} />
        <GiftingBand image={img("home_gifting_image")} />
        <ReviewsSection reviews={reviews} />
      </main>
      <Footer />
    </div>
  );
}
