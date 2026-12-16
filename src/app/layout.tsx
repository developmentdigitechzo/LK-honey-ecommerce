import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { SearchModal } from "@/components/shop/SearchModal";
import { QuickViewModal } from "@/components/shop/QuickViewModal";
import { ToastContainer } from "@/components/common/Toast";
import AnimatedCursor from "@/components/common/AnimatedCursor";
import { MobileBottomBar } from "@/components/common/MobileBottomBar";
import { ZuhiAssist } from "@/components/zuhi/ZuhiAssist";
import { PopupHost } from "@/components/zuhi/PopupHost";
import { SyncAgent } from "@/components/ai/SyncAgent";
import { MetaPixel } from "@/components/common/MetaPixel";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#663a8b",
};

// Self-hosted fonts (no Google Fonts round-trip at build or runtime)
const playfair = localFont({
  src: [
    { path: "./fonts/playfair-display-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/playfair-display-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-playfair",
  display: "swap",
});

const inter = localFont({
  src: [{ path: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
});

// Script accent font (kept on the --font-caveat variable so existing classes keep working)
const caveat = localFont({
  src: [
    { path: "./fonts/dancing-script-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dancing-script-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://zuhihijabs.in"),
  title: {
    default: "Zuhi Hijabs – Premium Hijab Boutique | Unique Trend",
    template: "%s | Zuhi Hijabs",
  },
  description:
    "Zuhi Hijabs – a Coimbatore boutique dedicated exclusively to premium hijabs since 2022. Shop Malaysian chiffon, shimmer organza, satin, Turkish cotton, stonework and luxury collections, head caps, essentials and handbags. 10,000+ Hijabis served across India.",
  keywords: [
    "hijabs online India",
    "Malaysian chiffon hijab",
    "organza hijab",
    "satin hijab",
    "Turkish cotton hijab",
    "stonework hijab",
    "luxury hijab",
    "hijab shop Coimbatore",
    "Zuhi Hijabs",
  ],
  authors: [{ name: "Zuhi Hijabs" }],
  creator: "Zuhi Hijabs",
  openGraph: {
    title: "Zuhi Hijabs – Premium Hijab Boutique",
    description: "Unique Collections. Premium Quality. Timeless Elegance. A dedicated space exclusively for hijabs.",
    url: "https://zuhihijabs.in",
    siteName: "Zuhi Hijabs",
    images: [{ url: "/images/logo_ref.png", width: 2722, height: 1396, alt: "Zuhi Hijabs – Premium Hijab Boutique" }],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Zuhi Hijabs – Premium Hijab Boutique",
    description: "Premium hijabs delivered across India.",
    images: ["/images/logo_ref.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.png?v=3", type: "image/png" },
      { url: "/favicon-32x32.png?v=3", type: "image/png" },
      { url: "/favicon.ico?v=3" },
    ],
    shortcut: "/favicon.png?v=3",
    apple: "/apple-touch-icon.png?v=3",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Zuhi Hijabs",
    url: "https://zuhihijabs.in",
    logo: "https://zuhihijabs.in/images/logo_ref.png",
    description: "A dedicated space exclusively for hijabs – premium hijab boutique in Coimbatore, India, since 2022.",
    slogan: "Unique Collections. Premium Quality. Timeless Elegance.",
    foundingDate: "2022",
    founder: { "@type": "Person", name: "H. Hazirabegam", jobTitle: "Founder & Creative Director" },
    address: {
      "@type": "PostalAddress",
      streetAddress: "5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur",
      addressLocality: "Coimbatore",
      postalCode: "641008",
      addressRegion: "Tamil Nadu",
      addressCountry: "IN",
    },
    sameAs: [
      "https://facebook.com/zuhihijabs",
      "https://www.instagram.com/zuhi_hijabs/",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-70106-81385",
      contactType: "customer service",
      areaServed: "IN",
      availableLanguage: ["English", "Tamil"],
    },
  };

  return (
    <html lang="en" suppressHydrationWarning className={`${playfair.variable} ${inter.variable} ${caveat.variable}`}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/favicon.png?v=3" type="image/png" sizes="192x192" />
        <link rel="icon" href="/favicon-32x32.png?v=3" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3" sizes="180x180" />
        <link rel="shortcut icon" href="/favicon.png?v=3" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen flex flex-col font-sans antialiased text-stone-800 bg-[#fefafc]">
        <MetaPixel />
        <CartProvider>
          <AnimatedCursor />
          {children}
          {/* Global Interactive Overlays */}
          <MobileBottomBar />
          <CartDrawer />
          <SearchModal />
          <QuickViewModal />
          <ToastContainer />
          <ZuhiAssist />
          <PopupHost />
          <SyncAgent />
        </CartProvider>
      </body>
    </html>
  );
}
