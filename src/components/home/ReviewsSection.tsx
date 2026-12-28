import Link from "next/link";
import { ArrowRight, BadgeCheck, Heart, Leaf, MessageSquareHeart, Package, Star } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Reveal, Section, SectionHeading } from "@/components/brand";
import type { ReviewItem } from "@/lib/reviews-store";

function Stars({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${r} out of 5`} role="img">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} aria-hidden="true" className={`size-4 ${i < r ? "fill-honey text-honey-deep" : "text-border"}`} />
      ))}
    </span>
  );
}

/**
 * Real, approved customer reviews only (Admin → Reviews). With none yet, a quiet
 * "be the first" prompt is shown instead: nothing is ever invented.
 */
export function ReviewsSection({ reviews }: { reviews: ReviewItem[] }) {
  const list = reviews.filter((r) => r.status === "approved" && r.comment?.trim()).slice(0, 6);

  if (list.length === 0) {
    return (
      <Section tone="white" space="lg" aria-label="Reviews">
        <div className="grid items-center gap-8 overflow-hidden rounded-page border border-champagne-500/45 bg-gradient-to-br from-cream via-surface to-honey-tint/40 p-6 shadow-med sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:p-12">
          <div className="flex flex-col items-start gap-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-champagne-500/50 bg-cream/80 px-3 py-1.5 text-sm font-semibold uppercase tracking-wider text-leaf-800">
              <MessageSquareHeart aria-hidden="true" className="size-4" />
              Customer notes
            </span>
            <h2 className="m-0 lk-display-3 text-leaf-800">Tried our honey? <em className="text-honey-deep">Tell us.</em></h2>
            <p className="m-0 max-w-xl text-base leading-relaxed text-secondary sm:text-lg">
              There aren&apos;t any customer reviews here yet. After you&apos;ve tried a jar, share a rating and a few words to help another honey lover choose.
            </p>
            <Button
              label="Choose a honey to review"
              variant="primary"
              href="/shop"
              as={Link}
              className="!bg-leaf-800 !text-white hover:!bg-leaf-700"
              endContent={<ArrowRight className="size-4" />}
            />
            <p className="m-0 text-sm text-secondary">
              On a product page, select <span className="font-semibold text-ink">Write a review</span>. Reviews are shown after our team checks them.
            </p>
          </div>

          <aside className="rounded-3xl border border-white/80 bg-surface/80 p-5 shadow-low backdrop-blur-sm sm:p-7">
            <h3 className="m-0 font-serif text-xl font-semibold text-leaf-800">A helpful review can mention</h3>
            <p className="mb-0 mt-2 text-sm leading-relaxed text-secondary">A few honest details are all it takes.</p>
            <ul className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
              <li className="flex items-center gap-3 rounded-2xl bg-honey-tint/45 p-3 text-sm font-medium text-ink">
                <Leaf aria-hidden="true" className="size-5 shrink-0 text-leaf-700" />
                The flavour and aroma
              </li>
              <li className="flex items-center gap-3 rounded-2xl bg-honey-tint/45 p-3 text-sm font-medium text-ink">
                <Heart aria-hidden="true" className="size-5 shrink-0 text-leaf-700" />
                How you enjoy it
              </li>
              <li className="flex items-center gap-3 rounded-2xl bg-honey-tint/45 p-3 text-sm font-medium text-ink">
                <Package aria-hidden="true" className="size-5 shrink-0 text-leaf-700" />
                Which pack you tried
              </li>
            </ul>
          </aside>
        </div>
      </Section>
    );
  }

  return (
    <Section tone="white" space="lg" aria-label="Customer reviews">
      <SectionHeading eyebrow="Reviews" title={<>From our <em>customers</em></>} />
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
        {list.map((r, i) => (
          <li key={r.id}>
            <Reveal delay={(i % 3) * 80} className="h-full">
              <figure className="m-0 flex h-full flex-col gap-3 rounded-container border border-border bg-cream p-5">
                <Stars rating={r.rating} />
                {r.title && <p className="lk-card-title text-ink">{r.title}</p>}
                <blockquote className="m-0 text-base leading-relaxed text-ink">{r.comment}</blockquote>
                <figcaption className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 text-sm text-secondary">
                  <span className="font-semibold text-ink">{r.name}</span>
                  {r.verified && (
                    <span className="inline-flex items-center gap-1 text-xs text-success-text">
                      <BadgeCheck aria-hidden="true" className="size-3.5" />
                      Verified buyer
                    </span>
                  )}
                  {r.productName && <span className="w-full text-xs">on {r.productName}</span>}
                </figcaption>
              </figure>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  );
}
