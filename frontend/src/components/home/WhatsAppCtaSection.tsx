import React from "react";
import { Dictionary } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { MessageCircle, ArrowUpRight, Clock, ShieldCheck } from "lucide-react";
import { ArabicWatermark } from "../ui/ArabicWatermark";

interface WhatsAppCtaSectionProps {
  dict: Dictionary;
}

export const WhatsAppCtaSection: React.FC<WhatsAppCtaSectionProps> = ({ dict }) => {
  const whatsappHref = `https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20inquire%20about%20Noorul%20Huda%20Academy%20courses.`;

  return (
    <section id="contact" className="py-16 md:py-24 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-[#063A28] border border-[#C9A227]/35 shadow-2xl shadow-[#063A28]/20 overflow-hidden">
          {/* Top Gold Accent Bar */}
          <div className="h-1 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />

          {/* Soft Ambient Glows */}
          <div className="absolute -top-24 -end-24 w-72 h-72 rounded-full bg-[#C9A227]/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -start-24 w-72 h-72 rounded-full bg-[#0A5F42]/60 blur-3xl pointer-events-none" />
          <ArabicWatermark variant="cta" />

          <div className="relative px-5 py-9 sm:px-14 sm:py-16 text-center space-y-5 sm:space-y-6">
            {/* Subtle Gold Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#C9A227]/40 text-xs font-semibold text-[#E3C878]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>داخلہ و تعلیمی مشاورت</span>
            </div>

            {/* Clean Single-Focus Heading */}
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-snug max-w-3xl mx-auto">
              {dict.ctaSection.title}
            </h2>

            {/* Description */}
            <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-2xl mx-auto">
              {dict.ctaSection.description}
            </p>

            {/* Primary CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-[#C9A227] hover:bg-[#d8b33c] text-[#063A28] font-bold text-sm shadow-lg transition-all hover:scale-[1.02]"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>{dict.ctaSection.whatsappButton}</span>
              </a>

              <a
                href={siteConfig.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/25 text-white font-semibold text-sm backdrop-blur-xs transition-all"
              >
                <span>WhatsApp Channel</span>
                <ArrowUpRight className="w-4 h-4 text-[#E3C878]" />
              </a>
            </div>

            {/* Single Clean Trust Line */}
            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>{dict.ctaSection.quickNotice}</span>
              </span>
              <span dir="ltr" className="text-[#E3C878] font-medium">
                {siteConfig.whatsappDisplay}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
