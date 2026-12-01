import React from "react";
import Image from "next/image";
import { Dictionary, Locale } from "../../lib/types";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { siteConfig } from "../../lib/config";
import { BookOpen, ShieldCheck, Award, MessageCircle, ArrowRight, ArrowLeft } from "lucide-react";

interface HeroSectionProps {
  dict: Dictionary;
  locale: Locale;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ dict, locale }) => {
  const isRtl = dict.direction === "rtl";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const whatsappHref = siteConfig.whatsappNumber
    ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%20Noorul%20Huda%20Academy`
    : `/${locale}/contact`;

  return (
    <section className="relative overflow-hidden pt-8 pb-16 md:pt-14 md:pb-24 bg-gradient-to-b from-[#F7FAF5] to-white border-b border-[#DCE6D8]">
      {/* Subtle Background Pattern Elements */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#0A5F42_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-start">
            <div>
              <Badge variant="brand" size="md">
                <span className="w-2 h-2 rounded-full bg-[#008102] me-2 animate-pulse" />
                {dict.hero.badge}
              </Badge>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#0A5F42] leading-tight py-2">
              {dict.hero.heading}
            </h1>

            <p className="text-base sm:text-lg text-[#1C2921]/80 max-w-2xl leading-relaxed pt-1">
              {dict.hero.subheading}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Button
                variant="primary"
                size="lg"
                href="#courses"
                className="w-full sm:w-auto justify-center text-center shadow-xs"
                icon={<ArrowIcon className="w-5 h-5 rtl:rotate-0" />}
              >
                {dict.hero.exploreBtn}
              </Button>

              <Button
                variant="whatsapp"
                size="lg"
                href={whatsappHref}
                external={Boolean(siteConfig.whatsappNumber)}
                className="w-full sm:w-auto justify-center text-center shadow-xs"
                icon={<MessageCircle className="w-5 h-5" />}
              >
                {dict.hero.whatsappBtn}
              </Button>
            </div>

            {/* Trust Signals */}
            <div className="pt-6 border-t border-[#DCE6D8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1C2921] bg-white/70 sm:bg-transparent p-2.5 sm:p-0 rounded-xl sm:rounded-none border border-[#DCE6D8]/60 sm:border-0 shadow-2xs sm:shadow-none">
                <BookOpen className="w-4 h-4 text-[#008102] shrink-0" />
                <span>{dict.hero.trustFeatures.feature1}</span>
              </div>
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1C2921] bg-white/70 sm:bg-transparent p-2.5 sm:p-0 rounded-xl sm:rounded-none border border-[#DCE6D8]/60 sm:border-0 shadow-2xs sm:shadow-none">
                <ShieldCheck className="w-4 h-4 text-[#0A5F42] shrink-0" />
                <span>{dict.hero.trustFeatures.feature2}</span>
              </div>
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1C2921] bg-white/70 sm:bg-transparent p-2.5 sm:p-0 rounded-xl sm:rounded-none border border-[#DCE6D8]/60 sm:border-0 shadow-2xs sm:shadow-none">
                <Award className="w-4 h-4 text-[#68912B] shrink-0" />
                <span>{dict.hero.trustFeatures.feature3}</span>
              </div>
            </div>
          </div>

          {/* Hero Emblem Presentation Card */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="card-zoom relative w-full max-w-md p-6 rounded-2xl bg-[#EAF2E7]/60 border border-[#DCE6D8] shadow-sm backdrop-blur-xs text-center space-y-4">
              <div className="relative w-48 h-48 sm:w-56 sm:h-56 mx-auto rounded-full bg-white p-4 shadow-sm border border-[#DCE6D8] flex items-center justify-center">
                <Image
                  src="/brand/logo.jpg"
                  alt="Noorul Huda Academy Official Identity"
                  width={220}
                  height={220}
                  className="object-contain w-full h-full"
                  priority
                />
              </div>

              <div>
                <h2 className="text-xl font-bold text-[#0A5F42]">
                  {dict.site.academyName}
                </h2>
                <p className="text-sm text-[#4A5E52] mt-1 font-arabic">
                  {dict.site.academyNameArabic}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-white/80 border border-[#DCE6D8] text-xs text-[#4A5E52] leading-relaxed">
                {dict.coursesSection.draftNotice}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
