import type { MetadataRoute } from "next";
import { origin, sections, url } from "@/i18n/site";

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", ...sections.filter((section) => section !== "projects")];
  return paths.flatMap((path) => (["en", "vi"] as const).map((locale) => ({
    url: origin + url(locale, path),
    alternates: { languages: { en: origin + url("en", path), vi: origin + url("vi", path) } },
  })));
}
