import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { CheckCircle } from "lucide-react";

interface AboutSectionProps {
  dict: Dictionary;
}

export const AboutSection: React.FC<AboutSectionProps> = ({ dict }) => {
  return (
    <section id="about" className="py-16 md:py-24 bg-[#F4F8F3] border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Main About Text */}
          <div className="lg:col-span-6 space-y-6 text-start">
            <Badge variant="brand" size="md">
              {dict.aboutSection.badge}
            </Badge>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0A5F42] leading-snug">
              {dict.aboutSection.title}
            </h2>

            <p className="text-base sm:text-lg text-[#1C2921]/90 leading-relaxed">
              {dict.aboutSection.p1}
            </p>

            <p className="text-base text-[#4A5E52] leading-relaxed">
              {dict.aboutSection.p2}
            </p>
          </div>

          {/* 4 Core Pillars Grid */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dict.aboutSection.pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="card-zoom p-5 sm:p-6 rounded-2xl bg-white border border-[#DCE6D8] border-t-4 border-t-[#0A5F42] hover:border-t-[#C9A227] shadow-sm hover:shadow-lg hover:shadow-[#0A5F42]/8 transition-all duration-300 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-[#C9A227] shrink-0" />
                  <h3 className="font-bold text-[#0A5F42] text-base">
                    {pillar.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
