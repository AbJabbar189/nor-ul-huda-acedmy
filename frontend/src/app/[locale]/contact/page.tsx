import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { siteConfig } from "../../../lib/config";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { ContactForm } from "../../../components/forms/ContactForm";
import { MessageCircle, Mail, Clock, ShieldCheck, MapPin } from "lucide-react";

interface ContactPageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") return {};
  const dict = dictionaries[locale as Locale];
  return {
    title: dict.contactPage.title,
    description: dict.contactPage.subtitle,
  };
}

export default async function ContactPage({ params }: ContactPageProps) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.contactPage;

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

        {/* Form and Channels Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-14">
          {/* Main Form (7 cols) */}
          <div className="lg:col-span-7">
            <Suspense
              fallback={
                <div className="rounded-2xl border border-[#DCE6D8] bg-white p-8 h-96 animate-pulse" />
              }
            >
              <ContactForm dict={dict} locale={currentLocale} />
            </Suspense>
          </div>

          {/* Contact Channels (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs space-y-6">
              <h2 className="text-xl font-bold text-[#0A5F42] pb-3 border-b border-[#DCE6D8]">
                {t.channelsTitle}
              </h2>

              {/* WhatsApp Channel */}
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
                  <MessageCircle className="w-5 h-5 text-[#008102]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1C2921]">
                    {t.whatsappTitle}
                  </h3>
                  {siteConfig.whatsappDisplay ? (
                    <a
                      href={`https://wa.me/${siteConfig.whatsappNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[#0A5F42] font-semibold hover:underline mt-0.5 block"
                    >
                      {siteConfig.whatsappDisplay}
                    </a>
                  ) : (
                    <p className="text-xs text-[#4A5E52] mt-0.5 leading-relaxed">
                      {t.whatsappUnavailable}
                    </p>
                  )}
                </div>
              </div>

              {/* Official Email */}
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-5 h-5 text-[#0A5F42]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1C2921]">
                    {t.emailTitle}
                  </h3>
                  {siteConfig.officialEmail ? (
                    <a
                      href={`mailto:${siteConfig.officialEmail}`}
                      className="text-sm text-[#0A5F42] font-semibold hover:underline mt-0.5 block"
                    >
                      {siteConfig.officialEmail}
                    </a>
                  ) : (
                    <p className="text-xs text-[#4A5E52] mt-0.5 leading-relaxed">
                      {t.emailUnavailable}
                    </p>
                  )}
                </div>
              </div>

              {/* Advising Hours */}
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-5 h-5 text-[#68912B]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1C2921]">
                    {t.officeHoursTitle}
                  </h3>
                  <p className="text-xs text-[#4A5E52] mt-0.5 leading-relaxed">
                    {siteConfig.officeHours || t.officeHoursUnavailable}
                  </p>
                </div>
              </div>

              {/* Response Commitment */}
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5 text-[#0A5F42]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1C2921]">
                    {t.responseCommitmentTitle}
                  </h3>
                  <p className="text-xs text-[#4A5E52] mt-0.5 leading-relaxed">
                    {siteConfig.responseCommitment || t.responseCommitmentUnavailable}
                  </p>
                </div>
              </div>

              {/* Platform Location */}
              <div className="pt-4 border-t border-[#DCE6D8] space-y-4">
                <div className="flex items-center gap-2.5 text-xs text-[#4A5E52]">
                  <MapPin className="w-4 h-4 text-[#0A5F42] shrink-0" />
                  <span>Pakistan / Global Online Platform</span>
                </div>

                {/* Official Social Channels */}
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={siteConfig.whatsappChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-xs font-semibold text-[#0A5F42] hover:bg-[#25D366] hover:text-white hover:border-[#25D366] transition-colors"
                  >
                    WhatsApp Channel
                  </a>
                  <a
                    href={siteConfig.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-xs font-semibold text-[#0A5F42] hover:bg-[#1877F2] hover:text-white hover:border-[#1877F2] transition-colors"
                  >
                    Facebook
                  </a>
                  <a
                    href={siteConfig.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-xs font-semibold text-[#0A5F42] hover:bg-[#FF0000] hover:text-white hover:border-[#FF0000] transition-colors"
                  >
                    YouTube
                  </a>
                  <a
                    href={siteConfig.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-xs font-semibold text-[#0A5F42] hover:bg-black hover:text-white hover:border-black transition-colors"
                  >
                    TikTok
                  </a>
                </div>
              </div>
            </div>

            {/* Privacy Disclaimer */}
            <div className="p-4 rounded-xl bg-white border border-[#DCE6D8] text-xs text-[#4A5E52] leading-relaxed">
              <p>{t.disclaimer}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
