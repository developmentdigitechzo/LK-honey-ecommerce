import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

// ── Astryx stylesheets (order matters; each also declares its @layer order):
//    reset → components → (lk-honey theme CSS, imported via LkThemeProvider → src/astryx-themes.ts)
//    then the app's globals (Tailwind with preflight off + LK motion layer).
//    Fonts: next/font below (Astryx themes never load fonts; the theme names these variables).
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@/themes/lk-honey/lk-honey.css"; // built lk-honey theme (also imported by src/astryx-themes.ts)
import "./globals.css";

import { BRAND, fullAddress } from "@/config/brand";
import { LK_THEME_NAME, THEME_COLOR } from "@/theme/tokens";
import { LkThemeProvider } from "@/theme/LkThemeProvider";
import { CartProvider } from "@/context/CartContext";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { SearchModal } from "@/components/shop/SearchModal";
import { QuickViewModal } from "@/components/shop/QuickViewModal";
import { ToastContainer } from "@/components/common/Toast";
import { MobileBottomBar } from "@/components/common/MobileBottomBar";
import { HoneyGuide } from "@/components/common/HoneyGuide";
import { PopupHost } from "@/components/common/PopupHost";
import { MetaPixel } from "@/components/common/MetaPixel";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: THEME_COLOR.light,
};

// Self-hosted fonts (no Google Fonts round-trip). The lk-honey theme reads
// --font-playfair (headings, display) and --font-inter (body). The variable name is kept so the
// theme and Tailwind need no change; it now carries Cormorant Garamond, the editorial display serif.
const playfair = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-600-italic.woff2", weight: "600", style: "italic" },
    { path: "./fonts/cormorant-garamond-latin-700-italic.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const inter = localFont({
  src: [{ path: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const siteUrl = BRAND.siteUrl.replace(/\/$/, "");
const description = `${BRAND.name}: Eucalyptus, Wild Forest and Kashmir Saffron honey and Honey Mixed Nuts from ${BRAND.contact.locality}, ${BRAND.contact.city}. Order online or on WhatsApp.`;
const ogImage = { url: BRAND.logo.full, width: 1600, height: 1498, alt: `${BRAND.name} logo` };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BRAND.name} | ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description,
  applicationName: BRAND.name,
  keywords: [
    "honey",
    "honey online India",
    "honey mixed nuts",
    "dry fruits in honey",
    "Tirunelveli honey",
    BRAND.name,
  ],
  authors: [{ name: BRAND.name }],
  creator: BRAND.name,
  publisher: BRAND.name,
  formatDetection: { telephone: true, email: true, address: false },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: BRAND.name,
    title: `${BRAND.name} | ${BRAND.tagline}`,
    description,
    images: [ogImage],
  },
  twitter: {
    card: "summary",
    title: `${BRAND.name} | ${BRAND.tagline}`,
    description,
    images: [BRAND.logo.full],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.png",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: BRAND.shortName, statusBarStyle: "default" },
};

/** Organization structured data, built only from confirmed fields in src/config/brand.ts. */
function organizationJsonLd() {
  const { contact, social, name, logo } = BRAND;
  const sameAs = [social.instagram, social.facebook, social.youtube].filter(Boolean);
  const address: Record<string, string> = {
    "@type": "PostalAddress",
    addressLocality: contact.city,
    addressRegion: contact.state,
    addressCountry: contact.country,
  };
  if (contact.streetAddress) address.streetAddress = fullAddress();
  if (contact.postalCode) address.postalCode = contact.postalCode;

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: siteUrl,
    logo: `${siteUrl}${logo.full}`,
    email: contact.email,
    telephone: contact.phoneE164,
    address,
    ...(sameAs.length ? { sameAs } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: contact.phoneE164,
      email: contact.email,
      contactType: "customer service",
      areaServed: "IN",
      availableLanguage: ["English", "Tamil"],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en-IN"
      // Server-rendered so the built theme CSS (scoped to [data-astryx-theme]) applies at first paint.
      data-astryx-theme={LK_THEME_NAME}
      data-theme="light"
      className={`${playfair.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          // JSON.stringify output only; no user input.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()).replace(/</g, "\\u003c") }}
        />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <LkThemeProvider>
          <MetaPixel />
          <CartProvider>
            {children}
            {/* Global overlays */}
            <MobileBottomBar />
            <HoneyGuide />
            <CartDrawer />
            <SearchModal />
            <QuickViewModal />
            <ToastContainer />
            <PopupHost />
          </CartProvider>
        </LkThemeProvider>
      </body>
    </html>
  );
}
