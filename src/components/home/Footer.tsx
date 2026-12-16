import Link from "next/link";
import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { HoneyDrip, Logo, WhatsAppButton } from "@/components/brand";
import { NewsletterForm } from "@/components/common/NewsletterForm";
import { BRAND, fullAddress } from "@/config/brand";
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

function FooterLinks({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-3">
      <p className="m-0 text-xs font-semibold uppercase tracking-widest text-champagne">{title}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-cream/80 transition-colors duration-fast hover:text-honey">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Site footer (server component). Socials and licence numbers appear only once set in src/config/brand.ts. */
export function Footer({ showNewsletter = true }: { showNewsletter?: boolean } = {}) {
  const { contact, social, legal } = BRAND;
  const socials = [
    { href: social.instagram, label: "Instagram", Icon: Instagram },
    { href: social.facebook, label: "Facebook", Icon: Facebook },
    { href: social.youtube, label: "YouTube", Icon: Youtube },
  ].filter((s) => Boolean(s.href));
  const year = new Date().getFullYear();

  return (
    <footer className="relative mt-auto w-full bg-ink text-cream">
      <HoneyDrip drops={3} className="absolute inset-x-0 top-0 h-10 md:h-14" />
      <LkThemeProvider mode="dark">
        <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-20 sm:px-6 md:pt-24 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Brand */}
            <div className="flex flex-col gap-5 lg:col-span-4">
              <Logo size="md" withWordmark showTagline tone="cream" href="/" />
              <p className="m-0 max-w-xs font-serif text-xl leading-snug text-cream">Honey, the way it should taste.</p>
              <div className="flex flex-wrap items-center gap-3">
                <WhatsAppButton variant="honey" label="Chat on WhatsApp" message={`Hi ${BRAND.shortName}, I have a question.`} />
                {socials.map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="inline-flex size-11 items-center justify-center rounded-full border border-ink-soft text-cream transition-colors duration-fast hover:border-honey hover:text-honey"
                  >
                    <Icon className="size-5" />
                  </a>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5">
              <FooterLinks title="Shop" links={SHOP} />
              <FooterLinks title="Company" links={COMPANY} />
              <FooterLinks title="Policies" links={POLICIES} />
            </div>

            {/* Contact */}
            <address className="flex flex-col gap-3 not-italic lg:col-span-3">
              <p className="m-0 text-xs font-semibold uppercase tracking-widest text-champagne">Contact</p>
              <a href={`tel:${contact.phoneE164}`} className="inline-flex items-center gap-2 text-sm text-cream/80 hover:text-honey">
                <Phone aria-hidden="true" className="size-4 shrink-0 text-honey" />
                {contact.phoneDisplay}
              </a>
              <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-2 break-all text-sm text-cream/80 hover:text-honey">
                <Mail aria-hidden="true" className="size-4 shrink-0 text-honey" />
                {contact.email}
              </a>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-sm text-cream/80 hover:text-honey">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-honey" />
                <span>
                  {fullAddress()}
                  <span className="mt-0.5 block text-xs text-champagne underline underline-offset-4">Open in Google Maps</span>
                </span>
              </a>
            </address>
          </div>

          {/* Newsletter */}
          {showNewsletter && (
          <div className="mt-12 flex flex-col gap-4 rounded-container border border-ink-soft p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <div>
              <p className="m-0 font-serif text-lg text-cream">New harvests and offers, by email</p>
              <p className="m-0 mt-1 text-sm text-cream/70">No spam. Unsubscribe anytime.</p>
            </div>
            <div className="w-full md:max-w-md">
              <NewsletterForm source="footer" />
            </div>
          </div>
          )}

          {/* Legal */}
          <div className="mt-10 flex flex-col gap-3 border-t border-ink-soft pt-6 text-xs text-cream/60 md:flex-row md:items-center md:justify-between">
            <p className="m-0">
              © {year} {BRAND.name}. All rights reserved.
              {legal.fssaiLicence && <span className="ml-2">FSSAI Lic. No. {legal.fssaiLicence}</span>}
              {legal.gstin && <span className="ml-2">GSTIN {legal.gstin}</span>}
            </p>
            <p className="m-0">
              Website by <span className="text-cream/80">Digitechzo</span>
            </p>
          </div>
        </div>
      </LkThemeProvider>
    </footer>
  );
}
