import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Dictionary, Locale } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import {
  BookOpen,
  Clock,
  Layers,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  GraduationCap,
} from "lucide-react";

interface CoursesSectionProps {
  dict: Dictionary;
  locale: Locale;
}

export const CoursesSection: React.FC<CoursesSectionProps> = ({ dict, locale }) => {
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const catalogLabels = {
    ur: {
      browseAllBtn: "تمام تعلیمی پروگرامز و کورسز دیکھیں",
      browseSubtitle: "آن لائن تدریس، لچکدار اوقات اور باضابطہ اسناد",
    },
    ar: {
      browseAllBtn: "تصفح جميع البرامج والمقررات الدراسية",
      browseSubtitle: "تعليم عبر الإنترنت، أوقات مرنة وشهادات معتمدة",
    },
    en: {
      browseAllBtn: "Browse All Educational Programs & Courses",
      browseSubtitle: "Online learning, flexible scheduling, and verified certificates",
    },
  }[locale];

  return (
    <section id="courses" className="py-16 md:py-24 bg-white border-b border-[#DCE6D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
          <div className="flex justify-center pb-1">
            <Badge variant="olive" size="md">
              {dict.coursesSection.badge}
            </Badge>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42] leading-tight py-2">
            {dict.coursesSection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed pt-1">
            {dict.coursesSection.description}
          </p>
        </div>

        {/* Clean Single Demo Course Card */}
        <div className="max-w-xl mx-auto">
          {dict.coursesSection.courses.slice(0, 1).map((course) => (
            <div
              key={course.id}
              className="card-zoom flex flex-col justify-between rounded-3xl border border-[#DCE6D8] bg-white shadow-lg shadow-[#0A5F42]/8 overflow-hidden group relative"
            >
              <div className="relative h-44 w-full overflow-hidden bg-[#063A28]">
                <Image
                  src="/brand/course-cover.jpg"
                  alt={course.title}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#063A28]/70 via-transparent to-transparent" />
                <div className="absolute bottom-3 start-4">
                  <Badge variant="leaf" size="sm">
                    {course.category}
                  </Badge>
                </div>
              </div>
              <div className="p-7 sm:p-8 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl sm:text-2xl font-bold text-[#0A5F42] group-hover:text-[#008102] transition-colors">
                    <Link href={`/${locale}/courses/${course.slug}`}>
                      {course.title}
                    </Link>
                  </h3>
                  <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] border border-[#68912B]/20 flex items-center justify-center text-[#0A5F42] shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                </div>

                <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed">
                  {course.description}
                </p>

                <div className="pt-5 border-t border-[#DCE6D8]">
                  <Button
                    variant="primary"
                    size="md"
                    href={`/${locale}/courses/${course.slug}`}
                    className="w-full justify-center shadow-sm"
                    icon={<ArrowIcon className="w-4 h-4 rtl:rotate-0" />}
                  >
                    {dict.coursesSection.viewDetailsBtn}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Catalog Navigation CTA Bar */}
        <div className="mt-14 p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#EAF2E7] via-[#F1F6EE] to-[#EAF2E7] border border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-start">
          <div className="space-y-1">
            <h3 className="font-extrabold text-lg text-[#0A5F42] flex items-center justify-center sm:justify-start gap-2">
              <GraduationCap className="w-5 h-5 text-[#68912B]" />
              <span>{catalogLabels.browseAllBtn}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#4A5E52]">
              {catalogLabels.browseSubtitle}
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            href={`/${locale}/courses`}
            icon={<ArrowIcon className="w-4 h-4 rtl:rotate-0" />}
            className="shrink-0"
          >
            {dict.nav.courses}
          </Button>
        </div>
      </div>
    </section>
  );
};
