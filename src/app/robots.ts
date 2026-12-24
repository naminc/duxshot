import type { MetadataRoute } from "next";
import { origin } from "@/i18n/site";

export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/projects/", "/vi/projects/"] }, sitemap: origin + "/sitemap.xml" };
}
