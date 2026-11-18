"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../../../lib/auth-context";
import { siteConfig } from "../../../../lib/config";
import { Locale } from "../../../../lib/types";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  ArrowLeft,
  GraduationCap,
  Sparkles,
  Loader2,
  AlertCircle,
  MessageCircle,
} from "lucide-react";
import { Button } from "../../../../components/ui/Button";

interface EnrolledCourse {
  enrollment_id: string;
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  level: string;
  unlock_mode: string;
  status: string;
  expires_at: string | null;
  is_expired: boolean;
  total_lessons: number;
  completed_lessons: number;
  completion_percentage: number;
  enrolled_at: string | null;
}

export default function StudentDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user } = useAuth();

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  useEffect(() => {
    async function loadEnrolledCourses() {
      try {
        const res = await fetch(`${siteConfig.apiBaseUrl}/api/v1/lms/student/enrolled-courses`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setCourses(data);
        } else {
          setError("Failed to load enrolled courses.");
        }
      } catch {
        setError("Network connection error. Could not retrieve courses.");
      } finally {
        setIsLoading(false);
      }
    }
    loadEnrolledCourses();
  }, []);

  const t = {
    ur: {
      welcome: "خوش آمدید",
      dashboardSubtitle: "آپ کے فعال کورسز اور تعلیمی پیش رفت کی تفصیلات۔",
      enrolledBadge: "باقاعدہ داخلہ شدہ",
      statEnrolled: "فعال کورسز",
      statCompleted: "مکمل شدہ اسباق",
      statProgress: "مجموعی پیش رفت",
      continueLearning: "سبق جاری رکھیں",
      lifetimeAccess: "تاحیات رسائی",
      accessValidUntil: "رسائی کی میعاد:",
      expired: "میعاد ختم ہو چکی ہے",
      emptyTitle: "کوئی فعال کورس موجود نہیں",
      emptyDesc: "آپ فی الوقت اکیڈمی کے کسی باضابطہ کورس میں داخل نہیں ہیں۔ کورسز کا نصاب دیکھیں یا داخلہ کے لیے رہنمائی حاصل کریں۔",
      browseCourses: "مجوزہ کورسز دیکھیں",
      contactAdmissions: "داخلہ کے لیے رابطہ کریں",
      lessonsCompleted: "اسباق مکمل",
      sequentialMode: "مرحلہ وار تدریس",
      flexibleMode: "لچکدار رسائی",
    },
    ar: {
      welcome: "مرحبًا بك",
      dashboardSubtitle: "نظرة عامة على دوراتك المسجلة وتقدمك الدراسي.",
      enrolledBadge: "طالب مسجل",
      statEnrolled: "الدورات النشطة",
      statCompleted: "الدروس المكتملة",
      statProgress: "التقدم الإجمالي",
      continueLearning: "متابعة التعلم",
      lifetimeAccess: "وصول غير محدود",
      accessValidUntil: "صلاحية الوصول حتى:",
      expired: "انتهت الصلاحية",
      emptyTitle: "لا توجد دورات مسجلة حاليًا",
      emptyDesc: "أنت لست مسجلاً في أي دورة تعليمية حالياً. يمكنك تصفح الدورات المتاحة أو التواصل بخصوص القبول والتسجيل.",
      browseCourses: "تصفح الدورات",
      contactAdmissions: "تواصل مع شؤون القبول",
      lessonsCompleted: "دروس مكتملة",
      sequentialMode: "تسلسل دراسي",
      flexibleMode: "وصول مرن",
    },
    en: {
      welcome: "Welcome back",
      dashboardSubtitle: "Track your enrolled courses, lesson progress, and academic milestones.",
      enrolledBadge: "Active Student",
      statEnrolled: "Enrolled Courses",
      statCompleted: "Completed Lessons",
      statProgress: "Overall Progress",
      continueLearning: "Continue Learning",
      lifetimeAccess: "Lifetime Access",
      accessValidUntil: "Access valid until:",
      expired: "Access Expired",
      emptyTitle: "No Enrolled Courses Found",
      emptyDesc: "You are not currently enrolled in any active cohorts. Explore available curriculum offerings or consult our academic admissions office.",
      browseCourses: "Explore Curriculum",
      contactAdmissions: "Admissions Inquiry",
      lessonsCompleted: "lessons completed",
      sequentialMode: "Sequential Unlocking",
      flexibleMode: "Flexible Access",
    },
  }[locale];

  // Calculate stats from real backend data (zero fabrication)
  const totalCourses = courses.length;
  const totalCompletedLessons = courses.reduce((acc, c) => acc + c.completed_lessons, 0);
  const totalLessons = courses.reduce((acc, c) => acc + c.total_lessons, 0);
  const overallPercentage = totalLessons > 0 ? Math.round((totalCompletedLessons / totalLessons) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#0A5F42] to-[#074631] text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span>{t.enrolledBadge}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.welcome}، {user?.full_name || user?.email}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl">
            {t.dashboardSubtitle}
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
          <GraduationCap className="w-8 h-8 text-white" />
        </div>
      </div>

      {/* Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[#1C2921]">{totalCourses}</div>
            <div className="text-xs font-semibold text-[#4A5E52]">{t.statEnrolled}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[#1C2921]">{totalCompletedLessons}</div>
            <div className="text-xs font-semibold text-[#4A5E52]">{t.statCompleted}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[#1C2921]">{overallPercentage}%</div>
            <div className="text-xs font-semibold text-[#4A5E52]">{t.statProgress}</div>
          </div>
        </div>
      </div>

      {/* Course List Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#1C2921] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#0A5F42]" />
          <span>{t.statEnrolled}</span>
        </h2>

        {isLoading ? (
          <div className="p-12 rounded-2xl bg-white border border-[#DCE6D8] flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin" />
            <p className="text-xs text-[#4A5E52]">Loading courses...</p>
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
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href={`/${locale}/courses`}
                className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs font-semibold hover:bg-[#074631] transition-colors"
              >
                {t.browseCourses}
              </Link>
              <Button
                variant="whatsapp"
                size="sm"
                href="https://wa.me/?text=Inquiry%20regarding%20course%20enrollment"
                external
                icon={<MessageCircle className="w-4 h-4" />}
                className="w-full sm:w-auto justify-center text-xs"
              >
                {t.contactAdmissions}
              </Button>
            </div>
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

              return (
                <div
                  key={course.enrollment_id}
                  className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8]">
                        {course.level}
                      </span>
                      <span className="text-[11px] font-medium text-[#4A5E52]">
                        {course.unlock_mode === "SEQUENTIAL" ? t.sequentialMode : t.flexibleMode}
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-[#0A5F42] leading-snug">
                      {courseTitle}
                    </h3>

                    {/* Progress Bar */}
                    <div className="space-y-1.5 pt-2">
                      <div className="flex justify-between text-xs font-medium text-[#4A5E52]">
                        <span>
                          {course.completed_lessons} / {course.total_lessons} {t.lessonsCompleted}
                        </span>
                        <span className="font-bold text-[#0A5F42]">
                          {course.completion_percentage}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#EAF2E7] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-linear-to-r from-[#0A5F42] to-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, course.completion_percentage)}%` }}
                        />
                      </div>
                    </div>

                    {/* Validity Badge */}
                    <div className="text-[11px] text-[#4A5E52] pt-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#4A5E52]/70 shrink-0" />
                      <span>
                        {course.expires_at ? (
                          course.is_expired ? (
                            <span className="text-red-600 font-semibold">{t.expired}</span>
                          ) : (
                            `${t.accessValidUntil} ${new Date(course.expires_at).toLocaleDateString()}`
                          )
                        ) : (
                          t.lifetimeAccess
                        )}
                      </span>
                    </div>
                  </div>

                  <div>
                    <Link
                      href={`/${locale}/classroom/${course.course_id}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs sm:text-sm font-semibold hover:bg-[#074631] transition-colors shadow-xs"
                    >
                      <span>{t.continueLearning}</span>
                      <ArrowIcon className="w-4 h-4" />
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
