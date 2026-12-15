import React from "react";
import Image from "next/image";
import { Dictionary, Locale } from "../../lib/types";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { ArabicWatermark } from "../ui/ArabicWatermark";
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
    <section className="relative overflow-hidden pt-6 pb-12 md:pt-16 md:pb-24 bg-gradient-to-br from-[#F2F7F1] via-white to-[#EAF2E7]/60 border-b border-[#DCE6D8]">
      {/* Subtle Ambient Gold & Emerald Glows */}
      <div className="absolute -top-32 -end-32 w-96 h-96 rounded-full bg-[#C9A227]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -start-24 w-96 h-96 rounded-full bg-[#0A5F42]/8 blur-3xl pointer-events-none" />
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#0A5F42_1px,transparent_1px)] [background-size:28px_28px]" />
      <ArabicWatermark variant="hero" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-start">
            <div>
              <Badge variant="brand" size="md">
                <span className="w-2 h-2 rounded-full bg-[#008102] me-2 animate-pulse" />
                {dict.hero.badge}
              </Badge>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-[#0A5F42] leading-snug py-1">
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
            <div className="card-zoom relative w-full max-w-md rounded-3xl bg-white border border-[#DCE6D8] shadow-xl shadow-[#0A5F42]/8 overflow-hidden text-center">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />
              <div className="p-6 sm:p-8 space-y-4 sm:space-y-5">
                <div className="relative w-36 h-36 sm:w-52 sm:h-52 mx-auto rounded-full overflow-hidden bg-white p-3 sm:p-4 shadow-md ring-2 ring-[#C9A227]/35 ring-offset-4 ring-offset-white flex items-center justify-center">
                  <Image
                    src="/brand/logo.jpg"
                    alt="Noorul Huda Academy Official Identity"
                    width={220}
                    height={220}
                    className="object-contain w-full h-full rounded-full mix-blend-multiply"
                    priority
                  />
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0A5F42]">
                    {dict.site.academyName}
                  </h2>
                  <p className="text-sm sm:text-base text-[#B08D57] font-arabic font-medium">
                    {dict.site.academyNameArabic}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
