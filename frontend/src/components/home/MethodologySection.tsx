import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";

interface MethodologySectionProps {
  dict: Dictionary;
}

export const MethodologySection: React.FC<MethodologySectionProps> = ({ dict }) => {
  return (
    <section id="methodology" className="py-16 md:py-24 bg-white border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
          <Badge variant="olive" size="md">
            {dict.methodologySection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0A5F42] leading-snug">
            {dict.methodologySection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.methodologySection.description}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {dict.methodologySection.steps.map((step, idx) => (
            <div
              key={idx}
              className="card-zoom relative p-6 rounded-2xl border border-[#DCE6D8] border-t-4 border-t-[#0A5F42] hover:border-t-[#C9A227] bg-gradient-to-b from-white to-[#F7FAF5] shadow-sm hover:shadow-lg hover:shadow-[#0A5F42]/8 transition-all duration-300 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#EAF2E7] text-lg font-bold text-[#0A5F42] font-mono">
                  {step.number}
                </span>
                <h3 className="text-lg font-bold text-[#0A5F42]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#4A5E52] leading-relaxed">
                  {step.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-[#DCE6D8]/60 flex items-center justify-between text-xs text-[#B08D57] font-semibold">
                <span>المرحلة {idx + 1}</span>
                <span className="w-2 h-2 rounded-full bg-[#C9A227]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
