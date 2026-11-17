import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../../lib/types";
import { dictionaries } from "../../../../content/translations";
import { siteConfig } from "../../../../lib/config";
import { Breadcrumbs } from "../../../../components/ui/Breadcrumbs";
import { Badge } from "../../../../components/ui/Badge";
import { Button } from "../../../../components/ui/Button";
import { SyllabusAccordion } from "../../../../components/ui/SyllabusAccordion";
import {
  Clock,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  MessageCircle,
  Send,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";

interface CourseDetailPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export function generateStaticParams() {
  const locales: Locale[] = ["ur", "ar", "en"];
  const slugs = ["spoken-arabic", "arabic-grammar-nahw", "arabic-morphology-sarf"];

  const params: { locale: string; slug: string }[] = [];
  for (const locale of locales) {
    for (const slug of slugs) {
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
  const dict = dictionaries[locale as Locale];
  const course = dict.coursesSection.courses.find((c) => c.slug === slug);
  if (!course) return {};

  return {
    title: course.title,
    description: course.description,
  };
}

export default async function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { locale, slug } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.courseDetailPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const course = dict.coursesSection.courses.find((c) => c.slug === slug);
  if (!course) notFound();

  // Schema.org Course JSON-LD (Zero invented prices, offers, instructors, or schedules)
  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.description,
    provider: {
      "@type": "EducationalOrganization",
      name: dict.site.academyName,
      sameAs: "https://noorulhuda.academy",
    },
    educationalCredentialAwarded: "Certificate of Completion",
    inLanguage: currentLocale === "ur" ? "ur" : currentLocale === "ar" ? "ar" : "en",
  };

  const whatsappHref = siteConfig.whatsappNumber
    ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%20Inquiry%20about%20${encodeURIComponent(
        course.title
      )}`
    : `/${currentLocale}/contact?course=${course.id}&type=ADMISSIONS_INTEREST`;

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      {/* Schema.org Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[
            { label: dict.nav.courses, href: `/${currentLocale}/courses` },
            { label: course.title },
          ]}
        />

        {/* Course Header Banner */}
        <div className="mt-4 rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-10 mb-10 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Badge variant="olive" size="md">
              {course.category}
            </Badge>
            <Badge variant="brand" size="md">
              {course.level}
            </Badge>
            <Badge variant="leaf" size="md">
              {course.badge}
            </Badge>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-[#0A5F42] tracking-tight mb-4">
            {course.title}
          </h1>

          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed max-w-3xl mb-6">
            {course.description}
          </p>

          {/* Draft Notice Banner */}
          <div className="p-3.5 rounded-xl bg-[#EAF2E7] border border-[#68912B]/30 flex items-start sm:items-center gap-3 text-xs sm:text-sm text-[#0A5F42] max-w-3xl">
            <AlertCircle className="w-5 h-5 text-[#68912B] shrink-0 mt-0.5 sm:mt-0" />
            <p className="font-medium leading-relaxed">{t.draftNotice}</p>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Column (2 Cols) */}
          <div className="lg:col-span-2 space-y-10">
            {/* Highlights */}
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-[#0A5F42] mb-4">
                {dict.coursesSection.badge} / اہم خصوصیات
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {course.highlights.map((hl, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#1C2921]">
                    <CheckCircle2 className="w-4 h-4 text-[#008102] shrink-0 mt-0.5" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Curriculum Modules */}
            {course.syllabusModules && course.syllabusModules.length > 0 && (
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#0A5F42] mb-1.5">
                    {t.curriculumTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4A5E52]">
                    {t.curriculumNotice}
                  </p>
                </div>
                <SyllabusAccordion
                  modules={course.syllabusModules}
                  badgeLabel="ماڈیول"
                />
              </div>
            )}

            {/* Learning Outcomes */}
            {course.learningOutcomes && course.learningOutcomes.length > 0 && (
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
                <h2 className="text-xl font-bold text-[#0A5F42] mb-4">
                  {t.outcomesTitle}
                </h2>
                <ul className="space-y-3">
                  {course.learningOutcomes.map((outcome, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-[#1C2921]">
                      <div className="w-5 h-5 rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {idx + 1}
                      </div>
                      <span className="leading-relaxed">{outcome}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Prerequisites */}
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-[#0A5F42] mb-2">
                {t.prerequisitesTitle}
              </h2>
              <p className="text-sm text-[#4A5E52] leading-relaxed">
                {t.prerequisitesPending}
              </p>
            </div>
          </div>

          {/* Sidebar CTA Column */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs sticky top-28 space-y-6">
              <h3 className="text-lg font-bold text-[#0A5F42]">
                {t.admissionsNotice}
              </h3>

              <div className="space-y-3">
                <Button
                  variant="primary"
                  size="lg"
                  href={`/${currentLocale}/contact?course=${course.id}&type=PRE_REGISTRATION`}
                  icon={<Send className="w-4 h-4" />}
                  className="w-full justify-center"
                >
                  {t.inquireBtn}
                </Button>

                <Button
                  variant="whatsapp"
                  size="lg"
                  href={whatsappHref}
                  external={Boolean(siteConfig.whatsappNumber)}
                  icon={<MessageCircle className="w-4 h-4" />}
                  className="w-full justify-center"
                >
                  {t.whatsappBtn}
                </Button>
              </div>

              <div className="pt-4 border-t border-[#DCE6D8] text-xs text-[#4A5E52] space-y-2">
                <p>
                  <strong>نوٹ:</strong> پیشگی اندراج سے آپ کی نشست محفوظ کرنے میں ترجیح دی جائے گی۔ حتمی فیس کی تفصیلات کے بعد ہی داخلہ مکمل ہوگا۔
                </p>
              </div>

              <div className="pt-2">
                <Link
                  href={`/${currentLocale}/courses`}
                  className="text-xs font-semibold text-[#0A5F42] hover:underline flex items-center gap-1"
                >
                  <ArrowIcon className="w-3.5 h-3.5" />
                  <span>{t.backToCourses}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
