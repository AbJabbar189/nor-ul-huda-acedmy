import React from "react";
import { Dictionary, Locale } from "../../lib/types";

interface JsonLdProps {
  dict: Dictionary;
  locale: Locale;
}

export const JsonLd: React.FC<JsonLdProps> = ({ dict, locale }) => {
  const baseUrl = "https://noorulhuda.academy";

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: dict.site.academyName,
    alternateName: ["Noorul Huda Academy", "نور الہدیٰ اکیڈمی", "أكاديمية نور الهدى"],
    url: `${baseUrl}/${locale}`,
    logo: `${baseUrl}/brand/logo.jpg`,
    description: dict.site.description,
    address: {
      "@type": "PostalAddress",
      addressCountry: "PK",
    },
    inLanguage: [locale],
  };

  const courseSchemas = dict.coursesSection.courses.map((course) => ({
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.description,
    provider: {
      "@type": "EducationalOrganization",
      name: dict.site.academyName,
      url: `${baseUrl}/${locale}`,
    },
    educationalLevel: course.level,
    inLanguage: locale,
    timeRequired: course.duration,
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      {courseSchemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
};
