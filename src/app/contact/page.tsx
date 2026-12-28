import type { Metadata } from "next";
import { ChevronRight, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PAGE_X, PageIntro, PageShell } from "@/components/common/PageShell";
import { BRAND, fullAddress, whatsappLink } from "@/config/brand";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${BRAND.name}, ${BRAND.contact.locality}, ${BRAND.contact.city}: phone, WhatsApp and email.`,
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact | ${BRAND.name}`, url: "/contact", siteName: BRAND.name, locale: "en_IN", type: "website" },
};

const MAP_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(BRAND.contact.mapsQuery)}&output=embed`;
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.contact.mapsQuery)}`;

export default function ContactPage() {
  const { contact } = BRAND;
  const ways = [
    { icon: Phone, title: "Call", detail: contact.phoneDisplay, href: `tel:${contact.phoneE164}` },
    { icon: MessageCircle, title: "WhatsApp", detail: "The quickest way to reach us", href: whatsappLink(`Hi ${BRAND.shortName}, I have a question.`), external: true },
    { icon: Mail, title: "Email", detail: contact.email, href: `mailto:${contact.email}` },
    { icon: MapPin, title: "Open in Google Maps", detail: fullAddress(), href: MAP_LINK, external: true },
  ];
  return (
    <PageShell>
      <PageIntro title="Contact us" subtitle="Orders, questions, gifts or feedback." />

      <div className={`${PAGE_X} grid items-start gap-10 pb-16 lg:grid-cols-12 lg:gap-x-16`}>
        <ul className="m-0 list-none border-b border-border p-0 lg:col-span-5">
          {ways.map((w) => (
            <li key={w.title} className="border-t border-border">
              <a
                href={w.href}
                {...(w.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="press flex min-h-[4.5rem] items-center gap-4 py-2 no-underline hover:bg-muted"
              >
                <w.icon aria-hidden="true" className="size-6 shrink-0 text-ink" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-lg font-semibold text-ink">{w.title}</span>
                  <span className="break-words text-sm text-secondary">{w.detail}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-secondary" />
              </a>
            </li>
          ))}
        </ul>

        <section aria-labelledby="message" className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1">
          <h2 id="message" className="lk-display-3 mb-4 text-ink">
            Send a message
          </h2>
          <ContactForm />
        </section>

        <div className="overflow-hidden rounded-container border border-border bg-muted lg:col-span-5">
          <iframe
            title={`Map of ${contact.mapsQuery}`}
            src={MAP_EMBED}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="block aspect-[4/3] w-full border-0"
          />
        </div>
      </div>
    </PageShell>
  );
}
