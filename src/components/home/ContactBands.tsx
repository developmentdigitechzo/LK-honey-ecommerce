import Link from "next/link";
import { Phone } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Reveal, Section, WhatsAppButton } from "@/components/brand";
import { NewsletterForm } from "@/components/common/NewsletterForm";
import { BRAND } from "@/config/brand";

/** Honey-gold WhatsApp enquiry band. */
export function WhatsAppBand() {
  return (
    <section aria-label="Order on WhatsApp" className="relative w-full overflow-hidden bg-honey text-ink">
      <div className="relative mx-auto flex w-full max-w-7xl flex-col items-start gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between md:py-16 lg:px-8">
        <Reveal className="flex max-w-xl flex-col gap-2">
          <h2 className="lk-display-3 text-ink [&_em]:text-ink">Prefer to chat? <em>Order on WhatsApp.</em></h2>
          <p className="m-0 text-base text-ink/80 sm:text-lg">Questions about a honey, a pack size or a bulk order. Send us a message.</p>
        </Reveal>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <WhatsAppButton label="Chat on WhatsApp" variant="primary" size="lg" message={`Hi ${BRAND.shortName}, I have a question about your honey.`} />
          <Button label={BRAND.contact.phoneDisplay} variant="secondary" size="lg" href={`tel:${BRAND.contact.phoneE164}`} icon={<Phone className="size-4" />} />
        </div>
      </div>
    </section>
  );
}

/** Email signup band (existing /api/subscribers). */
export function NewsletterBand() {
  return (
    <Section tone="cream" space="md" width="narrow" aria-label="Newsletter">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="lk-eyebrow text-honey-deep">Stay in the loop</span>
        <h2 className="lk-display-3 text-ink">New harvests, <em>first.</em></h2>
        <p className="m-0 max-w-md text-secondary">Occasional emails about new honeys, restocks and offers.</p>
        <div className="w-full max-w-md">
          <NewsletterForm source="home" />
        </div>
        <p className="m-0 text-xs text-secondary">
          See our{" "}
          <Link href="/privacy-policy" className="underline underline-offset-4 hover:text-ink">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </Section>
  );
}
