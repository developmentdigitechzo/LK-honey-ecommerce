import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";
import { WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${BRAND.name}, ${BRAND.contact.locality}, ${BRAND.contact.city}: phone, WhatsApp and email.`,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact | ${BRAND.name}`, url: "/contact", siteName: BRAND.name, locale: "en_IN", type: "website" },
};

const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.contact.mapsQuery)}`;
const MAP_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(BRAND.contact.mapsQuery)}&output=embed`;

function ContactCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-champagne-500/55 bg-honey-tint text-honey-deep [&>svg]:size-5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-secondary">{title}</span>
        {children}
      </span>
    </li>
  );
}

export default function ContactPage() {
  const { contact } = BRAND;

  return (
    <PageShell headerOverlay headerOverlayTone="light">
      <section className="relative isolate min-h-[250px] overflow-hidden bg-cream sm:min-h-[280px]">
        <Image src="/images/hero/bg-mobile.webp" alt="" fill sizes="100vw" className="z-0 object-cover object-[62%_center] md:hidden" />
        <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="z-0 hidden object-cover object-center md:block" />
        <div aria-hidden="true" className="absolute inset-0 z-10 bg-gradient-to-r from-cream/95 via-cream/82 to-cream/30" />
        <div className="relative z-20 mx-auto flex min-h-[250px] w-full max-w-7xl items-start px-4 pb-8 pt-20 sm:min-h-[280px] sm:items-center sm:px-6 sm:py-8 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="m-0 max-w-3xl font-serif text-4xl font-bold leading-tight tracking-tight text-leaf-950 sm:text-5xl lg:whitespace-nowrap">
              We&apos;d love to hear{" "}
              <em className="italic text-honey-deep underline decoration-honey decoration-2 underline-offset-8">from you.</em>
            </h1>
            <p className="mb-0 mt-4 max-w-3xl text-base leading-relaxed text-ink sm:text-lg">
              Orders, questions, gifts or feedback. WhatsApp is the quickest way to reach us.
            </p>
          </div>
        </div>
      </section>
      <section aria-label="Contact LK Honey" className="bg-gradient-to-br from-honey-tint/45 via-cream to-leaf-100/45 pb-8 pt-8 sm:pb-12 sm:pt-12 lg:pb-16 lg:pt-20">
        <div className="mx-auto grid w-full max-w-7xl items-start gap-6 px-4 sm:px-6 lg:grid-cols-[1.35fr_0.95fr] lg:gap-10 lg:px-8">
          <section className="rounded-3xl border border-honey/55 border-t-4 border-t-honey bg-gradient-to-br from-cream via-surface to-honey-tint/35 p-5 shadow-med sm:p-8">
            <h1 className="m-0 font-serif text-3xl font-bold text-leaf-800 sm:text-4xl">Send us a message</h1>
            <p className="mb-0 mt-2 text-base text-secondary">Fill in the details below and we&apos;ll get back to you.</p>
            <ContactForm className="!mt-6 !gap-5 !rounded-none !border-0 !bg-transparent !p-0 !shadow-none" />
          </section>

          <aside className="flex flex-col gap-6">
            <section aria-labelledby="contact-information-heading" className="rounded-3xl border border-honey/55 border-t-4 border-t-honey bg-gradient-to-br from-cream via-surface to-honey-tint/35 p-5 shadow-med sm:p-7">
              <h2 id="contact-information-heading" className="m-0 font-serif text-2xl font-bold text-leaf-800 sm:text-3xl">Contact information</h2>
              <ul className="m-0 mt-6 flex list-none flex-col gap-5 p-0">
                <ContactCard icon={<Mail />} title="Email">
                  <a href={`mailto:${contact.email}`} className="break-all text-sm font-semibold text-ink transition-colors hover:text-honey-deep sm:text-base">{contact.email}</a>
                </ContactCard>
                <ContactCard icon={<Phone />} title="Phone & WhatsApp">
                  <a href={`tel:${contact.phoneE164}`} className="text-sm font-semibold text-ink transition-colors hover:text-honey-deep sm:text-base">{contact.phoneDisplay}</a>
                  <WhatsAppButton size="sm" label="Message us on WhatsApp" message={`Hi ${BRAND.shortName}, I have a question.`} className="mt-1 self-start !bg-leaf-800 !text-white hover:!bg-leaf-700" />
                </ContactCard>
                <ContactCard icon={<MapPin />} title="Location">
                  <span className="text-sm font-semibold text-ink sm:text-base">{contact.mapsQuery}</span>
                  <a href={MAP_LINK} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-honey-deep underline underline-offset-4">Open interactive map</a>
                </ContactCard>
              </ul>
            </section>

            <div className="overflow-hidden rounded-3xl border border-honey/55 bg-cream shadow-med">
              <iframe
                title={`Interactive map of ${contact.mapsQuery}`}
                src={MAP_EMBED}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="block aspect-video w-full border-0"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-champagne-500/35 bg-gradient-to-r from-cream to-honey-tint/35 px-5 py-4">
                <span className="text-sm font-semibold text-leaf-800">Find us in {contact.locality}</span>
                <a href={MAP_LINK} target="_blank" rel="noopener noreferrer" className="rounded-full bg-honey px-4 py-2 text-sm font-semibold text-leaf-950 transition-colors hover:bg-honey-deep">
                  Open directions
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </PageShell>
  );
}
