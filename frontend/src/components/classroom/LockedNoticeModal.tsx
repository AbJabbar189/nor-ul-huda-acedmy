"use client";

import React from "react";
import Link from "next/link";
import { Locale } from "../../lib/types";
import { CurriculumLesson } from "./ClassroomSidebar";
import { Lock, X, ArrowRight, ArrowLeft, ShieldAlert, Sparkles, BookOpen } from "lucide-react";
import { Button } from "../ui/Button";

interface LockedNoticeModalProps {
  locale: Locale;
  lesson: CurriculumLesson | null;
  courseSlug: string;
  isEnrolled: boolean;
  isExpired: boolean;
  onClose: () => void;
}

export function LockedNoticeModal({
  locale,
  lesson,
  courseSlug,
  isEnrolled,
  isExpired,
  onClose,
}: LockedNoticeModalProps) {
  if (!lesson) return null;

  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = {
    ur: {
      title: "یہ سبق مقفل ہے",
      sequentialNotice:
        "اس کورس کا تدریسی طریقہ کار 'مرحلہ وار' (SEQUENTIAL) ہے۔ اس سبق تک رسائی کے لیے ضروری ہے کہ آپ پہلے اس سے پچھلا سبق مکمل کریں۔",
      enrollmentNotice:
        "یہ سبق اکیڈمی کے باضابطہ داخلہ شدہ طلبہ کے لیے مخصوص ہے۔ مکمل کورس میں داخلہ لے کر تمام اسباق تک رسائی حاصل کریں۔",
      expiredNotice:
        "آپ کی کورس رسائی کی مدت ختم ہو چکی ہے۔ نئے تعلیمی سیشن کے لیے اپنی رسائی کی تجدید کروائیں۔",
      closeBtn: "سمجھ آ گئی",
      enrollBtn: "کورس کی تفصیلات دیکھیں",
      contactAdmissions: "داخلہ کے لیے رابطہ کریں",
    },
    ar: {
      title: "هذا الدرس مغلق حالياً",
      sequentialNotice:
        "نظام هذه الدورة تسلسلي. يرجى إتمام الدرس السابق أولاً لتتمكن من فتح هذا الدرس والوصول إلى محتواه.",
      enrollmentNotice:
        "هذا الدرس مخصص للطلاب المسجلين رسمياً في الأكاديمية. يرجى التسجيل في الدورة للوصول إلى كافة الدروس والمرفقات.",
      expiredNotice:
        "انتهت صلاحية تسجيلك في هذه الدورة. يرجى التواصل لتجديد الاشتراك.",
      closeBtn: "حسنًا، فهمت",
      enrollBtn: "عرض تفاصيل الدورة",
      contactAdmissions: "تواصل مع شؤون القبول",
    },
    en: {
      title: "Lesson Locked",
      sequentialNotice:
        "This course follows a Sequential progression model. You must complete the preceding lesson on the server before this lesson becomes available.",
      enrollmentNotice:
        "This lesson is reserved for officially enrolled students. Enroll in the cohort to unlock full curriculum access.",
      expiredNotice:
        "Your course access period has concluded. Please contact our admissions team to renew your enrollment.",
      closeBtn: "Understood",
      enrollBtn: "View Course Details",
      contactAdmissions: "Contact Admissions",
    },
  }[locale];

  let explanation = t.sequentialNotice;
  if (isExpired) {
    explanation = t.expiredNotice;
  } else if (!isEnrolled) {
    explanation = t.enrollmentNotice;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#DCE6D8] z-10 space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <Lock className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#4A5E52] hover:bg-[#F7FAF5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-base sm:text-lg font-extrabold text-[#1C2921]">
            {t.title}
          </h3>
          <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
            {explanation}
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-[#1C2921] transition-colors"
          >
            {t.closeBtn}
          </button>

          {!isEnrolled && (
            <Link
              href={`/${locale}/courses/${courseSlug}`}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-xs font-semibold text-white transition-colors shadow-xs"
            >
              <span>{t.enrollBtn}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
