import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { BookMarked, Clock, AlertCircle, FileText, Bell, ArrowRight, ArrowLeft } from "lucide-react";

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
    title: dict.resourcesPage.title,
    description: dict.resourcesPage.subtitle,
  };
}

export default async function ResourcesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.resourcesPage;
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

        {/* Honesty & Academic Preparation Notice */}
        <div className="mb-12 p-4 rounded-xl bg-white border border-[#DCE6D8] shadow-xs flex items-start gap-3.5 text-xs sm:text-sm text-[#4A5E52] max-w-3xl mx-auto">
          <AlertCircle className="w-5 h-5 text-[#68912B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#0A5F42]">{t.notice}</p>
            <p className="text-xs text-[#68912B]">{t.upcomingNotice}</p>
          </div>
        </div>

        {/* Resource Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mb-14">
          {t.resources.map((res) => (
            <div
              key={res.id}
              className="flex flex-col rounded-2xl border border-[#DCE6D8] bg-white p-6 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <Badge variant="olive" size="sm">
                  {res.category}
                </Badge>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F7FAF5] border border-[#DCE6D8] text-[11px] font-semibold text-[#68912B]">
                  <Clock className="w-3 h-3" />
                  <span>{res.badge}</span>
                </div>
              </div>

              <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </div>

              <h3 className="text-lg font-bold text-[#0A5F42] mb-2 leading-snug">
                {res.title}
              </h3>

              <p className="text-sm text-[#4A5E52] leading-relaxed mb-6 grow">
                {res.description}
              </p>

              <div className="pt-4 border-t border-[#DCE6D8] flex items-center justify-between text-xs text-[#4A5E52]">
                <span className="italic">زیرِ تدوین و نظرِ ثانی</span>
                <Link
                  href={`/${currentLocale}/contact?type=GENERAL&subject=${encodeURIComponent(
                    `Inquiry for resource: ${res.title}`
                  )}`}
                  className="font-semibold text-[#0A5F42] hover:underline"
                >
                  اطلاع حاصل کریں →
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Banner */}
        <div className="rounded-2xl bg-white border border-[#DCE6D8] p-8 sm:p-10 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0A5F42] mb-1.5">
                نئے علمی وسائل کی اشاعت کی اطلاع
              </h3>
              <p className="text-sm text-[#4A5E52] max-w-xl leading-relaxed">
                جیسے ہی کتب اور درسی خلاصے اشاعت کے لیے تیار ہوں گے، ہم طلبہ کو مطلع کریں گے۔
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="md"
            href={`/${currentLocale}/contact`}
            icon={<ArrowIcon className="w-4 h-4" />}
          >
            {dict.nav.contact}
          </Button>
        </div>
      </div>
    </div>
  );
}
