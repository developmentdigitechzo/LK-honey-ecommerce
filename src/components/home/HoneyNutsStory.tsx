import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";
import { NutsScroll } from "./NutsScroll";

/** Scroll story for Honey Mixed Nuts. Copy stays neutral: no price, ingredients list or claims until the client confirms them. */
export function HoneyNutsStory() {
  return (
    <NutsScroll alt="Illustration: nuts and dry fruits drop into a jar of honey, then its lid closes">
      <span className="text-xs font-semibold uppercase tracking-widest text-honey-deep">From the {BRAND.shortName} range</span>
      <h2
        id="nuts-story-title"
        className="m-0 font-serif text-4xl font-bold leading-none tracking-tight text-ink [text-wrap:balance] sm:text-5xl lg:text-6xl"
      >
        Honey Mixed <em className="font-serif italic text-honey-deep">Nuts</em>
      </h2>
      <p className="m-0 max-w-md text-base leading-relaxed text-secondary sm:text-lg">
        Nuts and dry fruits set in honey, sealed in a jar. Message us on WhatsApp to enquire.
      </p>
      <div className="flex w-full flex-row flex-wrap gap-3 pt-1 sm:w-auto [&>*]:shrink-0">
        <span className="sm:hidden">
          <WhatsAppButton label="Enquire" variant="honey" size="lg" message={`Hi ${BRAND.shortName}, I'd like to know more about Honey Mixed Nuts.`} />
        </span>
        <span className="max-sm:hidden">
          <WhatsAppButton label="Enquire on WhatsApp" variant="honey" size="lg" message={`Hi ${BRAND.shortName}, I'd like to know more about Honey Mixed Nuts.`} />
        </span>
        <Button label="View product" variant="secondary" size="lg" href="/product/honey-mixed-nuts" as={Link} endContent={<ArrowRight className="size-4" />} />
      </div>
    </NutsScroll>
  );
}
