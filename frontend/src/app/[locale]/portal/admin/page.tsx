"use client";

import React, { use, useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useAuth } from "../../../../lib/auth-context";
import { apiFetch } from "../../../../lib/api-client";
import { Locale } from "../../../../lib/types";
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  RefreshCw,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowRight,
  Loader2,
  Layers,
  GraduationCap,
  User,
  SlidersHorizontal,
} from "lucide-react";

export interface AdminCourseItem {
  id: string;
  slug: string;
  title_ur: string | null;
  title_ar: string | null;
  title_en: string | null;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED" | string;
  is_published: boolean;
  is_draft: boolean;
  review_status: "DRAFT" | "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | string;
  level: string;
  price_pkr: number | null;
  category_id: string | null;
  instructor_id: string | null;
}

export type ReviewStatusFilter = "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | "DRAFT" | "ALL";

export function getLocalizedCourseTitle(
  course: AdminCourseItem,
  locale: Locale
): string {
  if (locale === "ur") {
    return course.title_ur || course.title || course.title_en || course.title_ar || course.slug;
  }
  if (locale === "ar") {
    return course.title_ar || course.title || course.title_en || course.title_ur || course.slug;
  }
  return course.title_en || course.title || course.title_ur || course.title_ar || course.slug;
}

export default function AdminReviewDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user } = useAuth();

  const [courses, setCourses] = useState<AdminCourseItem[]>([]);
  const [filter, setFilter] = useState<ReviewStatusFilter>("PENDING_REVIEW");
  const [page, setPage] = useState<number>(0);
  const pageSize = 10;
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Stale request tracking ref to prevent racing responses
  const activeRequestIdRef = useRef<number>(0);

  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitle: "تعلیمی و انتظامی جائزہ ڈیش بورڈ",
      pageSubtitle: "اساتذہ کی جانب سے جمع کروائے گئے کورسز کا تفصیلی جائزہ، نصاب کی تصدیق اور معیار کی جانچ۔",
      adminBadge: "اکیڈمک ایڈمنسٹریشن",
      filterAll: "تمام حالات",
      filterPending: "زیرِ جائزہ (Pending)",
      filterChanges: "ترامیم مطلوب (Changes)",
      filterApproved: "منظور شدہ (Approved)",
      filterDraft: "مسودہ (Draft)",
      statCurrentFilter: "فعال فلٹر",
      statItemsOnPage: "اس صفحے پر کورسز",
      statCurrentPage: "موجودہ صفحہ",
      statPageLabel: "صفحہ",
      statCoursesCount: "کورسز لوڈ ہوئے",
      tableColTitle: "کورس عنوان و شناخت",
      tableColLevel: "تدریسی درجہ",
      tableColInstructor: "نامزد استاد (ID)",
      tableColReviewStatus: "جائزہ کیفیت",
      tableColPubStatus: "اشاعتی کیفیت",
      tableColAction: "جائزہ کارروائی",
      actionStageNotice: "تفصیلی جائزہ (مرحلہ 6.4.4.3)",
      inspectReviewBtn: "تفصیلی جائزہ لیں",
      returnToPendingBtn: "زیرِ جائزہ قطار پر واپس جائیں",
      refresh: "تازہ کریں",
      loading: "جائزہ قطار لوڈ ہو رہی ہے...",
      errorTitle: "جائزہ فہرست حاصل کرنے میں دشواری پیش آئی",
      retry: "دوبارہ کوشش کریں",
      emptyTitle: "اس قطار میں کوئی کورس موجود نہیں",
      emptyDesc: "منتخب کردہ فلٹر کی مناسبت سے کوئی کورس دستیاب نہیں۔ آپ دوسرا فلٹر منتخب کر سکتے ہیں یا دوبارہ کوشش کر سکتے ہیں۔",
      unassignedInstructor: "غیر تفویض شدہ",
      previousPage: "پچھلا",
      nextPage: "اگلا",
      showingRange: (count: number, start: number) =>
        `کورسز ${count > 0 ? start + 1 : 0} تا ${start + count} دکھائے جا رہے ہیں`,
      levelFoundational: "بنیادی",
      levelBeginner: "ابتدائی",
      levelIntermediate: "متوسط",
      levelAdvanced: "اعلیٰ",
      statusPublished: "شائع شدہ",
      statusDraft: "مسودہ",
      statusUnpublished: "غیر شائع شدہ",
      statusArchived: "محفوظ شدہ",
      reviewPending: "زیرِ جائزہ",
      reviewChanges: "ترامیم مطلوب",
      reviewApproved: "منظور شدہ",
      reviewDraft: "غیر جمع شدہ مسودہ",
    },
    ar: {
      pageTitle: "لوحة مراجعة الدورات الأكاديمية",
      pageSubtitle: "مراجعة المقررات الدراسية المقدمة من المدرسين، وتقييم جودة المناهج وضمان المعايير.",
      adminBadge: "الإدارة الأكاديمية",
      filterAll: "جميع الحالات",
      filterPending: "قيد المراجعة",
      filterChanges: "مطلوب تعديلات",
      filterApproved: "معتمد",
      filterDraft: "مسودة",
      statCurrentFilter: "الفلتر النشط",
      statItemsOnPage: "دورات هذه الصفحة",
      statCurrentPage: "الصفحة الحالية",
      statPageLabel: "صفحة",
      statCoursesCount: "دورات محملة",
      tableColTitle: "عنوان الدورة والمعرف",
      tableColLevel: "المستوى التعليمي",
      tableColInstructor: "المدرس المعين (ID)",
      tableColReviewStatus: "حالة المراجعة",
      tableColPubStatus: "حالة النشر",
      tableColAction: "إجراء المراجعة",
      actionStageNotice: "تفاصيل المراجعة (المرحلة 6.4.4.3)",
      inspectReviewBtn: "معاينة ومراجعة الدورة",
      returnToPendingBtn: "العودة إلى قائمة قيد المراجعة",
      refresh: "تحديث",
      loading: "جارٍ تحميل قائمة المراجعة...",
      errorTitle: "تعذر تحميل قائمة المراجعة",
      retry: "إعادة المحاولة",
      emptyTitle: "لا توجد دورات في هذه القائمة",
      emptyDesc: "لا توجد دورات مطابقة للفلتر المحدد حالياً. يمكنك تغيير الفلتر أو التحديث.",
      unassignedInstructor: "غير معين",
      previousPage: "السابق",
      nextPage: "التالي",
      showingRange: (count: number, start: number) =>
        `عرض الدورات من ${count > 0 ? start + 1 : 0} إلى ${start + count}`,
      levelFoundational: "تأسيسي",
      levelBeginner: "مبتدئ",
      levelIntermediate: "متوسط",
      levelAdvanced: "متقدم",
      statusPublished: "منشور",
      statusDraft: "مسودة",
      statusUnpublished: "غير منشور",
      statusArchived: "مؤرشف",
      reviewPending: "قيد المراجعة",
      reviewChanges: "مطلوب تعديلات",
      reviewApproved: "معتمد",
      reviewDraft: "مسودة غير مقدمة",
    },
    en: {
      pageTitle: "Academic Review Dashboard",
      pageSubtitle: "Review submitted faculty courses, evaluate curriculum structure, and verify academic publication readiness.",
      adminBadge: "Academic Administration",
      filterAll: "All Statuses",
      filterPending: "Pending Review",
      filterChanges: "Changes Requested",
      filterApproved: "Approved",
      filterDraft: "Draft",
      statCurrentFilter: "Active Filter",
      statItemsOnPage: "Items on Page",
      statCurrentPage: "Current Page",
      statPageLabel: "Page",
      statCoursesCount: "courses loaded",
      tableColTitle: "Course Title & Slug",
      tableColLevel: "Level",
      tableColInstructor: "Assigned Instructor (ID)",
      tableColReviewStatus: "Review Status",
      tableColPubStatus: "Publication Status",
      tableColAction: "Review Action",
      actionStageNotice: "Review Detail (Stage 6.4.4.3)",
      inspectReviewBtn: "Inspect & Review",
      returnToPendingBtn: "Return to Pending Queue",
      refresh: "Refresh",
      loading: "Loading review queue...",
      errorTitle: "Failed to load review queue",
      retry: "Retry",
      emptyTitle: "No Courses in this Queue",
      emptyDesc: "There are currently no courses matching the active filter. You can select another filter or refresh.",
      unassignedInstructor: "Unassigned",
      previousPage: "Previous",
      nextPage: "Next",
      showingRange: (count: number, start: number) =>
        `Showing items ${count > 0 ? start + 1 : 0} – ${start + count}`,
      levelFoundational: "Foundational",
      levelBeginner: "Beginner",
      levelIntermediate: "Intermediate",
      levelAdvanced: "Advanced",
      statusPublished: "Published",
      statusDraft: "Draft",
      statusUnpublished: "Unpublished",
      statusArchived: "Archived",
      reviewPending: "Pending Review",
      reviewChanges: "Changes Requested",
      reviewApproved: "Approved",
      reviewDraft: "Unsubmitted Draft",
    },
  }[locale];

  // Fetch courses with stale request protection
  const fetchQueue = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const requestId = ++activeRequestIdRef.current;
    const offset = page * pageSize;

    try {
      const queryParams = new URLSearchParams({
        limit: String(pageSize),
        offset: String(offset),
        locale: locale,
      });

      if (filter !== "ALL") {
        queryParams.append("review_status", filter);
      }

      const data = await apiFetch<AdminCourseItem[]>(
        `/api/v1/lms/admin/courses?${queryParams.toString()}`
      );

      // Discard stale responses from previous filter or pagination requests
      if (requestId === activeRequestIdRef.current) {
        setCourses(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      if (requestId === activeRequestIdRef.current) {
        setError(err?.detail || err?.message || t.errorTitle);
      }
    } finally {
      if (requestId === activeRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [filter, page, pageSize, locale, t.errorTitle]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  // Handle filter changes (resets to page 0)
  const handleFilterChange = (newFilter: ReviewStatusFilter) => {
    if (newFilter === filter) return;
    setFilter(newFilter);
    setPage(0);
  };

  const getLevelLabel = (level: string) => {
    switch (level?.toLowerCase()) {
      case "foundational":
        return t.levelFoundational;
      case "beginner":
        return t.levelBeginner;
      case "intermediate":
        return t.levelIntermediate;
      case "advanced":
        return t.levelAdvanced;
      default:
        return level || t.levelFoundational;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            {t.statusPublished}
          </span>
        );
      case "DRAFT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-500" />
            {t.statusDraft}
          </span>
        );
      case "UNPUBLISHED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
            {t.statusUnpublished}
          </span>
        );
      case "ARCHIVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
            {t.statusArchived}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
            {status}
          </span>
        );
    }
  };

  const getReviewBadge = (reviewStatus: string) => {
    switch (reviewStatus) {
      case "PENDING_REVIEW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            {t.reviewPending}
          </span>
        );
      case "CHANGES_REQUESTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-200">
            <AlertCircle className="w-3.5 h-3.5 text-orange-600" />
            {t.reviewChanges}
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {t.reviewApproved}
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
            <FileText className="w-3.5 h-3.5 text-gray-500" />
            {t.reviewDraft}
          </span>
        );
    }
  };

  const getFilterLabel = (f: ReviewStatusFilter) => {
    switch (f) {
      case "PENDING_REVIEW":
        return t.filterPending;
      case "CHANGES_REQUESTED":
        return t.filterChanges;
      case "APPROVED":
        return t.filterApproved;
      case "DRAFT":
        return t.filterDraft;
      case "ALL":
        return t.filterAll;
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-[#0A5F42] via-[#085239] to-[#074631] text-white rounded-3xl p-6 sm:p-8 shadow-md relative overflow-hidden flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-emerald-100 text-xs font-semibold border border-white/15">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>{t.adminBadge}</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
            {t.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t.pageSubtitle}
          </p>
        </div>

        {/* Quick Action: Return to Pending Queue shortcut if currently looking at other statuses */}
        <div className="flex items-center gap-3 z-10 shrink-0">
          {filter !== "PENDING_REVIEW" && (
            <button
              type="button"
              onClick={() => handleFilterChange("PENDING_REVIEW")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs sm:text-sm font-bold shadow-md transition-all hover:scale-102 cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span>{t.returnToPendingBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fetchQueue()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/20 transition-all cursor-pointer disabled:opacity-50"
            title={t.refresh}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{t.refresh}</span>
          </button>
        </div>
      </div>

      {/* 2. Review Overview / Verified Metrics Cards (Only verified API data, no misleading fake totals) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {/* Card 1: Active Queue Filter */}
        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42] shrink-0">
            <Filter className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider block">
              {t.statCurrentFilter}
            </span>
            <span className="text-base sm:text-lg font-bold text-[#1C2921]">
              {getFilterLabel(filter)}
            </span>
          </div>
        </div>

        {/* Card 2: Current Page Loaded Items */}
        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42] shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider block">
              {t.statItemsOnPage}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-black text-[#0A5F42]">
                {courses.length}
              </span>
              <span className="text-xs text-[#4A5E52] font-semibold">
                {t.statCoursesCount}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Pagination Current Page Index */}
        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42] shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider block">
              {t.statCurrentPage}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-black text-[#1C2921]">
                {page + 1}
              </span>
              <span className="text-xs text-[#4A5E52] font-semibold">
                ({t.statPageLabel} {page + 1})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Filter Controls Bar */}
      <div className="bg-white rounded-2xl border border-[#DCE6D8] p-3 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xs font-bold text-[#4A5E52] px-2 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.statCurrentFilter}:</span>
          </span>

          <button
            type="button"
            onClick={() => handleFilterChange("PENDING_REVIEW")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === "PENDING_REVIEW"
                ? "bg-[#0A5F42] text-white shadow-xs"
                : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
            }`}
          >
            {t.filterPending}
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("CHANGES_REQUESTED")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === "CHANGES_REQUESTED"
                ? "bg-[#0A5F42] text-white shadow-xs"
                : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
            }`}
          >
            {t.filterChanges}
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("APPROVED")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === "APPROVED"
                ? "bg-[#0A5F42] text-white shadow-xs"
                : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
            }`}
          >
            {t.filterApproved}
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("DRAFT")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === "DRAFT"
                ? "bg-[#0A5F42] text-white shadow-xs"
                : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
            }`}
          >
            {t.filterDraft}
          </button>

          <button
            type="button"
            onClick={() => handleFilterChange("ALL")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === "ALL"
                ? "bg-[#0A5F42] text-white shadow-xs"
                : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
            }`}
          >
            {t.filterAll}
          </button>
        </div>

        {/* Showing range indicator */}
        <div className="text-xs font-medium text-[#4A5E52] px-2">
          {t.showingRange(courses.length, page * pageSize)}
        </div>
      </div>

      {/* 4. Main Queue Content Section */}
      <div className="bg-white rounded-3xl border border-[#DCE6D8] shadow-xs overflow-hidden">
        {/* Loading State */}
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-10 h-10 text-[#0A5F42] animate-spin" />
            <p className="text-xs sm:text-sm font-semibold text-[#4A5E52]">
              {t.loading}
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && error && (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.errorTitle}
              </h3>
              <p className="text-xs sm:text-sm text-red-600 max-w-md mx-auto">
                {error}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => fetchQueue()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#074631] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t.retry}</span>
              </button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && courses.length === 0 && (
          <div className="py-16 px-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-8 h-8" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                {t.emptyDesc}
              </p>
            </div>
            {filter !== "PENDING_REVIEW" && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleFilterChange("PENDING_REVIEW")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#074631] transition-colors cursor-pointer"
                >
                  <Clock className="w-4 h-4" />
                  <span>{t.returnToPendingBtn}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Queue Table (Desktop / Tablet) */}
        {!isLoading && !error && courses.length > 0 && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F9F5] border-b border-[#DCE6D8] text-[#4A5E52] font-bold">
                    <th className="py-3.5 px-4 text-start">{t.tableColTitle}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColLevel}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColInstructor}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColReviewStatus}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColPubStatus}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6D8]">
                  {courses.map((course) => {
                    const localizedTitle = getLocalizedCourseTitle(course, locale);
                    return (
                      <tr
                        key={course.id}
                        className="hover:bg-[#F9FCF8] transition-colors"
                      >
                        {/* Course Title & Slug */}
                        <td className="py-4 px-4 font-medium text-[#1C2921]">
                          <div className="space-y-0.5">
                            <span className="font-bold text-sm text-[#1C2921] block">
                              {localizedTitle}
                            </span>
                            <span className="font-mono text-[11px] text-gray-500 block">
                              /{course.slug}
                            </span>
                          </div>
                        </td>

                        {/* Level */}
                        <td className="py-4 px-4 text-[#4A5E52] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#F6F9F5] text-[11px] font-semibold text-[#1C2921] border border-[#DCE6D8]">
                            <GraduationCap className="w-3.5 h-3.5 text-[#0A5F42]" />
                            <span>{getLevelLabel(course.level)}</span>
                          </span>
                        </td>

                        {/* Instructor */}
                        <td className="py-4 px-4 text-[#4A5E52] whitespace-nowrap">
                          {course.instructor_id ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gray-700 bg-gray-50 px-2 py-1 rounded border border-gray-200">
                              <User className="w-3 h-3 text-gray-400" />
                              <span>{course.instructor_id.slice(0, 8)}...</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-gray-400 italic">
                              {t.unassignedInstructor}
                            </span>
                          )}
                        </td>

                        {/* Review Status */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          {getReviewBadge(course.review_status)}
                        </td>

                        {/* Publication Status */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          {getStatusBadge(course.status)}
                        </td>

                        {/* Actions (Link to Review Detail page) */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <Link
                            href={`/${locale}/portal/admin/reviews/${course.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2E7] hover:bg-[#DCE6D8] text-[#0A5F42] text-[11px] font-bold shadow-2xs transition-all hover:scale-102 cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>{t.inspectReviewBtn}</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Cards (< 768px) */}
            <div className="md:hidden divide-y divide-[#DCE6D8]">
              {courses.map((course) => {
                const localizedTitle = getLocalizedCourseTitle(course, locale);
                return (
                  <div key={course.id} className="p-4 space-y-3 hover:bg-[#F9FCF8] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-[#1C2921]">
                          {localizedTitle}
                        </h4>
                        <span className="font-mono text-[11px] text-gray-500">
                          /{course.slug}
                        </span>
                      </div>
                      <div>{getReviewBadge(course.review_status)}</div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F6F9F5] text-[11px] font-semibold text-[#1C2921] border border-[#DCE6D8]">
                        <GraduationCap className="w-3 h-3 text-[#0A5F42]" />
                        <span>{getLevelLabel(course.level)}</span>
                      </span>
                      {getStatusBadge(course.status)}
                    </div>

                    <div className="flex items-center justify-between text-xs text-gray-500 pt-1 border-t border-[#DCE6D8]/60">
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <User className="w-3 h-3 text-gray-400" />
                        <span>
                          {course.instructor_id
                            ? course.instructor_id.slice(0, 8) + "..."
                            : t.unassignedInstructor}
                        </span>
                      </div>
                      <Link
                        href={`/${locale}/portal/admin/reviews/${course.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0A5F42] hover:underline"
                      >
                        <span>{t.inspectReviewBtn}</span>
                        <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? "rotate-180" : ""}`} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 5. Pagination Controls Footer */}
            <div className="p-4 bg-[#F6F9F5] border-t border-[#DCE6D8] flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || isLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{t.previousPage}</span>
              </button>

              <span className="text-xs font-bold text-[#1C2921]">
                {t.statPageLabel} {page + 1}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={courses.length < pageSize || isLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span>{t.nextPage}</span>
                {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
