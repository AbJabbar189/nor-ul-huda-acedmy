import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { GraduationCap, ShieldAlert } from "lucide-react";

interface FacultySectionProps {
  dict: Dictionary;
}

export const FacultySection: React.FC<FacultySectionProps> = ({ dict }) => {
  return (
    <section id="teachers" className="py-16 md:py-20 bg-[#F7FAF5] border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-4">
          <Badge variant="brand" size="md">
            {dict.facultySection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42]">
            {dict.facultySection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.facultySection.description}
          </p>
        </div>

        {/* Institutional Transparency Statement Box */}
        <div className="max-w-4xl mx-auto p-8 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-4 text-center">
          <div className="w-14 h-14 rounded-full bg-[#EAF2E7] text-[#0A5F42] mx-auto flex items-center justify-center">
            <GraduationCap className="w-7 h-7" />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold border border-amber-200">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>معیارِ دیانت و صداقت / Transparency Standard</span>
          </div>

          <p className="text-sm sm:text-base text-[#1C2921]/90 leading-relaxed max-w-2xl mx-auto">
            {dict.facultySection.transparencyNote}
          </p>
        </div>
      </div>
    </section>
  );
};
