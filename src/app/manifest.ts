import type { MetadataRoute } from "next";

/** "Add to Home Screen" support: the store opens full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zuhi Hijabs – Premium Hijab Boutique",
    short_name: "Zuhi Hijabs",
    description: "Premium hijabs from Coimbatore. Unique Trend.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffafc",
    theme_color: "#663a8b",
    icons: [
      { src: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
