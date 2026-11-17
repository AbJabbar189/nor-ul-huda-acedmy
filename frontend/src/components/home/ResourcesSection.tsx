import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { FileText, DownloadCloud } from "lucide-react";

interface ResourcesSectionProps {
  dict: Dictionary;
}

export const ResourcesSection: React.FC<ResourcesSectionProps> = ({ dict }) => {
  return (
    <section id="resources" className="py-16 md:py-24 bg-white border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
          <Badge variant="leaf" size="md">
            {dict.resourcesSection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42]">
            {dict.resourcesSection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.resourcesSection.description}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {dict.resourcesSection.upcomingResources.map((res, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl border border-[#DCE6D8] bg-[#F7FAF5] space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <Badge variant="outline" size="sm">
                    {res.badge}
                  </Badge>
                </div>

                <h3 className="text-lg font-bold text-[#0A5F42]">
                  {res.title}
                </h3>
                <p className="text-sm text-[#4A5E52] leading-relaxed">
                  {res.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-[#DCE6D8] flex items-center gap-2 text-xs text-[#4A5E52]">
                <DownloadCloud className="w-4 h-4 text-[#68912B]" />
                <span>پی ڈی ایف تعلیمی مواد / PDF Resource</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
