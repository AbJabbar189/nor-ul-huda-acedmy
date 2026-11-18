"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../../../lib/auth-context";
import { siteConfig } from "../../../../lib/config";
import { Locale } from "../../../../lib/types";
import {
  BookOpen,
  Users,
  Layers,
  FileText,
  Sparkles,
  Loader2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

interface AssignedCourse {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  status: string;
  level: string;
  unlock_mode: string;
  total_modules: number;
  total_lessons: number;
  active_students: number;
}

export default function TeacherDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user } = useAuth();

  const [courses, setCourses] = useState<AssignedCourse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const isRtl = locale === "ur" || locale === "ar";

  useEffect(() => {
    async function loadAssignedCourses() {
      try {
        const res = await fetch(`${siteConfig.apiBaseUrl}/api/v1/lms/admin/assigned-courses`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setCourses(data);
        } else {
          setError("Failed to load assigned courses.");
        }
      } catch {
        setError("Network connection error. Could not retrieve faculty courses.");
      } finally {
        setIsLoading(false);
      }
    }
    loadAssignedCourses();
  }, []);

  const t = {
    ur: {
      welcome: "محترم استاد",
      dashboardSubtitle: "آپ کے نامزد کردہ تدریسی کورسز، ماڈیولز، اور داخلہ شدہ طلبہ کی تفصیلات۔",
      facultyBadge: "ہیئتِ تدریسیہ",
      statCourses: "نامزد کورسز",
      statModules: "کل ماڈیولز",
      statLessons: "کل اسباق",
      statStudents: "فعال طلبہ",
      emptyTitle: "کوئی نامزد کورس موجود نہیں",
      emptyDesc: "فی الوقت اکیڈمی کی جانب سے آپ کے پروفائل پر کوئی کورس تفویض نہیں کیا گیا۔ کورس الاٹمنٹ کے لیے اکیڈمک ایڈمنسٹریشن سے رجوع فرمائیں۔",
      viewCurriculum: "نصاب کا جائزہ لیں",
      statusPublished: "شائع شدہ",
      statusDraft: "مسودہ",
      statusUnpublished: "غیر شائع شدہ",
      statusArchived: "محفوظ شدہ",
      sequentialMode: "مرحلہ وار تدریس",
      flexibleMode: "لچکدار رسائی",
    },
    ar: {
      welcome: "أستاذنا الفاضل",
      dashboardSubtitle: "تفاصيل الدورات المكلفة والوحدات والدروس والطلاب المسجلين.",
      facultyBadge: "هيئة التدريس",
      statCourses: "الدورات المكلفة",
      statModules: "الوحدات الدراسية",
      statLessons: "إجمالي الدروس",
      statStudents: "الطلاب المسجلون",
      emptyTitle: "لا توجد دورات مكلفة حالياً",
      emptyDesc: "لم يتم تكليف أي دورة دراسية لحسابكم في الوقت الحالي. يرجى مراجعة الإدارة الأكاديمية للاستفسار.",
      viewCurriculum: "معاينة المنهج",
      statusPublished: "منشور",
      statusDraft: "مسودة",
      statusUnpublished: "غير منشور",
      statusArchived: "مؤرشف",
      sequentialMode: "تسلسل دراسي",
      flexibleMode: "وصول مرن",
    },
    en: {
      welcome: "Respected Faculty Member",
      dashboardSubtitle: "Overview of your assigned courses, curriculum modules, and enrolled students.",
      facultyBadge: "Academic Faculty",
      statCourses: "Assigned Courses",
      statModules: "Curriculum Modules",
      statLessons: "Total Lessons",
      statStudents: "Active Enrolled Students",
      emptyTitle: "No Courses Assigned Yet",
      emptyDesc: "No academic courses are currently mapped to your instructor account. Please consult the Academic Administration for course scheduling.",
      viewCurriculum: "View Curriculum",
      statusPublished: "Published",
      statusDraft: "Draft",
      statusUnpublished: "Unpublished",
      statusArchived: "Archived",
      sequentialMode: "Sequential Unlocking",
      flexibleMode: "Flexible Access",
    },
  }[locale];

  // Aggregated real database metrics (zero fabrication)
  const totalCourses = courses.length;
  const totalModules = courses.reduce((acc, c) => acc + c.total_modules, 0);
  const totalLessons = courses.reduce((acc, c) => acc + c.total_lessons, 0);
  const totalActiveStudents = courses.reduce((acc, c) => acc + c.active_students, 0);

  return (
    <div className="space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#074631] to-[#0A5F42] text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span>{t.facultyBadge}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.welcome}، {user?.full_name || user?.email}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl">
            {t.dashboardSubtitle}
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-8 h-8 text-white" />
        </div>
      </div>

      {/* Summary Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#1C2921]">{totalCourses}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statCourses}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#1C2921]">{totalModules}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statModules}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#1C2921]">{totalLessons}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statLessons}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-[#1C2921]">{totalActiveStudents}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statStudents}</div>
          </div>
        </div>
      </div>

      {/* Assigned Course List Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#1C2921] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#0A5F42]" />
          <span>{t.statCourses}</span>
        </h2>

        {isLoading ? (
          <div className="p-12 rounded-2xl bg-white border border-[#DCE6D8] flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin" />
            <p className="text-xs text-[#4A5E52]">Loading faculty courses...</p>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : courses.length === 0 ? (
          /* Empty State — Zero Fabrication */
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-4 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#EAF2E7] text-[#0A5F42] mx-auto flex items-center justify-center">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-[#1C2921]">{t.emptyTitle}</h3>
            <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
              {t.emptyDesc}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {courses.map((course) => {
              const courseTitle =
                locale === "ur"
                  ? course.title_ur
                  : locale === "ar"
                  ? course.title_ar
                  : course.title_en;

              const isPublished = course.status === "PUBLISHED";

              return (
                <div
                  key={course.course_id}
                  className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isPublished
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {isPublished ? t.statusPublished : t.statusDraft}
                      </span>
                      <span className="text-[11px] font-medium text-[#4A5E52]">
                        {course.unlock_mode === "SEQUENTIAL" ? t.sequentialMode : t.flexibleMode}
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-[#0A5F42] leading-snug">
                      {courseTitle}
                    </h3>

                    {/* Breakdown Metrics */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE6D8] text-center">
                      <div className="p-2 rounded-xl bg-[#F6F9F5]">
                        <div className="text-base font-black text-[#1C2921]">{course.total_modules}</div>
                        <div className="text-[10px] text-[#4A5E52]">{t.statModules}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-[#F6F9F5]">
                        <div className="text-base font-black text-[#1C2921]">{course.total_lessons}</div>
                        <div className="text-[10px] text-[#4A5E52]">{t.statLessons}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-[#F6F9F5]">
                        <div className="text-base font-black text-[#0A5F42]">{course.active_students}</div>
                        <div className="text-[10px] text-[#4A5E52]">{t.statStudents}</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Link
                      href={`/${locale}/courses/${course.slug}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6F9F5] hover:bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8] text-xs sm:text-sm font-semibold transition-colors"
                    >
                      <span>{t.viewCurriculum}</span>
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
