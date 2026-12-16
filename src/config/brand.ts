/**
 * LK Honey Products: single source of truth for brand identity and contact details.
 *
 * Everything marked CONFIRMED came from the client (WhatsApp group, 11–15 Dec 2026).
 * Everything marked PENDING is still missing: keep it null/empty and never invent it.
 * Store-wide operational settings (delivery fees, SMTP, etc.) live in Admin → Settings,
 * which falls back to the defaults in src/lib/store-settings.ts.
 */
export const BRAND = {
  name: "LK Honey Products", // CONFIRMED
  shortName: "LK Honey",
  logoWording: "LK - Honey & Honey Mixed Nuts", // CONFIRMED
  tagline: "Honey & Honey Mixed Nuts", // from the logo
  /** Public site URL. PENDING: the client has not chosen a domain yet. */
  siteUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",

  contact: {
    person: "Kishore", // CONFIRMED
    phoneDisplay: "+91 90806 29743", // CONFIRMED (calls and WhatsApp)
    phoneE164: "+919080629743",
    whatsapp: "919080629743", // digits only, for wa.me links
    email: "kishoremadhuram@gmail.com", // CONFIRMED (client wrote Kishoremadhuram@gmail.com)
    locality: "KTC Nagar",
    city: "Tirunelveli", // CONFIRMED
    state: "Tamil Nadu",
    country: "IN",
    /** Full street address and PIN: PENDING. Only the locality was shared. */
    streetAddress: null as string | null,
    postalCode: null as string | null,
    mapsQuery: "KTC Nagar, Tirunelveli, Tamil Nadu",
  },

  /** PENDING: social handles not shared yet. Leave empty to hide the icons. */
  social: {
    instagram: "",
    facebook: "",
    youtube: "",
  },

  /** PENDING: show these on invoices and footer once the client sends them. */
  legal: {
    fssaiLicence: "",
    gstin: "",
  },

  logo: {
    /** Original logo exactly as supplied (do not alter the artwork). */
    full: "/brand/lk-logo-full.webp",
    /** Same artwork, cropped to the circular badge with a transparent background. */
    badge: "/brand/lk-logo-badge.webp",
    badgePng: "/brand/lk-logo-badge.png",
  },
} as const;

export const whatsappLink = (text?: string) =>
  `https://wa.me/${BRAND.contact.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const fullAddress = () =>
  [BRAND.contact.streetAddress, BRAND.contact.locality, BRAND.contact.city, BRAND.contact.state, BRAND.contact.postalCode]
    .filter(Boolean)
    .join(", ");
