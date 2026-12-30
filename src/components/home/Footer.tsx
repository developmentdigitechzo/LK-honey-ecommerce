import { Facebook, Instagram, Mail, MapPin, MessageCircle, Phone, Youtube } from "lucide-react";
import { Logo } from "@/components/brand";
import { FooterGroup } from "@/components/common/FooterGroup";
import { NewsletterForm } from "@/components/common/NewsletterForm";
import { BRAND, fullAddress, whatsappLink } from "@/config/brand";
import { LkThemeProvider } from "@/theme/LkThemeProvider";

const SHOP = [
  { label: "Shop all", href: "/shop" },
  { label: "Honey", href: "/category/honey" },
  { label: "Honey Mixed Nuts", href: "/category/honey-mixed-nuts" },
  { label: "Track order", href: "/track-order" },
  { label: "Wishlist", href: "/wishlist" },
];

const COMPANY = [
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Journal", href: "/blog" },
];

const POLICIES = [
  { label: "Shipping", href: "/shipping-policy" },
  { label: "Returns & Refunds", href: "/refund-policy" },
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-and-conditions" },
];

const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.contact.mapsQuery)}`;

const CONTACT_LINK = "press flex min-h-12 items-center justify-center gap-2 rounded-element border border-ink-soft px-3 text-sm font-semibold text-cream no-underline transition-colors hover:border-cream/70 hover:bg-cream/5";

/** Site footer (server component). Socials and licence numbers appear only once set in src/config/brand.ts. */
export function Footer({ showNewsletter = true }: { showNewsletter?: boolean } = {}) {
  const { contact, social, legal } = BRAND;
  const addressParts = fullAddress().split(`${contact.city}, `);
  const socials = [
    { href: social.instagram, label: "Instagram", Icon: Instagram },
    { href: social.facebook, label: "Facebook", Icon: Facebook },
    { href: social.youtube, label: "YouTube", Icon: Youtube },
  ].filter((s) => Boolean(s.href));
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto w-full border-t-2 border-honey/80 bg-ink text-cream">
      <LkThemeProvider mode="dark">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col gap-4 lg:col-span-4">
              <span>
                <Logo size="sm" withWordmark showTagline tone="cream" href="/" />
              </span>
              <address className="flex flex-col gap-3 not-italic">
                <ul className="m-0 grid max-w-sm list-none grid-cols-3 gap-2 p-0">
                  <li>
                    <a href={`tel:${contact.phoneE164}`} aria-label={`Call ${contact.phoneDisplay}`} className={CONTACT_LINK}>
                      <Phone aria-hidden="true" className="size-4 shrink-0" /> Call
                    </a>
                  </li>
                  <li>
                    <a href={whatsappLink(`Hi ${BRAND.shortName}, I have a question.`)} target="_blank" rel="noopener noreferrer" className={CONTACT_LINK}>
                      <MessageCircle aria-hidden="true" className="size-4 shrink-0" /> WhatsApp
                    </a>
                  </li>
                  <li>
                    <a href={`mailto:${contact.email}`} aria-label={`Email ${contact.email}`} className={CONTACT_LINK}>
                      <Mail aria-hidden="true" className="size-4 shrink-0" /> Email
                    </a>
                  </li>
                </ul>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-start gap-2 text-sm text-cream/80 no-underline hover:text-cream">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {addressParts.length > 1 ? <>{addressParts[0]}<br />{contact.city}, {addressParts.slice(1).join(`${contact.city}, `)}</> : fullAddress()}
                </a>
              </address>
              {socials.length > 0 && (
                <div className="flex gap-2">
                  {socials.map(({ href, label, Icon }) => (
                    <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex size-12 items-center justify-center rounded-element border border-ink-soft text-cream">
                      <Icon className="size-5" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="md:grid md:grid-cols-3 md:gap-8 lg:col-span-8">
              <FooterGroup title="Shop" links={SHOP} />
              <FooterGroup title="Company" links={COMPANY} />
              <FooterGroup title="Policies" links={POLICIES} />
            </div>
          </div>

          {showNewsletter && (
            <section aria-labelledby="footer-newsletter-title" className="mt-8 grid gap-4 rounded-3xl border border-champagne/25 bg-ink-soft/55 p-4 shadow-low sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] md:items-center md:gap-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-honey text-ink">
                  <Mail aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 id="footer-newsletter-title" className="m-0 text-lg font-semibold text-cream">Fresh from LK Honey</h2>
                  <p className="m-0 mt-1 text-sm leading-relaxed text-cream/75">New harvests and offers, sent by email.</p>
                </div>
              </div>
              <div className="w-full">
                <NewsletterForm source="footer" />
              </div>
            </section>
          )}

          <div className="mt-6 flex flex-col gap-1 border-t border-ink-soft pt-4 text-xs text-cream/70 md:flex-row md:justify-between">
            <p className="m-0">
              © {year} {BRAND.name}
              {legal.fssaiLicence && <span className="ml-2">FSSAI Lic. No. {legal.fssaiLicence}</span>}
              {legal.gstin && <span className="ml-2">GSTIN {legal.gstin}</span>}
            </p>
            <p className="m-0">Website by Digitechzo</p>
          </div>
        </div>
      </LkThemeProvider>
    </footer>
  );
}
