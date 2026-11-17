import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { ShieldCheck, AlertCircle } from "lucide-react";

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
    title: dict.legalPages.privacy.title,
    description: dict.legalPages.privacy.subtitle,
  };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.legalPages.privacy;
  const draftNotice = dict.legalPages.draftNotice;

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[{ label: t.title }]}
        />

        {/* Hero */}
        <div className="mt-4 mb-8 text-center">
          <Badge variant="olive" size="md" className="mb-4">
            حفاظتِ ڈیٹا و رازداری
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0A5F42] tracking-tight mb-4">
            {t.title}
          </h1>
          <p className="text-base text-[#4A5E52] leading-relaxed max-w-2xl mx-auto">
            {t.subtitle}
          </p>
        </div>

        {/* Draft Notice */}
        <div className="mb-10 p-4 rounded-xl bg-white border border-[#DCE6D8] shadow-xs flex items-start gap-3.5 text-xs sm:text-sm text-[#4A5E52]">
          <AlertCircle className="w-5 h-5 text-[#68912B] shrink-0 mt-0.5" />
          <p className="leading-relaxed">{draftNotice}</p>
        </div>

        {/* Policy Content Sections */}
        <div className="space-y-6 mb-14">
          {t.sections.map((sec, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs"
            >
              <h2 className="text-lg font-bold text-[#0A5F42] mb-3">
                {sec.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed">
                {sec.content}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
