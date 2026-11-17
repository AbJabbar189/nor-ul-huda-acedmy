import React from "react";
import { Dictionary, Locale } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { BookOpen, Clock, Layers, CheckCircle2, AlertCircle } from "lucide-react";

interface CoursesSectionProps {
  dict: Dictionary;
  locale: Locale;
}

export const CoursesSection: React.FC<CoursesSectionProps> = ({ dict }) => {
  return (
    <section id="courses" className="py-16 md:py-24 bg-white border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
          <Badge variant="olive" size="md">
            {dict.coursesSection.badge}
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42]">
            {dict.coursesSection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.coursesSection.description}
          </p>

          <div className="inline-flex items-center gap-2 p-3 rounded-lg bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 text-start">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{dict.coursesSection.draftNotice}</span>
          </div>
        </div>

        {/* Courses Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {dict.coursesSection.courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-[#DCE6D8] bg-[#F7FAF5] p-6 hover:shadow-md transition-shadow duration-200 group relative"
            >
              <div className="space-y-4">
                {/* Badges Bar */}
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="leaf" size="sm">
                    {course.category}
                  </Badge>
                  <Badge variant="draft" size="sm">
                    {course.badge}
                  </Badge>
                </div>

                {/* Course Title */}
                <h3 className="text-xl font-bold text-[#0A5F42] group-hover:text-[#008102] transition-colors">
                  {course.title}
                </h3>

                {/* Course Metadata (Level & Proposed Duration) */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A5E52] pb-3 border-b border-[#DCE6D8]">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#68912B]" />
                    <span>{course.level}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#68912B]" />
                    <span>{course.duration}</span>
                  </div>
                </div>

                {/* Description */}
                <p className="text-sm text-[#1C2921]/80 leading-relaxed">
                  {course.description}
                </p>

                {/* Curriculum Highlights */}
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0A5F42]">
                    مفردات المنهاج / نصابی خاکہ:
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#1C2921]">
                    {course.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#008102] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Card Footer with Status Note and Action */}
              <div className="pt-6 mt-6 border-t border-[#DCE6D8] space-y-3">
                <p className="text-xs text-amber-900 bg-amber-50/70 p-2 rounded border border-amber-200/60 text-center font-medium">
                  {course.statusNotice}
                </p>

                <Button
                  variant="outline"
                  size="md"
                  href={`https://wa.me/?text=Inquiry%20regarding%20course:%20${encodeURIComponent(course.title)}`}
                  external
                  className="w-full justify-center"
                  icon={<BookOpen className="w-4 h-4" />}
                >
                  {dict.coursesSection.viewDetailsBtn}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
