"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import {
  ClipboardCheck,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
  Eye,
  Edit3,
  User,
  GraduationCap,
  Calendar,
  Layers,
  ChevronRight,
  ArrowRight,
  ArrowLeft,
  X,
  FileCheck,
} from "lucide-react";

export interface EvaluationQueueItem {
  id: string;
  exam_id: string;
  exam_title: string;
  course_id: string;
  course_title?: string | null;
  student_id: string;
  student_name: string;
  student_email?: string | null;
  attempt_number: number;
  status: "SUBMITTED" | "EVALUATED" | "EXPIRED" | string;
  started_at: string;
  submitted_at?: string | null;
  evaluated_at?: string | null;
  total_marks: number;
  obtained_marks?: number | null;
  percentage?: number | null;
  is_passed?: boolean | null;
  total_questions: number;
  pending_manual_grading_count: number;
}

interface AssignedCourseOption {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
}

interface TeacherEvaluationDashboardProps {
  locale: Locale;
}

export default function TeacherEvaluationDashboard({ locale }: TeacherEvaluationDashboardProps) {
  const { user } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitle: "امتحانی پرچوں کی جانچ و مارکنگ (Exam Evaluation)",
      pageSubtitle: "طلبہ کے جمع کردہ امتحانی پرچوں کی جانچ کریں، معروضی و تفصیلی جوابات کا جائزہ لیں اور حتمی نتائج جاری کریں۔",
      statTotalAttempts: "کل جمع شدہ پرچے",
      statPending: "زیرِ جانچ (Pending)",
      statEvaluated: "جانچ شدہ (Evaluated)",
      statExpired: "منقضی شدہ (Expired)",
      searchPlaceholder: "طالب علم کا نام، ای میل یا امتحان تلاش کریں...",
      filterAllStatus: "تمام صورتیں (All Status)",
      filterSubmitted: "زیرِ جانچ (Pending)",
      filterEvaluated: "جانچ مکمل (Evaluated)",
      filterExpired: "منقضی (Expired)",
      filterAllCourses: "تمام کورسز",
      colStudent: "طالب علم",
      colExamCourse: "امتحان اور کورس",
      colAttempt: "کوشش",
      colSubmittedAt: "تاریخِ جمع",
      colStatus: "حیثیت",
      colScore: "حاصل کردہ نمبرات",
      colPendingQuestions: "باقی سوالات",
      colActions: "اقدامات",
      evaluateBtn: "جانچ کریں",
      reviewBtn: "جائزہ دیکھیں",
      emptyTitle: "کوئی امتحانی پرچہ نہیں ملا",
      emptyDesc: "فلٹرز کے مطابق اس وقت جانچ کے لیے کوئی امتحانی پرچہ دستیاب نہیں ہے۔",
      clearFilters: "فلٹرز صاف کریں",
      loading: "امتحانی پرچے لوڈ ہو رہے ہیں...",
      loadError: "امتحانی پرچوں کی فہرست حاصل نہ ہو سکی۔",
      retry: "دوبارہ کوشش کریں",
      passedBadge: "کامیاب",
      failedBadge: "ناکام",
      attemptSuffix: "کوشش نمبر",
      pendingQuestionsBadge: "سوالات باقی",
      allGradedBadge: "تمام جانچے گئے",
      backToExams: "واپس امتحانات کی فہرست",
    },
    ar: {
      pageTitle: "تقييم الامتحانات وتصحيحها (Exam Evaluation)",
      pageSubtitle: "تصحيح إجابات الطلاب للأسئلة الموضوعية والمقالية، ورصد الدرجات، واعتماد النتائج النهائية.",
      statTotalAttempts: "إجمالي المحاولات",
      statPending: "قيد التصحيح (Pending)",
      statEvaluated: "تم التصحيح (Evaluated)",
      statExpired: "منتهية الصلاحية (Expired)",
      searchPlaceholder: "البحث باسم الطالب أو البريد أو عنوان الامتحان...",
      filterAllStatus: "جميع الحالات (All Status)",
      filterSubmitted: "قيد التصحيح (Pending)",
      filterEvaluated: "تم التصحيح (Evaluated)",
      filterExpired: "منتهية الصلاحية (Expired)",
      filterAllCourses: "جميع الدورات",
      colStudent: "الطالب",
      colExamCourse: "الامتحان والدورة",
      colAttempt: "المحاولة",
      colSubmittedAt: "تاريخ التسليم",
      colStatus: "الحالة",
      colScore: "الدرجة المحرزة",
      colPendingQuestions: "الأسئلة المتبقية",
      colActions: "الإجراءات",
      evaluateBtn: "تصحيح",
      reviewBtn: "مراجعة التقييم",
      emptyTitle: "لم يتم العثور على محاولات",
      emptyDesc: "لا توجد أوراق امتحانات مطابقة لمعايير البحث الحالية.",
      clearFilters: "إعادة ضبط المرشحات",
      loading: "جاري تحميل محاولات الامتحانات...",
      loadError: "تعذر تحميل قائمة تقييم الامتحانات.",
      retry: "إعادة المحاولة",
      passedBadge: "ناجح",
      failedBadge: "راسب",
      attemptSuffix: "المحاولة",
      pendingQuestionsBadge: "أسئلة متبقية",
      allGradedBadge: "تم التصحيح بالكامل",
      backToExams: "العودة لقائمة الامتحانات",
    },
    en: {
      pageTitle: "Exam Evaluation & Teacher Grading",
      pageSubtitle: "Evaluate submitted student exams, review auto-graded objective questions, manually grade descriptive answers, and finalize results.",
      statTotalAttempts: "Total Submissions",
      statPending: "Pending Evaluation",
      statEvaluated: "Evaluated",
      statExpired: "Expired",
      searchPlaceholder: "Search by student name, email, or exam title...",
      filterAllStatus: "All Statuses",
      filterSubmitted: "Pending Evaluation",
      filterEvaluated: "Evaluated",
      filterExpired: "Expired",
      filterAllCourses: "All Courses",
      colStudent: "Student",
      colExamCourse: "Exam & Course",
      colAttempt: "Attempt",
      colSubmittedAt: "Submitted At",
      colStatus: "Status",
      colScore: "Obtained Score",
      colPendingQuestions: "Pending Questions",
      colActions: "Actions",
      evaluateBtn: "Grade Attempt",
      reviewBtn: "Review Evaluation",
      emptyTitle: "No Submissions Found",
      emptyDesc: "No student exam attempts match the selected filter criteria.",
      clearFilters: "Clear Filters",
      loading: "Loading evaluation queue...",
      loadError: "Failed to load examination evaluation queue.",
      retry: "Retry",
      passedBadge: "PASSED",
      failedBadge: "FAILED",
      attemptSuffix: "Attempt #",
      pendingQuestionsBadge: "questions pending",
      allGradedBadge: "All graded",
      backToExams: "Back to Exams",
    },
  }[locale];

  const [queue, setQueue] = useState<EvaluationQueueItem[]>([]);
  const [courses, setCourses] = useState<AssignedCourseOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");

  const loadCourses = useCallback(async () => {
    try {
      const data = await apiFetch<AssignedCourseOption[]>("/api/v1/lms/teacher/assigned-courses");
      setCourses(data || []);
    } catch {
      // Courses fallback
    }
  }, []);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCourse) params.append("course_id", selectedCourse);
      if (selectedStatus) params.append("status", selectedStatus);

      const queryStr = params.toString() ? `?${params.toString()}` : "";
      const data = await apiFetch<EvaluationQueueItem[]>(
        `/api/v1/lms/admin/attempts/evaluation-queue${queryStr}`
      );
      setQueue(data || []);
    } catch (err: any) {
      setError(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCourse, selectedStatus, t.loadError]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  // Client-side search filtering
  const filteredQueue = queue.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const studentMatch =
      item.student_name.toLowerCase().includes(q) ||
      (item.student_email && item.student_email.toLowerCase().includes(q));
    const examMatch = item.exam_title.toLowerCase().includes(q);
    const courseMatch = item.course_title && item.course_title.toLowerCase().includes(q);
    return studentMatch || examMatch || courseMatch;
  });

  // Calculate high-level stats
  const totalSubmissions = queue.length;
  const pendingSubmissions = queue.filter(
    (q) => q.status === "SUBMITTED" || q.pending_manual_grading_count > 0
  ).length;
  const evaluatedSubmissions = queue.filter(
    (q) => q.status === "EVALUATED" && q.pending_manual_grading_count === 0
  ).length;
  const expiredSubmissions = queue.filter((q) => q.status === "EXPIRED").length;

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "—";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(locale === "en" ? "en-US" : "ur-PK", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#4A5E52] mb-1">
            <Link
              href={`/${locale}/portal/teacher/exams`}
              className="hover:text-[#0A5F42] transition-colors"
            >
              {t.backToExams}
            </Link>
            <span>/</span>
            <span className="text-[#0A5F42] font-semibold">{t.pageTitle}</span>
          </div>
          <h1 className="text-2xl font-black text-[#1C2921] tracking-tight">{t.pageTitle}</h1>
          <p className="text-xs sm:text-sm text-[#4A5E52] mt-0.5">{t.pageSubtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => loadQueue()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE6D8] bg-white text-xs font-semibold text-[#1C2921] hover:bg-[#F6F9F5] transition-colors disabled:opacity-50"
            title={t.retry}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>{t.retry}</span>
          </button>
          <Link
            href={`/${locale}/portal/teacher/exams`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#084C35] transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>{t.backToExams}</span>
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#DCE6D8] rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5E52]">{t.statTotalAttempts}</span>
            <Layers className="w-4 h-4 text-[#0A5F42]" />
          </div>
          <div className="text-2xl font-black text-[#1C2921] mt-1.5">{totalSubmissions}</div>
        </div>

        <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-2xs bg-amber-50/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-800">{t.statPending}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1.5">{pendingSubmissions}</div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-2xs bg-emerald-50/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-800">{t.statEvaluated}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-900 mt-1.5">{evaluatedSubmissions}</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-2xs bg-gray-50/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-700">{t.statExpired}</span>
            <AlertCircle className="w-4 h-4 text-gray-500" />
          </div>
          <div className="text-2xl font-black text-gray-800 mt-1.5">{expiredSubmissions}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-[#DCE6D8] rounded-xl p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-[#4A5E52]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full ps-9 pe-4 py-2 border border-[#DCE6D8] rounded-lg text-xs sm:text-sm bg-[#F6F9F5] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0A5F42] transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 -translate-y-1/2 end-3 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Course Filter */}
          <div className="w-full md:w-56">
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full py-2 px-3 border border-[#DCE6D8] rounded-lg text-xs sm:text-sm bg-white text-[#1C2921] focus:outline-none focus:ring-1 focus:ring-[#0A5F42]"
            >
              <option value="">{t.filterAllCourses}</option>
              {courses.map((c) => {
                const title =
                  locale === "en"
                    ? c.title_en || c.slug
                    : locale === "ar"
                    ? c.title_ar || c.slug
                    : c.title_ur || c.slug;
                return (
                  <option key={c.course_id} value={c.course_id}>
                    {title}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Status Filter */}
          <div className="w-full md:w-48">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full py-2 px-3 border border-[#DCE6D8] rounded-lg text-xs sm:text-sm bg-white text-[#1C2921] focus:outline-none focus:ring-1 focus:ring-[#0A5F42]"
            >
              <option value="">{t.filterAllStatus}</option>
              <option value="SUBMITTED">{t.filterSubmitted}</option>
              <option value="EVALUATED">{t.filterEvaluated}</option>
              <option value="EXPIRED">{t.filterExpired}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="bg-white border border-[#DCE6D8] rounded-xl p-12 text-center shadow-2xs">
          <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#1C2921]">{t.loading}</p>
        </div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-xl p-8 text-center shadow-2xs">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-red-800 mb-3">{error}</p>
          <button
            onClick={() => loadQueue()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      ) : filteredQueue.length === 0 ? (
        <div className="bg-white border border-[#DCE6D8] rounded-xl p-12 text-center shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#1C2921]">{t.emptyTitle}</h3>
          <p className="text-xs sm:text-sm text-[#4A5E52] max-w-md mx-auto">{t.emptyDesc}</p>
          {(searchQuery || selectedCourse || selectedStatus) && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCourse("");
                setSelectedStatus("");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#DCE6D8] text-xs font-semibold text-[#0A5F42] hover:bg-[#F6F9F5]"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.clearFilters}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#DCE6D8] rounded-xl shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F6F9F5] border-b border-[#DCE6D8] text-[#4A5E52]">
                  <th className="py-3 px-4 text-start font-bold">{t.colStudent}</th>
                  <th className="py-3 px-4 text-start font-bold">{t.colExamCourse}</th>
                  <th className="py-3 px-4 text-center font-bold">{t.colAttempt}</th>
                  <th className="py-3 px-4 text-start font-bold">{t.colSubmittedAt}</th>
                  <th className="py-3 px-4 text-center font-bold">{t.colStatus}</th>
                  <th className="py-3 px-4 text-center font-bold">{t.colScore}</th>
                  <th className="py-3 px-4 text-center font-bold">{t.colPendingQuestions}</th>
                  <th className="py-3 px-4 text-end font-bold">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D8]/60">
                {filteredQueue.map((item) => {
                  const isPending =
                    item.status === "SUBMITTED" || item.pending_manual_grading_count > 0;
                  const isEvaluated = item.status === "EVALUATED";
                  const isExpired = item.status === "EXPIRED";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F6F9F5]/80 transition-colors group text-[#1C2921]"
                    >
                      {/* Student info */}
                      <td className="py-3.5 px-4 text-start">
                        <div className="font-bold text-[#1C2921] flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[#0A5F42]" />
                          <span>{item.student_name}</span>
                        </div>
                        {item.student_email && (
                          <div className="text-[11px] text-[#4A5E52] mt-0.5">
                            {item.student_email}
                          </div>
                        )}
                      </td>

                      {/* Exam & Course */}
                      <td className="py-3.5 px-4 text-start">
                        <div className="font-bold text-[#1C2921] line-clamp-1">
                          {item.exam_title}
                        </div>
                        {item.course_title && (
                          <div className="text-[11px] text-[#4A5E52] flex items-center gap-1 mt-0.5">
                            <GraduationCap className="w-3 h-3 text-[#0A5F42]" />
                            <span className="line-clamp-1">{item.course_title}</span>
                          </div>
                        )}
                      </td>

                      {/* Attempt Number */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-gray-100 text-gray-800">
                          #{item.attempt_number}
                        </span>
                      </td>

                      {/* Submitted At */}
                      <td className="py-3.5 px-4 text-start text-[11px] text-[#4A5E52]">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-gray-400" />
                          <span>{formatDate(item.submitted_at || item.started_at)}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>{t.filterSubmitted}</span>
                          </span>
                        ) : isEvaluated ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{t.filterEvaluated}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-800 border border-gray-300">
                            <AlertCircle className="w-3 h-3 text-gray-500" />
                            <span>{t.filterExpired}</span>
                          </span>
                        )}
                      </td>

                      {/* Score */}
                      <td className="py-3.5 px-4 text-center">
                        {isEvaluated || item.obtained_marks !== null ? (
                          <div>
                            <span className="font-extrabold text-[#1C2921]">
                              {item.obtained_marks ?? 0}
                            </span>
                            <span className="text-gray-400 font-normal"> / {item.total_marks}</span>
                            {item.percentage !== null && item.percentage !== undefined && (
                              <div className="text-[11px] font-bold mt-0.5">
                                <span
                                  className={
                                    item.is_passed
                                      ? "text-emerald-700 font-extrabold"
                                      : "text-red-600 font-extrabold"
                                  }
                                >
                                  {item.percentage}% ({item.is_passed ? t.passedBadge : t.failedBadge})
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      {/* Pending manual count */}
                      <td className="py-3.5 px-4 text-center">
                        {item.pending_manual_grading_count > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <span>{item.pending_manual_grading_count}</span>
                            <span className="hidden sm:inline">{t.pendingQuestionsBadge}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t.allGradedBadge}</span>
                          </span>
                        )}
                      </td>

                      {/* Action Button */}
                      <td className="py-3.5 px-4 text-end">
                        <Link
                          href={`/${locale}/portal/teacher/exams/evaluation/${item.id}`}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                            isPending
                              ? "bg-amber-600 hover:bg-amber-700 text-white"
                              : "bg-[#0A5F42] hover:bg-[#084C35] text-white"
                          }`}
                        >
                          {isPending ? (
                            <>
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{t.evaluateBtn}</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.reviewBtn}</span>
                            </>
                          )}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
