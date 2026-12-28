import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { Leaf, Mail, MapPin, Phone } from "lucide-react";
import { WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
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
    <li className="flex items-start gap-3 rounded-2xl border border-champagne-500/30 bg-honey-tint/45 p-3 sm:gap-4 sm:p-4">
      <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-cream text-leaf-700 shadow-low [&>svg]:size-5">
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
      <section className="relative isolate min-h-[300px] overflow-hidden bg-cream sm:min-h-[320px]">
        <Image src="/images/hero/bg-mobile.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-[62%_center] md:hidden" />
        <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="-z-20 hidden object-cover object-center md:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-cream/85 via-cream/70 to-cream/15" />
        <div className="mx-auto flex min-h-[300px] w-full max-w-7xl items-center px-4 py-10 sm:min-h-[320px] sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-champagne-500/70 bg-cream/90 px-4 py-2 text-sm font-semibold text-ink shadow-low">
              <Leaf aria-hidden="true" className="size-4 text-honey-deep" />
              Contact
            </span>
            <h1 className="m-0 mt-4 lk-display-2 text-ink">
              We&apos;d love to
              <br />
              hear <em className="italic text-honey-deep">from you.</em>
            </h1>
            <p className="mb-0 mt-3 max-w-xl text-base leading-relaxed text-ink sm:text-lg">
              Orders, questions, gifts or feedback. WhatsApp is the quickest way to reach us.
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Contact details and form" className="relative bg-cream px-4 pb-14 sm:px-6 lg:px-8">
        <div className="mx-auto -mt-8 grid w-full max-w-7xl items-start gap-5 md:-mt-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-6">
          <div className="flex flex-col gap-4 rounded-3xl border border-champagne-500/45 bg-honey-tint/25 p-4 shadow-med backdrop-blur-sm sm:gap-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-700 [&>svg]:size-5">
                <Leaf />
              </span>
              <div>
                <h2 className="m-0 lk-display-4 text-leaf-700">Get in Touch</h2>
                <span aria-hidden="true" className="mt-2 block h-0.5 w-12 rounded-full bg-honey" />
                <p className="mb-0 mt-1 text-sm leading-relaxed text-secondary">We&apos;re here to help. Choose your preferred way to reach us.</p>
              </div>
            </div>

            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              <ContactCard icon={<Phone />} title="Phone & WhatsApp">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a href={`tel:${contact.phoneE164}`} className="text-base font-semibold text-ink transition-colors hover:text-honey-deep sm:text-lg">
                    {contact.phoneDisplay}
                  </a>
                  <WhatsAppButton size="sm" message={`Hi ${BRAND.shortName}, I have a question.`} className="min-h-11 !bg-leaf-700 !text-white hover:!bg-leaf-600" />
                </div>
              </ContactCard>
              <ContactCard icon={<Mail />} title="Email">
                <a href={`mailto:${contact.email}`} className="break-all text-sm font-semibold text-ink transition-colors hover:text-honey-deep sm:text-base">
                  {contact.email}
                </a>
              </ContactCard>
              <ContactCard icon={<MapPin />} title="Location">
                <span className="text-sm font-semibold text-ink sm:text-base">{fullAddress()}</span>
                <a href={MAP_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-honey-deep underline underline-offset-4">
                  Open in Google Maps <MapPin aria-hidden="true" className="size-3.5" />
                </a>
              </ContactCard>
            </ul>

            <div className="overflow-hidden rounded-2xl border border-champagne-500/50 bg-surface p-1.5">
              <iframe
                title={`Map of ${contact.mapsQuery}`}
                src={MAP_EMBED}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="block aspect-[16/7] w-full rounded-xl border-0"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-3xl border border-champagne-500/45 bg-honey-tint/25 p-4 shadow-med backdrop-blur-sm sm:gap-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-700 [&>svg]:size-5">
                <Mail />
              </span>
              <div>
                <h2 className="m-0 lk-display-4 text-leaf-700">Send a Message</h2>
                <span aria-hidden="true" className="mt-2 block h-0.5 w-12 rounded-full bg-honey" />
                <p className="mb-0 mt-1 text-sm leading-relaxed text-secondary">Share a few details and we&apos;ll get back to you.</p>
              </div>
            </div>
            <ContactForm className="!rounded-2xl !border-0 !bg-transparent !p-0 !shadow-none" />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
