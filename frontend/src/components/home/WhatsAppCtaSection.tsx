import React from "react";
import { Dictionary } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { Button } from "../ui/Button";
import { MessageCircle, Clock, CheckCircle2, Sparkles } from "lucide-react";

interface WhatsAppCtaSectionProps {
  dict: Dictionary;
}

export const WhatsAppCtaSection: React.FC<WhatsAppCtaSectionProps> = ({ dict }) => {
  const whatsappHref = `https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20inquire%20about%20Noorul%20Huda%20Academy%20courses.`;
  return (
    <section id="contact" className="py-16 md:py-24 bg-[#F7FAF5]/60">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-white border border-[#DCE6D8] shadow-xl shadow-[#0A5F42]/5 overflow-hidden">
          {/* Top Emerald Accent Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0A5F42] via-[#68912B] to-[#0A5F42]" />

          {/* Soft Ambient Glow */}
          <div className="absolute -top-24 -end-24 w-72 h-72 rounded-full bg-[#EAF2E7] blur-3xl opacity-80 pointer-events-none" />
          <div className="absolute -bottom-24 -start-24 w-72 h-72 rounded-full bg-[#0A5F42]/5 blur-3xl pointer-events-none" />

          <div className="relative px-6 py-10 sm:px-12 sm:py-14 text-center max-w-2xl mx-auto space-y-6">
            {/* Icon Badge */}
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#EAF2E7] border border-[#68912B]/25 text-[#0A5F42] shadow-xs">
              <MessageCircle className="w-7 h-7" />
            </div>

            {/* Heading */}
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42] leading-snug py-1">
              {dict.ctaSection.title}
            </h2>

            {/* Description */}
            <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
              {dict.ctaSection.description}
            </p>

            {/* Primary CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                variant="whatsapp"
                size="lg"
                href={whatsappHref}
                external
                icon={<MessageCircle className="w-5 h-5" />}
                className="w-full sm:w-auto px-7 shadow-md hover:shadow-lg transition-shadow"
              >
                {dict.ctaSection.whatsappButton}
              </Button>
              <Button
                variant="outline"
                size="lg"
                href={siteConfig.whatsappChannelUrl}
                external
                className="w-full sm:w-auto px-7 border-[#0A5F42]/30 text-[#0A5F42] hover:bg-[#EAF2E7]"
              >
                WhatsApp Channel
              </Button>
            </div>

            {/* Clean Trust Pills */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-[#4A5E52]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7FAF5] border border-[#DCE6D8]">
                <Clock className="w-3.5 h-3.5 text-[#0A5F42]" />
                <span>{dict.ctaSection.quickNotice}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7FAF5] border border-[#DCE6D8]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#008102]" />
                <span>مشاورت برائے داخلہ</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7FAF5] border border-[#DCE6D8]">
                <Sparkles className="w-3.5 h-3.5 text-[#68912B]" />
                <span>Admission Guidance</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
