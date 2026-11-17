import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://noorulhuda.academy";
  const locales = ["ur", "ar", "en"];
  const staticPaths = [
    "",
    "/about",
    "/teachers",
    "/courses",
    "/resources",
    "/blog",
    "/faq",
    "/contact",
    "/privacy",
    "/terms",
  ];

  const courseSlugs = [
    "spoken-arabic",
    "arabic-grammar-nahw",
    "arabic-morphology-sarf",
  ];

  const blogSlugs = [
    "five-milestones-classical-arabic",
    "why-sarf-is-the-mother-of-arabic",
    "common-pitfalls-in-nahw",
  ];

  const allPaths: string[] = [
    ...staticPaths,
    ...courseSlugs.map((s) => `/courses/${s}`),
    ...blogSlugs.map((s) => `/blog/${s}`),
  ];

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    for (const p of allPaths) {
      const url = `${baseUrl}/${locale}${p}`;
      const isHome = p === "";
      entries.push({
        url,
        lastModified: new Date("2026-11-17"),
        changeFrequency: isHome ? "weekly" : "monthly",
        priority: isHome ? (locale === "ur" ? 1.0 : 0.9) : 0.8,
        alternates: {
          languages: {
            ur: `${baseUrl}/ur${p}`,
            ar: `${baseUrl}/ar${p}`,
            en: `${baseUrl}/en${p}`,
            "x-default": `${baseUrl}/ur${p}`,
          },
        },
      });
    }
  }

  return entries;
}
