import Link from "next/link";
import { BadgeCheck, MessageSquareHeart, Star } from "lucide-react";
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
      <Section tone="white" space="md" aria-label="Reviews">
        <div className="flex flex-col items-center gap-3 text-center">
          <span aria-hidden="true" className="inline-flex size-12 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
            <MessageSquareHeart className="size-6" />
          </span>
          <h2 className="lk-display-3 text-ink">Tried our honey? <em>Tell us.</em></h2>
          <p className="m-0 max-w-sm text-base text-secondary">No reviews yet. Be the first to share what you thought.</p>
          <Button label="Choose a honey to review" variant="secondary" href="/shop" as={Link} />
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
