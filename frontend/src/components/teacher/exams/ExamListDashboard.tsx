"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import {
  ClipboardCheck,
  Plus,
  Search,
  Filter,
  Eye,
  Edit3,
  Trash2,
  Lock,
  Send,
  Clock,
  Award,
  Layers,
  AlertCircle,
  Loader2,
  X,
  RefreshCw,
  BookOpen,
} from "lucide-react";
import ExamPreviewModal, { ExamPreviewData } from "./ExamPreviewModal";

export interface ExamListItem {
  id: string;
  title: string;
  description?: string | null;
  course_id: string;
  module_id?: string | null;
  lesson_id?: string | null;
  duration_minutes: number;
  total_marks: number;
  passing_percentage: number;
  attempt_limit: number;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED" | string;
  questions_count: number;
  created_at: string;
  updated_at: string;
}

interface AssignedCourseOption {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
}

interface ExamListDashboardProps {
  locale: Locale;
}

export default function ExamListDashboard({ locale }: ExamListDashboardProps) {
  const { user } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitle: "امتحانات و ٹیسٹ (Examinations)",
      pageSubtitle: "اکیڈمی کے طلبہ کے لیے امتحانی پرچے تشکیل دیں، نمبرات اور پاسنگ تناسب مقرر کریں۔",
      createBtn: "نیا امتحان بنائیں",
      statTotalExams: "کل امتحانات",
      statPublished: "شائع شدہ",
      statDrafts: "مسودات (Drafts)",
      statQuestions: "شامل سوالات",
      searchPlaceholder: "امتحان کا عنوان تلاش کریں...",
      filterAllStatus: "تمام صورتیں (All Status)",
      filterDraft: "مسودہ (Draft)",
      filterPublished: "شائع شدہ (Published)",
      filterUnpublished: "غیر شائع شدہ",
      filterArchived: "محفوظ شدہ (Archived)",
      filterAllCourses: "تمام کورسز",
      colTitle: "امتحان کا عنوان اور کورس",
      colDuration: "دورانیہ",
      colMarks: "نمبرات و پاسنگ",
      colQuestions: "سوالات",
      colStatus: "حیثیت",
      colActions: "اقدامات",
      editBtn: "تدوین",
      previewBtn: "پیش نظارہ",
      deleteBtn: "حذف کریں",
      publishBtn: "شائع کریں",
      unpublishBtn: "غیر شائع کریں",
      emptyTitle: "کوئی امتحان نہیں ملا",
      emptyDesc: "آپ کے تدریسی کورسز کے لیے ابھی کوئی امتحانی پرچہ نہیں بنایا گیا۔ آپ نیا امتحان تشکیل دے سکتے ہیں۔",
      createFirstExam: "پہلا امتحان تشکیل دیں",
      confirmDeleteTitle: "امتحان حذف کریں؟",
      confirmDeleteDesc: "کیا آپ واقعی اس امتحانی پرچے کو حذف کرنا چاہتے ہیں؟ اگر طلبہ کے امتحانی پرچے موجود ہوں تو اسے حذف کرنے کے بجائے آرکائیو کیا جانا چاہیے۔",
      cancel: "منسوخ کریں",
      confirmDelete: "ہاں، حذف کریں",
      loading: "امتحانات لوڈ ہو رہے ہیں...",
      loadError: "امتحانات کی تفصیلات حاصل نہ ہو سکیں۔",
      retry: "دوبارہ کوشش کریں",
      minutesSuffix: "منٹ",
      teacherPublishNotice: "امتحان کی حتمی اشاعت کے لیے اکیڈمک ایڈمنسٹریٹر کی منظوری درکار ہے۔",
    },
    ar: {
      pageTitle: "الامتحانات والاختبارات (Examinations)",
      pageSubtitle: "إعداد نماذج الاختبارات الأكاديمية، تحديد الدرجات، ونسب النجاح للطلاب.",
      createBtn: "إنشاء امتحان جديد",
      statTotalExams: "إجمالي الامتحانات",
      statPublished: "المنشورة",
      statDrafts: "المسودات",
      statQuestions: "إجمالي الأسئلة",
      searchPlaceholder: "بحث في عنوان الامتحان...",
      filterAllStatus: "جميع الحالات",
      filterDraft: "مسودة (Draft)",
      filterPublished: "منشور (Published)",
      filterUnpublished: "غير منشور",
      filterArchived: "مؤرشف (Archived)",
      filterAllCourses: "جميع المقررات",
      colTitle: "عنوان الامتحان والمقرر",
      colDuration: "المدة",
      colMarks: "الدرجات والنجاح",
      colQuestions: "الأسئلة",
      colStatus: "الحالة",
      colActions: "الإجراءات",
      editBtn: "تعديل",
      previewBtn: "معاينة",
      deleteBtn: "حذف",
      publishBtn: "نشر",
      unpublishBtn: "إلغاء النشر",
      emptyTitle: "لا توجد اختبارات مسجلة",
      emptyDesc: "لم يتم إنشاء أي اختبارات لمقرراتكم حتى الآن. يمكنك البدء بإنشاء اختبار جديد.",
      createFirstExam: "إنشاء أول اختبار",
      confirmDeleteTitle: "حذف الامتحان؟",
      confirmDeleteDesc: "هل أنت متأكد من رغبتك في حذف هذا الامتحان؟ في حال وجود محاولات سابقة للطلاب يجب أرشفته بدلاً من حذفه.",
      cancel: "إلغاء",
      confirmDelete: "نعم، حذف",
      loading: "جارٍ تحميل الاختبارات...",
      loadError: "تعذر تحميل قائمة الاختبارات.",
      retry: "إعادة المحاولة",
      minutesSuffix: "دقيقة",
      teacherPublishNotice: "يتطلب نشر الامتحان اعتماد الإدارة الأكاديمية.",
    },
    en: {
      pageTitle: "Examinations",
      pageSubtitle: "Author examinations, configure scoring benchmarks, and set server-authoritative timings.",
      createBtn: "Create New Exam",
      statTotalExams: "Total Exams",
      statPublished: "Published",
      statDrafts: "Drafts",
      statQuestions: "Total Questions",
      searchPlaceholder: "Search exam title...",
      filterAllStatus: "All Statuses",
      filterDraft: "Draft",
      filterPublished: "Published",
      filterUnpublished: "Unpublished",
      filterArchived: "Archived",
      filterAllCourses: "All Courses",
      colTitle: "Exam Title & Course",
      colDuration: "Duration",
      colMarks: "Marks & Passing",
      colQuestions: "Questions",
      colStatus: "Status",
      colActions: "Actions",
      editBtn: "Edit",
      previewBtn: "Preview",
      deleteBtn: "Delete",
      publishBtn: "Publish",
      unpublishBtn: "Unpublish",
      emptyTitle: "No Examinations Found",
      emptyDesc: "No examinations have been created for your courses yet. You can build your first exam now.",
      createFirstExam: "Create First Exam",
      confirmDeleteTitle: "Delete Examination?",
      confirmDeleteDesc: "Are you sure you want to delete this examination? If student attempts already exist, archive it instead of deleting.",
      cancel: "Cancel",
      confirmDelete: "Yes, Delete",
      loading: "Loading examinations...",
      loadError: "Failed to load examinations.",
      retry: "Retry",
      minutesSuffix: "mins",
      teacherPublishNotice: "Publishing exams requires Academic Administration approval.",
    },
  }[locale];

  const canPublish =
    user?.roles?.some((r) => ["SUPER_ADMIN", "ADMIN", "ACADEMIC_MANAGER"].includes(r)) ?? false;

  // State
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [courses, setCourses] = useState<AssignedCourseOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [courseFilter, setCourseFilter] = useState("ALL");

  // Preview Modal State
  const [previewExam, setPreviewExam] = useState<ExamPreviewData | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Delete State
  const [examToDelete, setExamToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load Exams and Courses
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [coursesData, examsData] = await Promise.all([
        apiFetch<AssignedCourseOption[]>("/api/v1/lms/admin/assigned-courses").catch(() => []),
        apiFetch<ExamListItem[]>("/api/v1/lms/admin/exams").catch(() => []),
      ]);
      setCourses(coursesData);
      setExams(examsData);
    } catch (err: any) {
      setErrorMessage(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handle Preview Action: fetch full exam with questions
  const handleOpenPreview = async (examId: string) => {
    setIsLoadingPreview(true);
    try {
      const fullExam = await apiFetch<ExamPreviewData>(`/api/v1/lms/admin/exams/${examId}`);
      setPreviewExam(fullExam);
      setIsPreviewOpen(true);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load exam preview.");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  // Handle Delete Exam
  const handleConfirmDelete = async () => {
    if (!examToDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await apiFetch(`/api/v1/lms/admin/exams/${examToDelete}`, {
        method: "DELETE",
      });
      setExams((prev) => prev.filter((e) => e.id !== examToDelete));
      setExamToDelete(null);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to delete exam.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle Publish / Unpublish (Admin & Managers only)
  const handleTogglePublish = async (examId: string, action: "publish" | "unpublish") => {
    setErrorMessage(null);
    try {
      const updated = await apiFetch<any>(`/api/v1/lms/admin/exams/${examId}/${action}`, {
        method: "POST",
      });
      setExams((prev) => prev.map((e) => (e.id === examId ? { ...e, status: updated.status } : e)));
    } catch (err: any) {
      setErrorMessage(err?.message || `Failed to ${action} exam.`);
    }
  };

  // Aggregated Stats
  const totalExams = exams.length;
  const publishedExams = exams.filter((e) => e.status === "PUBLISHED").length;
  const draftExams = exams.filter((e) => e.status === "DRAFT").length;
  const totalQuestions = exams.reduce((acc, e) => acc + (e.questions_count || 0), 0);

  // Filtered List
  const filteredExams = exams.filter((e) => {
    if (searchQuery.trim() && !e.title.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (statusFilter !== "ALL" && e.status !== statusFilter) {
      return false;
    }
    if (courseFilter !== "ALL" && e.course_id !== courseFilter) {
      return false;
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-300">
            {t.filterPublished}
          </span>
        );
      case "UNPUBLISHED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-300">
            {t.filterUnpublished}
          </span>
        );
      case "ARCHIVED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-stone-100 text-stone-700 border border-stone-300">
            {t.filterArchived}
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-300">
            {t.filterDraft}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Banner */}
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
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href={`/${locale}/portal/teacher/exams/evaluation`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <Award className="w-4 h-4 text-yellow-300" />
            <span>{locale === "en" ? "Evaluation Queue" : locale === "ar" ? "قائمة التقييم" : "جانچ کی قطار"}</span>
          </Link>
          <Link
            href={`/${locale}/portal/teacher/exams/new`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0A5F42] hover:bg-[#F6F9F5] text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.createBtn}</span>
          </Link>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{totalExams}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statTotalExams}</div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{publishedExams}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statPublished}</div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{draftExams}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statDrafts}</div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-[#1C2921]">{totalQuestions}</div>
            <div className="text-[11px] font-semibold text-[#4A5E52]">{t.statQuestions}</div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="p-1 rounded-md text-red-700 hover:bg-red-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full ps-9 pe-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
          >
            <option value="ALL">{t.filterAllStatus}</option>
            <option value="DRAFT">{t.filterDraft}</option>
            <option value="PUBLISHED">{t.filterPublished}</option>
            <option value="UNPUBLISHED">{t.filterUnpublished}</option>
            <option value="ARCHIVED">{t.filterArchived}</option>
          </select>
        </div>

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
      </div>

      {/* Exam List Table / Cards */}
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
              href={`/${locale}/portal/teacher/exams/new`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t.createFirstExam}</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredExams.map((exam) => {
            const courseObj = courses.find((c) => c.course_id === exam.course_id);
            const courseTitle =
              locale === "ur"
                ? courseObj?.title_ur || courseObj?.title_en || exam.course_id.slice(0, 8)
                : locale === "ar"
                ? courseObj?.title_ar || courseObj?.title_en || exam.course_id.slice(0, 8)
                : courseObj?.title_en || exam.course_id.slice(0, 8);

            return (
              <div
                key={exam.id}
                className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs hover:border-[#0A5F42]/30 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                {/* Title and Metadata */}
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {getStatusBadge(exam.status)}
                    <span className="text-[11px] font-semibold text-[#0A5F42] bg-[#EAF2E7] px-2.5 py-0.5 rounded-md">
                      {courseTitle}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#1C2921] truncate">
                    {exam.title}
                  </h3>
                  {exam.description && (
                    <p className="text-xs text-[#4A5E52] line-clamp-1">{exam.description}</p>
                  )}
                </div>

                {/* Score & Time Badges */}
                <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                  <div className="flex items-center gap-1.5 text-[#1C2921]">
                    <Clock className="w-3.5 h-3.5 text-[#0A5F42]" />
                    <span className="font-bold">
                      {exam.duration_minutes} {t.minutesSuffix}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[#1C2921]">
                    <Award className="w-3.5 h-3.5 text-amber-600" />
                    <span className="font-bold">
                      {exam.total_marks} ({exam.passing_percentage}%)
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[#1C2921]">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-bold">{exam.questions_count}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(exam.id)}
                    className="p-2 rounded-xl text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                    title={t.previewBtn}
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <Link
                    href={`/${locale}/portal/teacher/exams/${exam.id}`}
                    className="p-2 rounded-xl text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                    title={t.editBtn}
                  >
                    <Edit3 className="w-4 h-4" />
                  </Link>

                  {/* Publish/Unpublish for managers */}
                  {canPublish && (
                    <>
                      {exam.status !== "PUBLISHED" ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(exam.id, "publish")}
                          className="p-2 rounded-xl text-emerald-600 hover:bg-emerald-50 transition-colors"
                          title={t.publishBtn}
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(exam.id, "unpublish")}
                          className="p-2 rounded-xl text-amber-600 hover:bg-amber-50 transition-colors"
                          title={t.unpublishBtn}
                        >
                          <Lock className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setExamToDelete(exam.id)}
                    className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title={t.deleteBtn}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {examToDelete && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DCE6D8] space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#1C2921]">
              {t.confirmDeleteTitle}
            </h3>
            <p className="text-xs text-[#4A5E52] leading-relaxed">
              {t.confirmDeleteDesc}
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setExamToDelete(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
              >
                {t.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewExam && (
        <ExamPreviewModal
          locale={locale}
          isOpen={isPreviewOpen}
          onClose={() => {
            setIsPreviewOpen(false);
            setPreviewExam(null);
          }}
          exam={previewExam}
        />
      )}
    </div>
  );
}
