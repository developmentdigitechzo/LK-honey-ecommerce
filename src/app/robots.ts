import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/checkout", "/account", "/cart"],
    },
    sitemap: "https://zuhihijabs.in/sitemap.xml",
  };
}
