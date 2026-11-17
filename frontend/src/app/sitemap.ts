import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://noorulhuda.academy";
  const locales = ["ur", "ar", "en"];
  const lastModified = new Date();

  return locales.map((locale) => ({
    url: `${baseUrl}/${locale}`,
    lastModified,
    changeFrequency: "weekly",
    priority: locale === "ur" ? 1.0 : 0.9,
    alternates: {
      languages: {
        ur: `${baseUrl}/ur`,
        ar: `${baseUrl}/ar`,
        en: `${baseUrl}/en`,
        "x-default": `${baseUrl}/ur`,
      },
    },
  }));
}
