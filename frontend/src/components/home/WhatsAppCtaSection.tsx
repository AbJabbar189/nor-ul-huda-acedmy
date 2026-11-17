import React from "react";
import { Dictionary } from "../../lib/types";
import { Button } from "../ui/Button";
import { MessageCircle, Clock, CheckCircle2 } from "lucide-react";

interface WhatsAppCtaSectionProps {
  dict: Dictionary;
}

export const WhatsAppCtaSection: React.FC<WhatsAppCtaSectionProps> = ({ dict }) => {
  return (
    <section id="contact" className="py-16 md:py-24 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-br from-[#0A5F42] to-[#084c35] text-white p-8 sm:p-12 shadow-lg relative overflow-hidden">
          {/* Subtle Decorative Pattern */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative space-y-6 text-center max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-white/10 mx-auto flex items-center justify-center backdrop-blur-xs text-[#EAF2E7]">
              <MessageCircle className="w-8 h-8" />
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight">
              {dict.ctaSection.title}
            </h2>

            <p className="text-base sm:text-lg text-white/90 leading-relaxed">
              {dict.ctaSection.description}
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                variant="whatsapp"
                size="lg"
                href="https://wa.me/?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20inquire%20about%20Noorul%20Huda%20Academy%20courses."
                external
                icon={<MessageCircle className="w-5 h-5" />}
                className="w-full sm:w-auto shadow-md"
              >
                {dict.ctaSection.whatsappButton}
              </Button>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-white/80">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{dict.ctaSection.quickNotice}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>مشاورت برائے داخلہ / Admission Guidance</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
