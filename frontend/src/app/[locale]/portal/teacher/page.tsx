"use client";

import React, { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "../../../../lib/auth-context";
import { apiFetch } from "../../../../lib/api-client";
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
  Plus,
  Edit3,
  Lock,
  RefreshCw,
  MessageSquare,
  Eye,
} from "lucide-react";

interface AssignedCourse {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED" | string;
  review_status: "DRAFT" | "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | string;
  review_feedback: string | null;
  reviewed_by_id: string | null;
  reviewed_at: string | null;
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

  const t = {
    ur: {
      welcome: "محترم استاذ",
      dashboardSubtitle: "آپ کے تفویض کردہ تدریسی کورسز، ماڈیولز، اور طلبہ کی پیش رفت کا جائزہ۔",
      facultyBadge: "ہیئتِ تدریسیہ",
      statCourses: "کل کورسز",
      statModules: "کل ماڈیولز",
      statLessons: "کل اسباق",
      statStudents: "فعال طلبہ",
      createCourse: "نیا کورس شامل کریں",
      emptyTitle: "کوئی کورس تفویض نہیں ہوا",
      emptyDesc: "فی الوقت آپ کے کھاتے میں کوئی کورس موجود نہیں۔ آپ نیا کورس مسودہ تشکیل دے سکتے ہیں یا اکیڈمک انتظامیہ سے رابطہ فرما سکتے ہیں۔",
      retry: "دوبارہ کوشش کریں",
      editCourse: "کورس معلومات تدوین کریں",
      viewCourse: "تفصیلات دیکھیں",
      viewCurriculum: "عوامی پیش نظارہ",
      statusPublished: "شائع شدہ",
      statusDraft: "مسودہ",
      statusUnpublished: "غیر شائع شدہ",
      statusArchived: "محفوظ شدہ",
      reviewDraft: "غیر جمع شدہ مسودہ",
      reviewPending: "زیرِ انتظامی جائزہ",
      reviewChanges: "ترامیم تجویز کردہ",
      reviewApproved: "منظور شدہ",
      reviewFeedbackTitle: "جائزہ کار کے نوٹس:",
      lockedNotice: "ترمیم مقفل ہے (صرف مسودہ حالت میں ترمیم ممکن ہے)",
      sequentialMode: "مرحلہ وار تدریس",
      flexibleMode: "لچکدار رسائی",
      levelFoundational: "بنیادی",
      levelIntermediate: "متوسط",
      levelAdvanced: "اعلیٰ",
      loading: "تدریسی کورسز لوڈ ہو رہے ہیں...",
      loadError: "تدریسی کورسز کی تفصیلات حاصل کرنے میں دشواری پیش آئی۔",
    },
    ar: {
      welcome: "أستاذنا الفاضل",
      dashboardSubtitle: "نظرة شاملة على مقرراتكم الدراسية، الوحدات، والطلاب المسجلين.",
      facultyBadge: "هيئة التدريس",
      statCourses: "إجمالي الدورات",
      statModules: "الوحدات الدراسية",
      statLessons: "إجمالي الدروس",
      statStudents: "الطلاب النشطون",
      createCourse: "إنشاء دورة جديدة",
      emptyTitle: "لا توجد دورات مسندة حالياً",
      emptyDesc: "لم يتم تعيين أي دورة لحسابكم حالياً. يمكنك بدء مسودة دورة جديدة أو مراجعة الإدارة الأكاديمية.",
      retry: "إعادة المحاولة",
      editCourse: "تعديل بيانات الدورة",
      viewCourse: "عرض التفاصيل",
      viewCurriculum: "المعاينة العامة",
      statusPublished: "منشور",
      statusDraft: "مسودة",
      statusUnpublished: "غير منشور",
      statusArchived: "مؤرشف",
      reviewDraft: "مسودة غير مقدمة",
      reviewPending: "قيد المراجعة الأكاديمية",
      reviewChanges: "مطلوب تعديلات",
      reviewApproved: "معتمد",
      reviewFeedbackTitle: "ملاحظات المراجع:",
      lockedNotice: "التعديل مقفل (يمكن التعديل فقط أثناء حالة المسودة)",
      sequentialMode: "تسلسل دراسي",
      flexibleMode: "وصول مرن",
      levelFoundational: "تأسيسي",
      levelIntermediate: "متوسط",
      levelAdvanced: "متقدم",
      loading: "جارٍ تحميل الدورات الأكاديمية...",
      loadError: "تعذر استرداد بيانات الدورات الأكاديمية.",
    },
    en: {
      welcome: "Respected Faculty Member",
      dashboardSubtitle: "Overview of your assigned courses, curriculum modules, and enrolled students.",
      facultyBadge: "Academic Faculty",
      statCourses: "Assigned Courses",
      statModules: "Curriculum Modules",
      statLessons: "Total Lessons",
      statStudents: "Active Students",
      createCourse: "Create New Course",
      emptyTitle: "No Courses Assigned Yet",
      emptyDesc: "No academic courses are currently mapped to your instructor account. You can create a new draft course or consult Academic Administration.",
      retry: "Retry",
      editCourse: "Edit Course Info",
      viewCourse: "View Details",
      viewCurriculum: "Public Preview",
      statusPublished: "Published",
      statusDraft: "Draft",
      statusUnpublished: "Unpublished",
      statusArchived: "Archived",
      reviewDraft: "Unsubmitted Draft",
      reviewPending: "Pending Review",
      reviewChanges: "Changes Requested",
      reviewApproved: "Approved",
      reviewFeedbackTitle: "Reviewer Feedback:",
      lockedNotice: "Editing locked (editable only in draft status)",
      sequentialMode: "Sequential",
      flexibleMode: "Flexible Access",
      levelFoundational: "Foundational",
      levelIntermediate: "Intermediate",
      levelAdvanced: "Advanced",
      loading: "Loading faculty courses...",
      loadError: "Failed to load assigned courses.",
    },
  }[locale];

  const loadAssignedCourses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<AssignedCourse[]>("/api/v1/lms/admin/assigned-courses");
      setCourses(data);
    } catch (err: any) {
      setError(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    loadAssignedCourses();
  }, [loadAssignedCourses]);


  // Aggregated metrics
  const totalCourses = courses.length;
  const totalModules = courses.reduce((acc, c) => acc + (c.total_modules || 0), 0);
  const totalLessons = courses.reduce((acc, c) => acc + (c.total_lessons || 0), 0);
  const totalActiveStudents = courses.reduce((acc, c) => acc + (c.active_students || 0), 0);

  // Helper for lifecycle badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            {t.statusPublished}
          </span>
        );
      case "UNPUBLISHED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            {t.statusUnpublished}
          </span>
        );
      case "ARCHIVED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200">
            {t.statusArchived}
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
            {t.statusDraft}
          </span>
        );
    }
  };

  // Helper for review status badge
  const renderReviewBadge = (reviewStatus: string) => {
    switch (reviewStatus) {
      case "PENDING_REVIEW":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            {t.reviewPending}
          </span>
        );
      case "CHANGES_REQUESTED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            {t.reviewChanges}
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            {t.reviewApproved}
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            {t.reviewDraft}
          </span>
        );
    }
  };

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
        <div className="flex items-center gap-3">
          <Link
            href={`/${locale}/portal/teacher/courses/new`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0A5F42] hover:bg-[#F6F9F5] text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.createCourse}</span>
          </Link>
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1C2921] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0A5F42]" />
            <span>{t.statCourses}</span>
          </h2>
          <Link
            href={`/${locale}/portal/teacher/courses/new`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.createCourse}</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="p-12 rounded-2xl bg-white border border-[#DCE6D8] flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin" />
            <p className="text-xs text-[#4A5E52]">{t.loading}</p>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={loadAssignedCourses}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 text-xs font-semibold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.retry}</span>
            </button>
          </div>
        ) : courses.length === 0 ? (
          /* Empty State */
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-4 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#EAF2E7] text-[#0A5F42] mx-auto flex items-center justify-center">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-[#1C2921]">{t.emptyTitle}</h3>
            <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
              {t.emptyDesc}
            </p>
            <div className="pt-2">
              <Link
                href={`/${locale}/portal/teacher/courses/new`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{t.createCourse}</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {courses.map((course) => {
              const courseTitle =
                locale === "ur"
                  ? course.title_ur || course.title_en || course.slug
                  : locale === "ar"
                  ? course.title_ar || course.title_en || course.slug
                  : course.title_en || course.slug;

              // Strict Teacher Editing Rule:
              // Allowed only if status == "DRAFT" AND review_status in ("DRAFT", "CHANGES_REQUESTED")
              const isEditable =
                course.status === "DRAFT" &&
                (course.review_status === "DRAFT" || course.review_status === "CHANGES_REQUESTED");

              return (
                <div
                  key={course.course_id}
                  className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    {/* Status & Review Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {renderStatusBadge(course.status)}
                        {renderReviewBadge(course.review_status)}
                      </div>
                      <span className="text-[11px] font-semibold text-[#4A5E52] bg-[#F6F9F5] px-2.5 py-1 rounded-md border border-[#DCE6D8]">
                        {course.unlock_mode === "SEQUENTIAL" ? t.sequentialMode : t.flexibleMode}
                      </span>
                    </div>

                    {/* Course Title and Slug */}
                    <div>
                      <h3 className="text-lg font-extrabold text-[#0A5F42] leading-snug">
                        {courseTitle}
                      </h3>
                      <p className="text-xs text-[#718779] font-mono mt-0.5" dir="ltr">
                        /{course.slug}
                      </p>
                    </div>

                    {/* Reviewer Feedback Box (if changes requested) */}
                    {course.review_status === "CHANGES_REQUESTED" && course.review_feedback && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
                        <div className="font-bold flex items-center gap-1.5 text-rose-900">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{t.reviewFeedbackTitle}</span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{course.review_feedback}</p>
                      </div>
                    )}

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

                  {/* Actions Bar */}
                  <div className="space-y-2 pt-2">
                    {isEditable ? (
                      <Link
                        href={`/${locale}/portal/teacher/courses/${course.course_id}`}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>{t.editCourse}</span>
                      </Link>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 py-1.5 px-3 rounded-lg border border-amber-200">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.lockedNotice}</span>
                        </div>
                        <Link
                          href={`/${locale}/portal/teacher/courses/${course.course_id}`}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6F9F5] hover:bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8] text-xs sm:text-sm font-semibold transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          <span>{t.viewCourse}</span>
                        </Link>
                      </div>
                    )}

                    <Link
                      href={`/${locale}/courses/${course.slug}`}
                      target="_blank"
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-[#4A5E52] hover:text-[#0A5F42] text-xs font-medium transition-colors"
                    >
                      <span>{t.viewCurriculum}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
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
