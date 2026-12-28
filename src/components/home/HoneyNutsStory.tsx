import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";
import { NutsScroll } from "./NutsScroll";

/** Scroll story for Honey Mixed Nuts. Copy stays neutral: no price, ingredients list or claims until the client confirms them. */
export function HoneyNutsStory() {
  return (
    <NutsScroll alt="Illustration: nuts and dry fruits drop into a jar of honey, then its lid closes">
      <h2 id="nuts-story-title" className="lk-display-1 lk-story-title">
        <span className="block">Honey</span> <span className="block">Mixed Nuts</span>
      </h2>
      <p className="lk-story-body">Nuts and dry fruit set in honey, sealed in a jar. Message us on WhatsApp for the price.</p>
      <div className="flex w-full flex-row flex-wrap gap-3 pt-1 sm:w-auto [&>*]:shrink-0">
        <span className="sm:hidden">
          <WhatsAppButton label="Enquire" variant="honey" size="lg" message={`Hi ${BRAND.shortName}, I'd like to know more about Honey Mixed Nuts.`} />
        </span>
        <span className="max-sm:hidden">
          <WhatsAppButton label="Enquire on WhatsApp" variant="honey" size="lg" message={`Hi ${BRAND.shortName}, I'd like to know more about Honey Mixed Nuts.`} />
        </span>
        <Button label="View product" variant="secondary" size="lg" href="/product/honey-mixed-nuts" as={Link} className="lk-story-ghost" />
      </div>
    </NutsScroll>
  );
}
