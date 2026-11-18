"use client";

import React from "react";
import Link from "next/link";
import { Locale } from "../../lib/types";
import { ArrowLeft, ArrowRight, Menu, GraduationCap, CheckCircle2 } from "lucide-react";

interface ClassroomHeaderProps {
  locale: Locale;
  courseTitle: string;
  courseSlug: string;
  completedLessons: number;
  totalLessons: number;
  completionPercentage: number;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
}

export function ClassroomHeader({
  locale,
  courseTitle,
  completedLessons,
  totalLessons,
  completionPercentage,
  onToggleSidebar,
}: ClassroomHeaderProps) {
  const isRtl = locale === "ur" || locale === "ar";
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const t = {
    ur: {
      portalBack: "پورٹل پر واپس جائیں",
      progressLabel: "تعلیمی پیش رفت:",
      completedBadge: "مکمل",
      curriculumToggle: "فہرستِ اسباق",
    },
    ar: {
      portalBack: "العودة إلى البوابة",
      progressLabel: "التقدم الدراسي:",
      completedBadge: "مكتمل",
      curriculumToggle: "منهج الدورة",
    },
    en: {
      portalBack: "Back to Portal",
      progressLabel: "Course Progress:",
      completedBadge: "Completed",
      curriculumToggle: "Curriculum",
    },
  }[locale];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DCE6D8] shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Back button & Course Title */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Link
            href={`/${locale}/portal/student`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors shrink-0"
            title={t.portalBack}
          >
            <BackIcon className="w-4 h-4" />
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="w-5 h-5 text-[#0A5F42] shrink-0 hidden sm:block" />
            <h1 className="text-sm sm:text-base font-extrabold text-[#1C2921] truncate">
              {courseTitle}
            </h1>
          </div>
        </div>

        {/* Right: Progress & Mobile Drawer Toggle */}
        <div className="flex items-center gap-4 shrink-0">
          {/* Progress Widget (Desktop/Tablet) */}
          {totalLessons > 0 && (
            <div className="hidden md:flex items-center gap-3 bg-[#F7FAF5] px-3.5 py-1.5 rounded-full border border-[#DCE6D8]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0A5F42]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {completedLessons}/{totalLessons} {t.completedBadge}
                </span>
                <span className="text-[#4A5E52] font-normal">
                  ({completionPercentage}%)
                </span>
              </div>
              <div className="w-24 h-2 bg-[#DCE6D8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-linear-to-r from-[#0A5F42] to-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, completionPercentage)}%` }}
                />
              </div>
            </div>
          )}

          {/* Mobile Sidebar Toggle Button */}
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2E7] text-[#0A5F42] font-semibold text-xs hover:bg-[#DCE6D8] transition-colors border border-[#DCE6D8]"
            aria-label={t.curriculumToggle}
          >
            <Menu className="w-4 h-4" />
            <span className="hidden xs:inline">{t.curriculumToggle}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
