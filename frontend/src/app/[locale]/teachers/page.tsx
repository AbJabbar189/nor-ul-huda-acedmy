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
import { ShieldCheck, GraduationCap, CheckCircle2, Clock, UserPlus, ArrowRight, ArrowLeft, Quote } from "lucide-react";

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
    title: dict.teachersPage.title,
    description: dict.teachersPage.subtitle,
  };
}

export default async function TeachersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.teachersPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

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

        {/* Founder & Academic Leadership Showcase */}
        {t.director && (
          <div className="card-zoom rounded-3xl border border-[#DCE6D8] bg-white mb-12 shadow-lg shadow-[#0A5F42]/8 relative overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />
            <div className="p-8 sm:p-10 relative flex flex-col md:flex-row items-center md:items-start gap-8">
              {/* Director Image Frame */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="relative w-44 h-56 sm:w-52 sm:h-64 rounded-2xl overflow-hidden ring-2 ring-[#C9A227]/45 ring-offset-4 ring-offset-white shadow-md bg-[#F7FAF5] group">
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

              {/* Director Info & Vision */}
              <div className="flex-1 text-center md:text-start space-y-3">
                <div className="border-b border-[#DCE6D8] pb-3">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-1">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0A5F42]">
                      {t.director.name}
                    </h2>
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

                <div className="p-4 sm:p-5 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8]/80 text-start">
                  <Quote className="w-6 h-6 text-[#68912B]/40 mb-1.5 rtl:scale-x-[-1]" />
                  <p className="text-sm sm:text-base text-[#1C2921] leading-relaxed font-medium">
                    &ldquo;{t.director.message}&rdquo;
                  </p>
                </div>

                {t.director.credentials && (
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
                    {t.director.credentials.map((cred, i) => (
                      <div
                        key={i}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EAF2E7]/80 text-xs font-semibold text-[#0A5F42] border border-[#DCE6D8]"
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

        {/* Academic Honesty Notice (Zero-Fabrication Commitment) */}
        <div className="rounded-2xl border-2 border-[#0A5F42]/20 bg-white p-6 sm:p-8 mb-12 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5 text-[#008102]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0A5F42] mb-1.5">
                {dict.facultySection.title}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed">
                {t.honestyNotice}
              </p>
            </div>
          </div>
        </div>

        {/* Faculty Selection Criteria */}
        <div className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A5F42] mb-2">
              {t.criteriaTitle}
            </h2>
            <p className="text-sm text-[#4A5E52]">
              {t.criteriaSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {t.criteriaList.map((item, idx) => (
              <div
                key={idx}
                className="card-zoom rounded-xl border border-[#DCE6D8] bg-white p-6 shadow-xs flex items-start gap-4"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4 text-[#008102]" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#1C2921] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#4A5E52] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Current Roster Status: Transparent Placeholder */}
        <div className="rounded-2xl border border-dashed border-[#68912B]/40 bg-[#EAF2E7]/40 p-8 sm:p-12 text-center mb-14">
          <div className="w-12 h-12 rounded-full bg-white border border-[#DCE6D8] text-[#68912B] flex items-center justify-center mx-auto mb-4">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-[#0A5F42] mb-2">
            {t.placeholderTitle}
          </h3>
          <p className="text-sm sm:text-base text-[#4A5E52] max-w-xl mx-auto leading-relaxed">
            {t.placeholderDesc}
          </p>
        </div>

        {/* Join Faculty Call to Action */}
        <div className="rounded-2xl bg-white border border-[#DCE6D8] p-8 sm:p-10 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
              <UserPlus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0A5F42] mb-1.5">
                {t.joinTitle}
              </h3>
              <p className="text-sm text-[#4A5E52] max-w-xl leading-relaxed">
                {t.joinDesc}
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            href={`/${currentLocale}/contact?type=TEACHING_APPLICATION`}
            icon={<ArrowIcon className="w-4 h-4" />}
          >
            {t.joinCta}
          </Button>
        </div>
      </div>
    </div>
  );
}
