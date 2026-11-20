import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Locale } from "../../../../lib/types";
import { dictionaries } from "../../../../content/translations";
import { siteConfig } from "../../../../lib/config";
import { CourseDetailView } from "../../../../components/courses/CourseDetailView";

interface CourseDetailPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export function generateStaticParams() {
  const locales: Locale[] = ["ur", "ar", "en"];
  const staticSlugs = ["spoken-arabic", "arabic-grammar-nahw", "arabic-morphology-sarf"];

  const params: { locale: string; slug: string }[] = [];
  for (const locale of locales) {
    for (const slug of staticSlugs) {
      params.push({ locale, slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: CourseDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") return {};
  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];

  const staticCourse = dict.coursesSection.courses.find((c) => c.slug === slug);
  const title = staticCourse ? staticCourse.title : dict.coursesPage.title;
  const description = staticCourse ? staticCourse.description : dict.coursesPage.subtitle;

  return {
    title: `${title} | ${dict.site.academyName}`,
    description,
    openGraph: {
      title: `${title} | ${dict.site.academyName}`,
      description,
      locale: locale === "ur" ? "ur_PK" : locale === "ar" ? "ar_SA" : "en_US",
    },
  };
}

export default async function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { locale, slug } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];

  return <CourseDetailView slug={slug} locale={currentLocale} dict={dict} />;
}
