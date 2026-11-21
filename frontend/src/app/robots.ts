import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://noorulhuda.academy";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/ur", "/ar", "/en"],
        disallow: [
          "/api/",
          "/*/portal/",
          "/*/classroom/",
          "/*/admin/",
          "/*/teacher/",
          "/*/student/",
          "/*/dashboard/",
          "/*/verify-payment/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
