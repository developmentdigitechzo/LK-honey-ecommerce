import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";
import { LK_HEX } from "@/theme/tokens";

/** "Add to Home Screen" support: the store opens full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.shortName,
    description: `${BRAND.tagline} from ${BRAND.contact.city}, ${BRAND.contact.state}.`,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: LK_HEX.cream,
    theme_color: LK_HEX.ink,
    categories: ["food", "shopping"],
    icons: [
      { src: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/favicon-512x512.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
