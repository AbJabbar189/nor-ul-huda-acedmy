"use client";

import React from "react";
import { Locale } from "../../lib/types";
import { CurriculumLesson } from "./ClassroomSidebar";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Loader2,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";

interface LessonNavigationFooterProps {
  locale: Locale;
  currentLesson: CurriculumLesson;
  previousLesson: CurriculumLesson | null;
  nextLesson: CurriculumLesson | null;
  canComplete: boolean;
  isCompleted: boolean;
  isCompleting: boolean;
  onMarkComplete: () => void;
  onNavigateLesson: (lesson: CurriculumLesson) => void;
  onLockedNextClicked: (lesson: CurriculumLesson) => void;
}

export function LessonNavigationFooter({
  locale,
  currentLesson,
  previousLesson,
  nextLesson,
  canComplete,
  isCompleted,
  isCompleting,
  onMarkComplete,
  onNavigateLesson,
  onLockedNextClicked,
}: LessonNavigationFooterProps) {
  const isRtl = locale === "ur" || locale === "ar";
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  const t = {
    ur: {
      previous: "پچھلا سبق",
      next: "اگلا سبق",
      markComplete: "مکمل نشان زد کریں",
      completed: "سبق مکمل ہو چکا ہے ✓",
      completing: "توثیق جاری...",
      watchRequirementHint: "تکمیل کے لیے 80% ویڈیو دیکھنا لازمی ہے",
      lockedNextHint: "پہلے موجودہ سبق مکمل کریں",
    },
    ar: {
      previous: "الدرس السابق",
      next: "الدرس التالي",
      markComplete: "تأكيد اكتمال الدرس",
      completed: "تم إكمال الدرس ✓",
      completing: "جاري التحقق...",
      watchRequirementHint: "يجب مشاهدة 80% من الفيديو لإتمام الدرس",
      lockedNextHint: "أكمل الدرس الحالي أولاً لفتح التالي",
    },
    en: {
      previous: "Previous Lesson",
      next: "Next Lesson",
      markComplete: "Mark as Completed",
      completed: "Lesson Completed ✓",
      completing: "Verifying...",
      watchRequirementHint: "Requires at least 80% watch time to complete",
      lockedNextHint: "Complete current lesson first to unlock",
    },
  }[locale];

  return (
    <footer className="mt-8 pt-6 pb-12 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* 1. Previous Lesson Button */}
      <div className="w-full sm:w-auto">
        {previousLesson ? (
          <button
            type="button"
            onClick={() => onNavigateLesson(previousLesson)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#DCE6D8] text-xs font-semibold text-[#1C2921] hover:bg-[#F7FAF5] transition-colors shadow-2xs"
          >
            <PrevIcon className="w-4 h-4 text-[#0A5F42]" />
            <span>{t.previous}</span>
          </button>
        ) : (
          <div className="hidden sm:block w-28" />
        )}
      </div>

      {/* 2. Center: Mark as Completed Button */}
      <div className="w-full sm:w-auto flex flex-col items-center gap-1.5">
        {isCompleted ? (
          <div className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{t.completed}</span>
          </div>
        ) : (
          <div className="w-full sm:w-auto flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onMarkComplete}
              disabled={!canComplete || isCompleting}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                canComplete && !isCompleting
                  ? "bg-[#0A5F42] hover:bg-[#074631] text-white cursor-pointer"
                  : "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed opacity-75"
              }`}
            >
              {isCompleting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>{t.completing}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.markComplete}</span>
                </>
              )}
            </button>
            {!canComplete && (
              <span className="text-[10px] text-[#4A5E52] text-center font-medium">
                {t.watchRequirementHint}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Next Lesson Button */}
      <div className="w-full sm:w-auto">
        {nextLesson ? (
          <button
            type="button"
            onClick={() => {
              if (nextLesson.is_unlocked) {
                onNavigateLesson(nextLesson);
              } else {
                onLockedNextClicked(nextLesson);
              }
            }}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors shadow-2xs border ${
              nextLesson.is_unlocked
                ? "bg-[#0A5F42] hover:bg-[#074631] text-white border-transparent"
                : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200/80"
            }`}
          >
            <span>{t.next}</span>
            {nextLesson.is_unlocked ? (
              <NextIcon className="w-4 h-4" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>
        ) : (
          <div className="hidden sm:block w-28" />
        )}
      </div>
    </footer>
  );
}
