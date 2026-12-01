import React from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Shield, Target, Compass, BookOpen, AlertCircle, ArrowRight, ArrowLeft, Quote, CheckCircle2 } from "lucide-react";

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
    title: dict.aboutPage.title,
    description: dict.aboutPage.subtitle,
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.aboutPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="pt-8 pb-14 sm:pt-12 sm:pb-20 bg-[#F7FAF5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[{ label: t.title }]}
        />

        {/* Hero Section */}
        <div className="mt-8 mb-14 text-center max-w-3xl mx-auto space-y-4">
          <div className="flex justify-center pb-2">
            <Badge variant="olive" size="md">
              {t.badge}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0A5F42] leading-tight py-2">
            {t.title}
          </h1>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed pt-2 max-w-2xl mx-auto">
            {t.subtitle}
          </p>
        </div>

        {/* Brand Calligraphy & Emblem Banner */}
        <div className="card-zoom rounded-2xl border border-[#DCE6D8] bg-white p-8 sm:p-12 mb-12 shadow-xs flex flex-col md:flex-row items-center gap-8 text-center md:text-start">
          <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-2 border-[#DCE6D8] bg-[#F7FAF5] p-2 shrink-0 shadow-sm flex items-center justify-center">
            <Image
              src="/brand/logo.jpg"
              alt="Noorul Huda Academy Official Emblem"
              width={160}
              height={160}
              className="object-contain w-full h-full"
              priority
            />
          </div>
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A5F42]">
              {dict.site.academyName}
            </h2>
            <p className="text-lg font-amiri text-[#68912B]">
              {dict.site.academyNameArabic}
            </p>
            <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed max-w-2xl">
              {dict.site.description}
            </p>
          </div>
        </div>

        {/* Founder & Director Profile Showcase */}
        {t.director && (
          <div className="card-zoom rounded-2xl border-2 border-[#DCE6D8] bg-white p-8 sm:p-10 mb-14 shadow-sm relative overflow-hidden">
            <div className="relative flex flex-col lg:flex-row items-center lg:items-start gap-8 lg:gap-10">
              {/* Founder Image Frame */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="relative w-48 h-60 sm:w-56 sm:h-72 rounded-2xl overflow-hidden border-2 border-[#0A5F42]/20 shadow-md bg-[#F7FAF5] group">
                  <Image
                    src="/brand/founder.jpg"
                    alt={t.director.imageAlt}
                    fill
                    className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    priority
                  />
                </div>
                <div className="mt-3 text-center">
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/30">
                    {t.director.badge}
                  </span>
                </div>
              </div>

              {/* Founder Content & Message */}
              <div className="flex-1 text-center lg:text-start space-y-4">
                <div className="border-b border-[#DCE6D8] pb-4">
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-1">
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0A5F42]">
                      {t.director.name}
                    </h3>
                    {t.director.nameArabic && (
                      <span className="text-lg font-amiri text-[#68912B]">
                        ({t.director.nameArabic})
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#4A5E52]">
                    {t.director.role}
                  </p>
                </div>

                {/* Director's Quote Message */}
                <div className="relative p-5 sm:p-6 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8]/80 text-start">
                  <Quote className="w-8 h-8 text-[#68912B]/40 mb-2 rtl:scale-x-[-1]" />
                  <p className="text-sm sm:text-base text-[#1C2921] leading-relaxed font-medium">
                    &ldquo;{t.director.message}&rdquo;
                  </p>
                </div>

                {/* Credentials / Pillars Pills */}
                {t.director.credentials && (
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                    {t.director.credentials.map((cred, i) => (
                      <div
                        key={i}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EAF2E7]/80 text-xs font-semibold text-[#0A5F42] border border-[#DCE6D8]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#008102]" />
                        <span>{cred}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Vision & Mission Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-14">
          {/* Vision */}
          <div className="card-zoom rounded-2xl border border-[#DCE6D8] bg-white p-8 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mb-5">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-[#0A5F42] mb-3">
              {t.visionTitle}
            </h3>
            <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed">
              {t.visionText}
            </p>
          </div>

          {/* Mission */}
          <div className="card-zoom rounded-2xl border border-[#DCE6D8] bg-white p-8 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mb-5">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-[#0A5F42] mb-3">
              {t.missionTitle}
            </h3>
            <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed">
              {t.missionText}
            </p>
          </div>
        </div>

        {/* Pedagogical Philosophy (Strictly marked as proposed concepts pending approval) */}
        <div className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A5F42] mb-3">
              {t.philosophyTitle}
            </h2>
            <div className="p-3.5 rounded-xl bg-[#EAF2E7]/80 border border-[#DCE6D8] flex items-center justify-center gap-2 text-xs sm:text-sm text-[#4A5E52]">
              <AlertCircle className="w-4 h-4 text-[#68912B] shrink-0" />
              <span>{t.philosophyNotice}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="card-zoom rounded-xl border border-[#DCE6D8] bg-white p-6 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="inline-block px-2 py-0.5 rounded-sm bg-[#EAF2E7] text-[10px] font-semibold text-[#0A5F42] mb-3">
                    {pillar.status}
                  </div>
                  <h4 className="font-bold text-base text-[#1C2921] mb-2">
                    {pillar.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Governance & Accountability */}
        <div className="card-zoom rounded-2xl border border-[#DCE6D8] bg-white p-8 sm:p-10 mb-14 shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-6 h-6 text-[#0A5F42]" />
            <h3 className="text-xl font-bold text-[#0A5F42]">
              {t.governanceTitle}
            </h3>
          </div>
          <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed mb-4">
            {t.governanceText}
          </p>
          <p className="text-xs text-[#68912B] italic">
            {t.governanceNotice}
          </p>
        </div>

        {/* Bottom CTA */}
        <div className="rounded-2xl bg-linear-to-r from-[#0A5F42] to-[#008102] p-8 sm:p-10 text-white text-center sm:text-start flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-bold mb-2">
              {dict.coursesSection.title}
            </h3>
            <p className="text-sm text-[#EAF2E7] max-w-xl">
              {dict.coursesSection.description}
            </p>
          </div>
          <Button
            variant="pale"
            size="lg"
            href={`/${currentLocale}/courses`}
            icon={<ArrowIcon className="w-4 h-4" />}
          >
            {dict.coursesPage.viewCourseBtn}
          </Button>
        </div>
      </div>
    </div>
  );
}
