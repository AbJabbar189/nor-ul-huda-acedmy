import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { MessageSquareHeart, CheckCircle } from "lucide-react";

interface TestimonialsSectionProps {
  dict: Dictionary;
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ dict }) => {
  return (
    <section id="testimonials" className="py-16 md:py-20 bg-[#F7FAF5] border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-4">
          <Badge variant="olive" size="md">
            {dict.testimonialsSection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42]">
            {dict.testimonialsSection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.testimonialsSection.description}
          </p>
        </div>

        {/* Commitment to Genuine Reviews Card */}
        <div className="max-w-3xl mx-auto p-8 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-[#EAF2E7] text-[#0A5F42] mx-auto flex items-center justify-center">
            <MessageSquareHeart className="w-6 h-6" />
          </div>

          <p className="text-sm sm:text-base text-[#1C2921]/90 leading-relaxed">
            {dict.testimonialsSection.commitmentNotice}
          </p>

          <div className="inline-flex items-center gap-2 pt-2 text-xs font-semibold text-[#008102]">
            <CheckCircle className="w-4 h-4" />
            <span>پالیسی برائے شفاف تاثرات / Verified Authentic Reviews Only</span>
          </div>
        </div>
      </div>
    </section>
  );
};
