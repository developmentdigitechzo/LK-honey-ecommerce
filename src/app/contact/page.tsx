import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { Section, WhatsAppButton } from "@/components/brand";
import { PageIntro, PageShell } from "@/components/common/PageShell";
import { BRAND, fullAddress } from "@/config/brand";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${BRAND.name}, ${BRAND.contact.locality}, ${BRAND.contact.city}: phone, WhatsApp and email.`,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact | ${BRAND.name}`, url: "/contact", siteName: BRAND.name, locale: "en_IN", type: "website" },
};

const MAP_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(BRAND.contact.mapsQuery)}&output=embed`;
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.contact.mapsQuery)}`;

function ContactCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-4 rounded-container border border-border bg-surface p-5">
      <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-honey-tint text-honey-deep [&>svg]:size-5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-widest text-secondary">{title}</span>
        {children}
      </span>
    </li>
  );
}

export default function ContactPage() {
  const { contact } = BRAND;
  return (
    <PageShell>
      <PageIntro eyebrow="Contact" title="We'd love to hear from you" subtitle="Orders, questions, gifts or feedback. WhatsApp is the quickest way to reach us." className="!bg-[var(--color-background-green)]" />

      <Section tone="cream" space="lg" className="!bg-[var(--color-background-green)]" aria-label="Contact details and form">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              <ContactCard icon={<Phone />} title="Phone & WhatsApp">
                <a href={`tel:${contact.phoneE164}`} className="text-lg font-semibold text-ink hover:text-honey-deep">
                  {contact.phoneDisplay}
                </a>
                <span className="mt-2">
                  <WhatsAppButton size="sm" message={`Hi ${BRAND.shortName}, I have a question.`} />
                </span>
              </ContactCard>
              <ContactCard icon={<Mail />} title="Email">
                <a href={`mailto:${contact.email}`} className="break-all text-base font-semibold text-ink hover:text-honey-deep">
                  {contact.email}
                </a>
              </ContactCard>
              <ContactCard icon={<MapPin />} title="Location">
                <span className="text-base font-semibold text-ink">{fullAddress()}</span>
                <a href={MAP_LINK} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-honey-deep underline underline-offset-4">
                  Open in Google Maps
                </a>
              </ContactCard>
            </ul>
            <div className="overflow-hidden rounded-container border border-border bg-muted">
              <iframe
                title={`Map of ${contact.mapsQuery}`}
                src={MAP_EMBED}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="block aspect-[4/3] w-full border-0"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <h2 className="lk-display-4 text-ink">Send a message</h2>
            <ContactForm />
          </div>
        </div>
      </Section>
    </PageShell>
  );
}
