import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { GraduationCap, ShieldAlert } from "lucide-react";

interface FacultySectionProps {
  dict: Dictionary;
}

export const FacultySection: React.FC<FacultySectionProps> = ({ dict }) => {
  return (
    <section id="teachers" className="py-16 md:py-20 bg-[#F4F8F3] border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-4">
          <Badge variant="brand" size="md">
            {dict.facultySection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0A5F42] leading-snug">
            {dict.facultySection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.facultySection.description}
          </p>
        </div>

        {/* Institutional Transparency Statement Box */}
        <div className="card-zoom max-w-4xl mx-auto rounded-3xl bg-white border border-[#DCE6D8] shadow-lg shadow-[#0A5F42]/6 overflow-hidden text-center">
          <div className="h-1 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />
          <div className="p-8 sm:p-10 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF2E7] ring-2 ring-[#C9A227]/30 text-[#0A5F42] mx-auto flex items-center justify-center">
              <GraduationCap className="w-7 h-7" />
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-xs font-semibold border border-[#68912B]/25">
              <ShieldAlert className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>معیارِ دیانت و صداقت / Transparency Standard</span>
            </div>

            <p className="text-sm sm:text-base text-[#1C2921]/90 leading-relaxed max-w-2xl mx-auto">
              {dict.facultySection.transparencyNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
