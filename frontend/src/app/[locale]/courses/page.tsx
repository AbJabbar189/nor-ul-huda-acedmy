import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { CourseFilter } from "../../../components/courses/CourseFilter";
import { AlertCircle } from "lucide-react";

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") return {};
  const dict = dictionaries[locale as Locale];
  return {
    title: dict.coursesPage.title,
    description: dict.coursesPage.subtitle,
  };
}

export default async function CoursesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.coursesPage;

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[{ label: t.title }]}
        />

        {/* Hero Section */}
        <div className="mt-6 mb-12 text-center max-w-3xl mx-auto space-y-4">
          <div className="flex justify-center pb-2">
            <Badge variant="olive" size="md">
              {t.badge}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0A5F42] leading-tight py-2">
            {t.title}
          </h1>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed pt-2">
            {t.subtitle}
          </p>
        </div>

        {/* Draft Notice Banner */}
        <div className="mb-10 p-4 rounded-xl bg-[#EAF2E7] border border-[#68912B]/30 flex items-start sm:items-center gap-3 text-xs sm:text-sm text-[#0A5F42] max-w-4xl mx-auto">
          <AlertCircle className="w-5 h-5 text-[#68912B] shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-relaxed font-medium">{t.draftBanner}</p>
        </div>

        {/* Filterable Course Grid */}
        <CourseFilter dict={dict} locale={currentLocale} />
      </div>
    </div>
  );
}
