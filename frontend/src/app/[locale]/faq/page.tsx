import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { FaqAccordion } from "../../../components/ui/FaqAccordion";
import { MessageCircle, HelpCircle, ArrowRight, ArrowLeft } from "lucide-react";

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
    title: dict.faqPage.title,
    description: dict.faqPage.subtitle,
  };
}

export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.faqPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Schema.org FAQPage JSON-LD generated exclusively from visible Q&As
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      {/* Schema.org FAQPage Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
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
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed pt-2 max-w-2xl mx-auto">
            {t.subtitle}
          </p>
        </div>

        {/* Notice */}
        <div className="mb-10 p-3.5 rounded-xl bg-white border border-[#DCE6D8] text-xs sm:text-sm text-[#4A5E52] text-center max-w-xl mx-auto shadow-xs">
          {t.notice}
        </div>

        {/* Accordion */}
        <div className="mb-14">
          <FaqAccordion faqs={t.faqs} />
        </div>

        {/* Unresolved Question CTA */}
        <div className="rounded-2xl bg-white border border-[#DCE6D8] p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-[#0A5F42]">
            کیا آپ کا کوئی اور سوال ہے؟
          </h3>
          <p className="text-sm text-[#4A5E52] max-w-md mx-auto leading-relaxed">
            ہمارے مشیران آپ کی تعلیمی رہنمائی کے لیے تیار ہیں۔ رابطہ صفحے کے ذریعے ہم سے سوال پوچھیے۔
          </p>
          <div className="pt-2">
            <Button
              variant="primary"
              size="md"
              href={`/${currentLocale}/contact`}
              icon={<ArrowIcon className="w-4 h-4" />}
            >
              {dict.nav.contact}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
