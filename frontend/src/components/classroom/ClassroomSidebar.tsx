"use client";

import React from "react";
import { Locale } from "../../lib/types";
import {
  PlayCircle,
  FileText,
  Layers,
  Download,
  CheckCircle2,
  Lock,
  X,
  Sparkles,
  Clock,
  Paperclip,
} from "lucide-react";

export interface CurriculumLesson {
  id: string;
  order_index: number;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY";
  is_free_preview: boolean;
  duration_seconds: number | null;
  is_unlocked: boolean;
  is_completed: boolean;
  resource_count: number;
}

export interface CurriculumModule {
  id: string;
  order_index: number;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lessons: CurriculumLesson[];
}

interface ClassroomSidebarProps {
  locale: Locale;
  modules: CurriculumModule[];
  currentLessonId: string | null;
  onSelectLesson: (lesson: CurriculumLesson) => void;
  onLockedLessonClicked: (lesson: CurriculumLesson) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isEnrolled: boolean;
}

export function ClassroomSidebar({
  locale,
  modules,
  currentLessonId,
  onSelectLesson,
  onLockedLessonClicked,
  isOpenMobile,
  onCloseMobile,
  isEnrolled,
}: ClassroomSidebarProps) {
  const t = {
    ur: {
      curriculumTitle: "نصاب و اسباق",
      closeSidebar: "بند کریں",
      freePreviewBadge: "مفت نمائش",
      lockedBadge: "مقفل",
      minUnit: "منٹ",
      resourcesCount: "وسائل",
      completed: "مکمل",
      visitorNotice: "مفت نمائش دستیاب ہے۔ مکمل کورس کے لیے داخلہ ضروری ہے۔",
    },
    ar: {
      curriculumTitle: "المنهج والدروس",
      closeSidebar: "إغلاق",
      freePreviewBadge: "معاينة مجانية",
      lockedBadge: "مغلق",
      minUnit: "دقيقة",
      resourcesCount: "ملفات",
      completed: "مكتمل",
      visitorNotice: "معاينة مجانية متاحة. يتطلب الوصول الكامل التسجيل في الدورة.",
    },
    en: {
      curriculumTitle: "Course Curriculum",
      closeSidebar: "Close",
      freePreviewBadge: "Free Preview",
      lockedBadge: "Locked",
      minUnit: "min",
      resourcesCount: "files",
      completed: "Done",
      visitorNotice: "Free preview active. Full curriculum requires verified enrollment.",
    },
  }[locale];

  const getLessonTitle = (lesson: CurriculumLesson) => {
    if (locale === "ur") return lesson.title_ur || lesson.title_en || lesson.title_ar;
    if (locale === "ar") return lesson.title_ar || lesson.title_en || lesson.title_ur;
    return lesson.title_en || lesson.title_ur || lesson.title_ar;
  };

  const getModuleTitle = (mod: CurriculumModule) => {
    if (locale === "ur") return mod.title_ur || mod.title_en || mod.title_ar;
    if (locale === "ar") return mod.title_ar || mod.title_en || mod.title_ur;
    return mod.title_en || mod.title_ur || mod.title_ar;
  };

  const getLessonIcon = (type: string, isUnlocked: boolean, isCompleted: boolean) => {
    if (isCompleted) {
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    if (!isUnlocked) {
      return <Lock className="w-4 h-4 text-gray-400 shrink-0" />;
    }
    switch (type) {
      case "VIDEO":
        return <PlayCircle className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "TEXT":
        return <FileText className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "HYBRID":
        return <Layers className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "RESOURCE_ONLY":
        return <Download className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      default:
        return <PlayCircle className="w-4 h-4 text-[#0A5F42] shrink-0" />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-[#DCE6D8] flex items-center justify-between bg-[#F7FAF5]">
        <h2 className="text-sm font-extrabold text-[#0A5F42]">
          {t.curriculumTitle}
        </h2>
        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#4A5E52] hover:bg-[#EAF2E7] transition-colors"
          aria-label={t.closeSidebar}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!isEnrolled && (
        <div className="p-3 bg-[#EAF2E7] border-b border-[#DCE6D8] text-[11px] text-[#0A5F42] flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#0A5F42]" />
          <span>{t.visitorNotice}</span>
        </div>
      )}

      {/* Module & Lesson Accordion / Tree */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {modules.map((mod, modIdx) => (
          <div key={mod.id} className="space-y-1.5">
            {/* Module Header */}
            <div className="px-2 py-1 text-xs font-bold text-[#4A5E52] uppercase tracking-wider flex items-center justify-between">
              <span className="truncate">{getModuleTitle(mod)}</span>
              <span className="text-[10px] font-normal text-gray-500 shrink-0">
                {mod.lessons.length}
              </span>
            </div>

            {/* Lesson Items */}
            <div className="space-y-1">
              {mod.lessons.map((lesson) => {
                const isActive = lesson.id === currentLessonId;
                const isUnlocked = lesson.is_unlocked;
                const durationMinutes = lesson.duration_seconds
                  ? Math.ceil(lesson.duration_seconds / 60)
                  : null;

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      if (isUnlocked) {
                        onSelectLesson(lesson);
                        onCloseMobile();
                      } else {
                        onLockedLessonClicked(lesson);
                      }
                    }}
                    className={`w-full text-start p-2.5 rounded-xl transition-all flex items-start justify-between gap-2.5 border ${
                      isActive
                        ? "bg-[#EAF2E7] border-[#0A5F42] text-[#0A5F42] shadow-xs"
                        : isUnlocked
                        ? "bg-white hover:bg-[#F7FAF5] border-transparent text-[#1C2921]"
                        : "bg-gray-50 border-transparent text-gray-400 cursor-not-allowed opacity-75"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5">
                        {getLessonIcon(lesson.lesson_type, isUnlocked, lesson.is_completed)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className={`text-xs font-semibold leading-snug truncate ${
                              isActive ? "text-[#0A5F42]" : ""
                            }`}
                          >
                            {getLessonTitle(lesson)}
                          </p>
                          {lesson.is_free_preview && (
                            <span className="inline-block px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                              {t.freePreviewBadge}
                            </span>
                          )}
                        </div>

                        {/* Meta info: duration & resources */}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-[#4A5E52]">
                          {durationMinutes !== null && durationMinutes > 0 && (
                            <span className="flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              {durationMinutes} {t.minUnit}
                            </span>
                          )}
                          {lesson.resource_count > 0 && (
                            <span className="flex items-center gap-0.5">
                              <Paperclip className="w-2.5 h-2.5" />
                              {lesson.resource_count} {t.resourcesCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right status icon/badge */}
                    <div className="shrink-0 self-center">
                      {!isUnlocked && (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-medium bg-gray-200 text-gray-600">
                          {t.lockedBadge}
                        </span>
                      )}
                      {lesson.is_completed && (
                        <span className="text-[10px] font-bold text-emerald-700">
                          {t.completed}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-80 shrink-0 border-e border-[#DCE6D8] h-[calc(100vh-4rem)] sticky top-16 overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Backdrop & Drawer */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer Panel */}
          <div className="relative w-80 max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
