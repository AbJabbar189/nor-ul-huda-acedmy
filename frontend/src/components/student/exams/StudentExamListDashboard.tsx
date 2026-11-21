"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import {
  ClipboardCheck,
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Loader2,
  CheckCircle2,
  PlayCircle,
  Calendar,
  X,
  FileText,
  RotateCcw,
} from "lucide-react";

export interface StudentExamSummary {
  id: string;
  title: string;
  description?: string | null;
  course_id: string;
  course_title?: string;
  module_id?: string | null;
  lesson_id?: string | null;
  duration_minutes: number;
  total_marks: number;
  passing_percentage: number;
  attempt_limit: number;
  start_at?: string | null;
  end_at?: string | null;
  questions_count: number;
  created_at: string;
  // Computed & fetched client state
  activeAttemptId?: string | null;
  attemptsCount?: number;
  lastAttemptStatus?: string | null;
}

interface EnrolledCourse {
  course_id: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  status: string;
}

interface StudentExamListDashboardProps {
  locale: Locale;
}

export default function StudentExamListDashboard({ locale }: StudentExamListDashboardProps) {
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = {
    ur: {
      pageTitle: "میرے امتحانات (My Examinations)",
      pageSubtitle: "آپ کے تفویض کردہ کورسز کے امتحانات، کوئزز اور جانچ پڑتال کے پرچے۔",
      statAvailable: "دستیاب امتحانات",
      statActive: "جاری امتحانات (In Progress)",
      statSubmitted: "جمع شدہ امتحانات",
      filterAllCourses: "تمام کورسز",
      filterAllStatus: "تمام صورتیں",
      filterAvailable: "دستیاب (Available)",
      filterActive: "جاری (Active)",
      filterSubmitted: "جمع شدہ (Submitted)",
      filterUpcoming: "آئندہ (Upcoming)",
      emptyTitle: "کوئی امتحان دستیاب نہیں",
      emptyDesc: "فی الوقت آپ کے کورسز میں کوئی فعال امتحانی پرچہ موجود نہیں ہے۔ کورس کے اسباق مکمل ہونے پر امتحانات دستیاب ہوں گے۔",
      browseCourses: "کورسز دیکھیں",
      startExamBtn: "ہدایات اور آغاز",
      resumeExamBtn: "امتحان جاری رکھیں",
      viewStatusBtn: "صورتحال دیکھیں",
      badgeActive: "امتحان جاری ہے",
      badgeAvailable: "دستیاب",
      badgeUpcoming: "آئندہ",
      badgeSubmitted: "جمع شدہ",
      badgeLimitReached: "مواقع ختم",
      duration: "دورانیہ:",
      minutesSuffix: "منٹ",
      totalMarks: "کل نمبرات:",
      passingRate: "کامیابی شرح:",
      questions: "سوالات:",
      attemptsUsed: "استعمال شدہ مواقع:",
      unlimitedAttempts: "لامحدود",
      loading: "امتحانات کی تفصیلات لوڈ ہو رہی ہیں...",
      loadError: "امتحانات کی تفصیلات حاصل نہ ہو سکیں۔",
      retry: "دوبارہ کوشش کریں",
      windowStarts: "آغاز:",
      windowEnds: "اختتام:",
    },
    ar: {
      pageTitle: "امتحاناتي الأكاديمية (My Examinations)",
      pageSubtitle: "قائمة الاختبارات والتقييمات الأكاديمية للمقررات المسجل بها.",
      statAvailable: "الاختبارات المتاحة",
      statActive: "قيد الإجراء (In Progress)",
      statSubmitted: "المقدمة / المنتهية",
      filterAllCourses: "جميع المقررات",
      filterAllStatus: "جميع الحالات",
      filterAvailable: "متاح (Available)",
      filterActive: "قيد الإجراء (Active)",
      filterSubmitted: "تم التسليم (Submitted)",
      filterUpcoming: "قريباً (Upcoming)",
      emptyTitle: "لا توجد اختبارات متاحة حالياً",
      emptyDesc: "لا يوجد أي اختبار متاح في مقرراتكم الدراسية حالياً. ستظهر الاختبارات فور اعتمادها ونشرها من قبل الإدارة.",
      browseCourses: "تصفح المقررات",
      startExamBtn: "التعليمات وبدء الاختبار",
      resumeExamBtn: "متابعة الاختبار",
      viewStatusBtn: "عرض الحالة",
      badgeActive: "قيد الإجراء",
      badgeAvailable: "متاح",
      badgeUpcoming: "قريباً",
      badgeSubmitted: "تم التسليم",
      badgeLimitReached: "استنفدت المحاولات",
      duration: "المدة:",
      minutesSuffix: "دقيقة",
      totalMarks: "إجمالي الدرجات:",
      passingRate: "نسبة النجاح:",
      questions: "الأسئلة:",
      attemptsUsed: "المحاولات المستخدمة:",
      unlimitedAttempts: "غير محدود",
      loading: "جارٍ تحميل الاختبارات...",
      loadError: "تعذر تحميل قائمة الاختبارات.",
      retry: "إعادة المحاولة",
      windowStarts: "يبدأ:",
      windowEnds: "ينتهي:",
    },
    en: {
      pageTitle: "My Examinations",
      pageSubtitle: "View and take examinations, quizzes, and assessments for your enrolled courses.",
      statAvailable: "Available Exams",
      statActive: "In Progress",
      statSubmitted: "Submitted Exams",
      filterAllCourses: "All Courses",
      filterAllStatus: "All Statuses",
      filterAvailable: "Available",
      filterActive: "In Progress",
      filterSubmitted: "Submitted",
      filterUpcoming: "Upcoming",
      emptyTitle: "No Examinations Available",
      emptyDesc: "There are currently no active examinations configured for your enrolled courses.",
      browseCourses: "Browse Courses",
      startExamBtn: "Instructions & Start",
      resumeExamBtn: "Resume Examination",
      viewStatusBtn: "View Status",
      badgeActive: "In Progress",
      badgeAvailable: "Available",
      badgeUpcoming: "Upcoming",
      badgeSubmitted: "Submitted",
      badgeLimitReached: "Limit Reached",
      duration: "Duration:",
      minutesSuffix: "mins",
      totalMarks: "Total Marks:",
      passingRate: "Passing Rate:",
      questions: "Questions:",
      attemptsUsed: "Attempts:",
      unlimitedAttempts: "Unlimited",
      loading: "Loading examinations...",
      loadError: "Failed to load examinations.",
      retry: "Retry",
      windowStarts: "Starts:",
      windowEnds: "Ends:",
    },
  }[locale];

  const [exams, setExams] = useState<StudentExamSummary[]>([]);
  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [courseFilter, setCourseFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Fetch enrolled courses and their exams
  const loadStudentExams = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // 1. Fetch active enrolled courses
      const enrolledCourses = await apiFetch<EnrolledCourse[]>(
        "/api/v1/lms/student/enrolled-courses"
      );
      setCourses(enrolledCourses);

      const activeCourses = enrolledCourses.filter(
        (c) => c.status === "ACTIVE" || c.status === "COMPLETED"
      );

      // 2. Fetch exams for each active course
      const allExams: StudentExamSummary[] = [];

      await Promise.all(
        activeCourses.map(async (course) => {
          try {
            const courseExams = await apiFetch<StudentExamSummary[]>(
              `/api/v1/lms/student/courses/${course.course_id}/exams`
            );

            // Enhance each exam with active attempt and attempts count
            await Promise.all(
              courseExams.map(async (exam) => {
                const courseTitle =
                  locale === "ur"
                    ? course.title_ur || course.title_en
                    : locale === "ar"
                    ? course.title_ar || course.title_en
                    : course.title_en;

                let activeAttemptId: string | null = null;
                let attemptsCount = 0;
                let lastAttemptStatus: string | null = null;

                try {
                  const activeRes = await apiFetch<any>(
                    `/api/v1/lms/student/exams/${exam.id}/active-attempt`
                  );
                  if (activeRes?.id && activeRes?.status === "IN_PROGRESS") {
                    activeAttemptId = activeRes.id;
                  }
                } catch (e) {
                  // Active attempt check ignored
                }

                try {
                  const historyRes = await apiFetch<any[]>(
                    `/api/v1/lms/student/exams/${exam.id}/attempts`
                  );
                  if (Array.isArray(historyRes)) {
                    attemptsCount = historyRes.length;
                    if (historyRes.length > 0) {
                      lastAttemptStatus = historyRes[historyRes.length - 1].status;
                    }
                  }
                } catch (e) {
                  // History check ignored
                }

                allExams.push({
                  ...exam,
                  course_title: courseTitle,
                  activeAttemptId,
                  attemptsCount,
                  lastAttemptStatus,
                });
              })
            );
          } catch (err) {
            console.error(`Failed to load exams for course ${course.course_id}`, err);
          }
        })
      );

      setExams(allExams);
    } catch (err: any) {
      setErrorMessage(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [locale, t.loadError]);

  useEffect(() => {
    loadStudentExams();
  }, [loadStudentExams]);

  // Aggregated Stats
  const now = new Date();
  const activeExamsCount = exams.filter((e) => e.activeAttemptId).length;
  const submittedExamsCount = exams.filter(
    (e) => e.lastAttemptStatus === "SUBMITTED" || e.lastAttemptStatus === "EVALUATED"
  ).length;
  const availableExamsCount = exams.filter((e) => {
    if (e.activeAttemptId) return false;
    if (e.attempt_limit > 0 && (e.attemptsCount || 0) >= e.attempt_limit) return false;
    if (e.start_at && new Date(e.start_at) > now) return false;
    if (e.end_at && new Date(e.end_at) < now) return false;
    return true;
  }).length;

  // Filtered Exams
  const filteredExams = exams.filter((exam) => {
    if (courseFilter !== "ALL" && exam.course_id !== courseFilter) {
      return false;
    }

    const isUpcoming = exam.start_at && new Date(exam.start_at) > now;
    const isExpiredWindow = exam.end_at && new Date(exam.end_at) < now;
    const isLimitReached =
      exam.attempt_limit > 0 && (exam.attemptsCount || 0) >= exam.attempt_limit;
    const isActive = Boolean(exam.activeAttemptId);
    const isSubmitted =
      exam.lastAttemptStatus === "SUBMITTED" || exam.lastAttemptStatus === "EVALUATED";

    if (statusFilter === "ACTIVE" && !isActive) return false;
    if (statusFilter === "SUBMITTED" && !isSubmitted) return false;
    if (statusFilter === "UPCOMING" && !isUpcoming) return false;
    if (
      statusFilter === "AVAILABLE" &&
      (isActive || isUpcoming || isExpiredWindow || isLimitReached)
    ) {
      return false;
    }

    return true;
  });

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#074631] to-[#0A5F42] text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs">
            <ClipboardCheck className="w-3.5 h-3.5 text-yellow-300" />
            <span>{t.pageTitle}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl">
            {t.pageSubtitle}
          </p>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{availableExamsCount}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statAvailable}</div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <PlayCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{activeExamsCount}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statActive}</div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{submittedExamsCount}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statSubmitted}</div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={loadStudentExams}
            className="p-1 rounded-md text-red-700 hover:bg-red-100 flex items-center gap-1 font-semibold text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
          >
            <option value="ALL">{t.filterAllCourses}</option>
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {locale === "ur"
                  ? c.title_ur || c.title_en
                  : locale === "ar"
                  ? c.title_ar || c.title_en
                  : c.title_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
          >
            <option value="ALL">{t.filterAllStatus}</option>
            <option value="AVAILABLE">{t.filterAvailable}</option>
            <option value="ACTIVE">{t.filterActive}</option>
            <option value="SUBMITTED">{t.filterSubmitted}</option>
            <option value="UPCOMING">{t.filterUpcoming}</option>
          </select>
        </div>
      </div>

      {/* Exam Cards List */}
      {isLoading ? (
        <div className="p-16 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto" />
          <p className="text-xs text-[#4A5E52]">{t.loading}</p>
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="p-12 sm:p-16 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3 max-w-lg mx-auto">
          <ClipboardCheck className="w-12 h-12 text-stone-300 mx-auto" />
          <h3 className="text-base font-bold text-[#1C2921]">{t.emptyTitle}</h3>
          <p className="text-xs text-[#4A5E52]">{t.emptyDesc}</p>
          <div className="pt-2">
            <Link
              href={`/${locale}/portal/student`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t.browseCourses}</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredExams.map((exam) => {
            const isUpcoming = exam.start_at && new Date(exam.start_at) > now;
            const isExpiredWindow = exam.end_at && new Date(exam.end_at) < now;
            const isLimitReached =
              exam.attempt_limit > 0 && (exam.attemptsCount || 0) >= exam.attempt_limit;
            const isActive = Boolean(exam.activeAttemptId);
            const isSubmitted =
              exam.lastAttemptStatus === "SUBMITTED" || exam.lastAttemptStatus === "EVALUATED";

            return (
              <div
                key={exam.id}
                className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs hover:shadow-md transition-shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
              >
                {/* Exam Info */}
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status Badge */}
                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-800 border border-amber-300 animate-pulse">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        {t.badgeActive}
                      </span>
                    ) : isSubmitted ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-blue-800 border border-blue-200">
                        {t.badgeSubmitted}
                      </span>
                    ) : isLimitReached ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-stone-100 text-stone-700 border border-stone-200">
                        {t.badgeLimitReached}
                      </span>
                    ) : isUpcoming ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-purple-50 text-purple-800 border border-purple-200">
                        {t.badgeUpcoming}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-300">
                        {t.badgeAvailable}
                      </span>
                    )}

                    <span className="text-xs font-bold text-[#0A5F42] bg-[#EAF2E7] px-3 py-1 rounded-lg">
                      {exam.course_title}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#1C2921] leading-snug">
                      {exam.title}
                    </h2>
                    {exam.description && (
                      <p className="text-xs text-[#4A5E52] mt-1 line-clamp-2 leading-relaxed">
                        {exam.description}
                      </p>
                    )}
                  </div>

                  {/* Benchmark Badges */}
                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1 border-t border-[#DCE6D8]/60">
                    <div className="flex items-center gap-1.5 text-[#1C2921]">
                      <Clock className="w-3.5 h-3.5 text-[#0A5F42]" />
                      <span className="text-[#718779]">{t.duration}</span>
                      <span className="font-bold">
                        {exam.duration_minutes} {t.minutesSuffix}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#1C2921]">
                      <Award className="w-3.5 h-3.5 text-amber-600" />
                      <span className="text-[#718779]">{t.totalMarks}</span>
                      <span className="font-bold">
                        {exam.total_marks} ({exam.passing_percentage}%)
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#1C2921]">
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      <span className="text-[#718779]">{t.questions}</span>
                      <span className="font-bold">{exam.questions_count}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#1C2921]">
                      <span className="text-[#718779]">{t.attemptsUsed}</span>
                      <span className="font-bold">
                        {exam.attemptsCount || 0} /{" "}
                        {exam.attempt_limit === 0 ? t.unlimitedAttempts : exam.attempt_limit}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action CTA */}
                <div className="shrink-0 self-stretch md:self-center flex items-center justify-end">
                  {isActive ? (
                    <Link
                      href={`/${locale}/portal/student/exams/${exam.id}/take`}
                      className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>{t.resumeExamBtn}</span>
                    </Link>
                  ) : isSubmitted || isLimitReached ? (
                    <Link
                      href={`/${locale}/portal/student/exams/${exam.id}`}
                      className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-[#0A5F42] hover:bg-[#EAF2E7] text-xs sm:text-sm font-bold transition-colors"
                    >
                      <span>{t.viewStatusBtn}</span>
                      <ArrowIcon className="w-4 h-4" />
                    </Link>
                  ) : (
                    <Link
                      href={`/${locale}/portal/student/exams/${exam.id}`}
                      className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
                    >
                      <span>{t.startExamBtn}</span>
                      <ArrowIcon className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
