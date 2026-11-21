"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import {
  FileText,
  Save,
  ArrowLeft,
  ArrowRight,
  Eye,
  CheckCircle,
  AlertCircle,
  Loader2,
  Clock,
  Layers,
  Award,
  Shield,
  Shuffle,
  Calendar,
  Lock,
  Globe,
  Send,
} from "lucide-react";
import ExamQuestionSelector from "./ExamQuestionSelector";
import ExamPreviewModal, { ExamPreviewData, ExamQuestionDetail } from "./ExamPreviewModal";

interface AssignedCourseOption {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
}

interface CourseModuleOption {
  id: string;
  title: string;
  order_index: number;
  lessons: Array<{
    id: string;
    title: string;
    order_index: number;
  }>;
}

interface CourseDetailResponse {
  id: string;
  modules: CourseModuleOption[];
}

interface ExamBuilderProps {
  locale: Locale;
  examId?: string; // If provided, edit mode; otherwise, create mode
}

export default function ExamBuilder({ locale, examId }: ExamBuilderProps) {
  const router = useRouter();
  const { user } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitleNew: "نیا امتحانی پرچہ مرتب کریں (Exam Builder)",
      pageTitleEdit: "امتحانی پرچے کی تدوین (Edit Exam)",
      backToExams: "تمام امتحانات کی فہرست",
      tabSettings: "1. امتحانی قواعد و ترتیبات",
      tabQuestions: "2. امتحانی سوالات اور نمبرات",
      titleLabel: "امتحان کا عنوان",
      titlePlaceholder: "مثلاً: ششماہی امتحانی پرچہ - عقائد و فقہ",
      descLabel: "امتحانی ہدایات / تفصیل (Instructions)",
      descPlaceholder: "طلبہ کے لیے لازمی ہدایات...",
      courseLabel: "متعلقہ کورس",
      courseSelectPrompt: "-- کورس کا انتخاب کریں --",
      moduleLabel: "متعلقہ ماڈیول (اختیاری)",
      moduleSelectPrompt: "-- پورا کورس (تمام ماڈیولز) --",
      lessonLabel: "متعلقہ سبق (اختیاری)",
      lessonSelectPrompt: "-- پورا ماڈیول --",
      durationLabel: "امتحانی دورانیہ (منٹ)",
      totalMarksLabel: "کل نمبرات (Total Marks)",
      passingLabel: "کامیابی کا تناسب (Passing %)",
      attemptLimitLabel: "امتحانی مواقع (0 برائے لامحدود)",
      randomizationTitle: "امتحانی شفافیت اور بے ترتیبی (Anti-Cheat / Randomization)",
      shuffleQuestionsLabel: "سوالات کی ترتیب بے ترتیب کریں (Shuffle Questions)",
      shuffleOptionsLabel: "جوابی اختیارات کی ترتیب بے ترتیب کریں (Shuffle Options)",
      datesTitle: "دستیابی کا دورانیہ (Exam Window)",
      startDateLabel: "شروع ہونے کا وقت (Start Time)",
      endDateLabel: "اختتام کا وقت (End Time)",
      saveBtn: "امتحان محفوظ کریں",
      savingBtn: "محفوظ ہو رہا ہے...",
      previewBtn: "پیش نظارہ دیکھیں",
      publishBtn: "امتحان شائع کریں",
      unpublishBtn: "امتحان غیر شائع کریں",
      teacherPublishNotice: "امتحان کی حتمی اشاعت کے لیے اکیڈمک ایڈمنسٹریٹر کی منظوری درکار ہے۔",
      saveSuccess: "امتحان کامیابی سے محفوظ ہو گیا۔",
      publishSuccess: "امتحان کامیابی سے شائع کر دیا گیا۔",
      unpublishSuccess: "امتحان غیر شائع کر دیا گیا۔",
      validationTitle: "امتحان کا عنوان اور کورس کا انتخاب لازمی ہے۔",
      validationMarks: "کل نمبرات کم از کم 1.0 ہونے چاہئیں۔",
      saveFirstNotice: "سوالات منسلک کرنے سے پہلے بنیادی ترتیبات محفوظ کریں۔",
      statusDraft: "مسودہ (Draft)",
      statusPublished: "شائع شدہ (Published)",
      statusUnpublished: "غیر شائع شدہ (Unpublished)",
      statusArchived: "محفوظ شدہ (Archived)",
      loading: "امتحان کی تفصیلات لوڈ ہو رہی ہیں...",
      loadError: "امتحان کی تفصیلات حاصل نہ ہو سکیں۔",
    },
    ar: {
      pageTitleNew: "إنشاء اختبار أكاديمي جديد (Exam Builder)",
      pageTitleEdit: "تعديل الاختبار الأكاديمي (Edit Exam)",
      backToExams: "العودة لقائمة الامتحانات",
      tabSettings: "1. إعدادات وقواعد الامتحان",
      tabQuestions: "2. أسئلة الامتحان والدرجات",
      titleLabel: "عنوان الامتحان",
      titlePlaceholder: "مثال: الاختبار النصفي لمقرر العقيدة والفقه",
      descLabel: "تعليمات وتفاصيل الامتحان (Instructions)",
      descPlaceholder: "تعليمات هامة للطلاب قبل البدء...",
      courseLabel: "المقرر الدراسي المرتبط",
      courseSelectPrompt: "-- اختر المقرر --",
      moduleLabel: "الوحدة الدراسية (اختياري)",
      moduleSelectPrompt: "-- كامل المقرر (جميع الوحدات) --",
      lessonLabel: "الدرس المرتبط (اختياري)",
      lessonSelectPrompt: "-- كامل الوحدة --",
      durationLabel: "مدة الاختبار (بالدقائق)",
      totalMarksLabel: "إجمالي الدرجات (Total Marks)",
      passingLabel: "نسبة النجاح (Passing %)",
      attemptLimitLabel: "عدد المحاولات المسموحة (0 لغير المحدود)",
      randomizationTitle: "النزاهة الأكاديمية والخلط العشوائي (Anti-Cheat)",
      shuffleQuestionsLabel: "خلط ترتيب الأسئلة عشوائياً (Shuffle Questions)",
      shuffleOptionsLabel: "خلط خيارات الإجابة عشوائياً (Shuffle Options)",
      datesTitle: "فترة إتاحة الاختبار (Exam Window)",
      startDateLabel: "تاريخ ووقت البدء (Start Time)",
      endDateLabel: "تاريخ ووقت الانتهاء (End Time)",
      saveBtn: "حفظ الاختبار",
      savingBtn: "جارٍ الحفظ...",
      previewBtn: "معاينة الامتحان",
      publishBtn: "نشر الامتحان",
      unpublishBtn: "إلغاء النشر",
      teacherPublishNotice: "يتطلب نشر الامتحان مراجعة واعتماد الإدارة الأكاديمية.",
      saveSuccess: "تم حفظ الاختبار بنجاح.",
      publishSuccess: "تم نشر الاختبار بنجاح.",
      unpublishSuccess: "تم إلغاء نشر الاختبار بنجاح.",
      validationTitle: "عنوان الامتحان وتحديد المقرر إلزامي.",
      validationMarks: "يجب ألا تقل الدرجة الكلية عن 1.0.",
      saveFirstNotice: "يرجى حفظ الإعدادات الأساسية أولاً قبل إضافة الأسئلة.",
      statusDraft: "مسودة (Draft)",
      statusPublished: "منشور (Published)",
      statusUnpublished: "غير منشور (Unpublished)",
      statusArchived: "مؤرشف (Archived)",
      loading: "جارٍ تحميل بيانات الامتحان...",
      loadError: "تعذر تحميل بيانات الامتحان.",
    },
    en: {
      pageTitleNew: "Create New Examination",
      pageTitleEdit: "Edit Examination",
      backToExams: "Back to Examinations",
      tabSettings: "1. Exam Rules & Configuration",
      tabQuestions: "2. Questions & Ordering",
      titleLabel: "Exam Title",
      titlePlaceholder: "e.g., Midterm Assessment - Islamic Jurisprudence",
      descLabel: "Exam Description / Instructions",
      descPlaceholder: "Mandatory instructions for taking this exam...",
      courseLabel: "Associated Course",
      courseSelectPrompt: "-- Select Course --",
      moduleLabel: "Curriculum Module (Optional)",
      moduleSelectPrompt: "-- Entire Course (All Modules) --",
      lessonLabel: "Curriculum Lesson (Optional)",
      lessonSelectPrompt: "-- Entire Module --",
      durationLabel: "Duration (Minutes)",
      totalMarksLabel: "Total Marks",
      passingLabel: "Passing Percentage (%)",
      attemptLimitLabel: "Attempt Limit (0 = Unlimited)",
      randomizationTitle: "Academic Integrity & Randomization",
      shuffleQuestionsLabel: "Shuffle Questions Order",
      shuffleOptionsLabel: "Shuffle Options Order",
      datesTitle: "Availability Window",
      startDateLabel: "Available From (Start Time)",
      endDateLabel: "Available Until (End Time)",
      saveBtn: "Save Examination",
      savingBtn: "Saving...",
      previewBtn: "Faculty Preview",
      publishBtn: "Publish Exam",
      unpublishBtn: "Unpublish Exam",
      teacherPublishNotice: "Publishing exams requires Academic Administration approval.",
      saveSuccess: "Examination saved successfully.",
      publishSuccess: "Examination published successfully.",
      unpublishSuccess: "Examination unpublished successfully.",
      validationTitle: "Exam title and course selection are required.",
      validationMarks: "Total marks must be at least 1.0.",
      saveFirstNotice: "Please save exam configuration before adding questions.",
      statusDraft: "Draft",
      statusPublished: "Published",
      statusUnpublished: "Unpublished",
      statusArchived: "Archived",
      loading: "Loading exam details...",
      loadError: "Failed to load examination details.",
    },
  }[locale];

  // RBAC permission check: Only SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER can publish
  const canPublish =
    user?.roles?.some((r) => ["SUPER_ADMIN", "ADMIN", "ACADEMIC_MANAGER"].includes(r)) ?? false;

  // Active Tab: "settings" | "questions"
  const [activeTab, setActiveTab] = useState<"settings" | "questions">("settings");

  // Form State
  const [currentExamId, setCurrentExamId] = useState<string | undefined>(examId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState("");
  const [moduleId, setModuleId] = useState<string>("");
  const [lessonId, setLessonId] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [totalMarks, setTotalMarks] = useState<number>(100.0);
  const [passingPercentage, setPassingPercentage] = useState<number>(50.0);
  const [attemptLimit, setAttemptLimit] = useState<number>(1);
  const [startAt, setStartAt] = useState<string>("");
  const [endAt, setEndAt] = useState<string>("");
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(false);
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(false);
  const [examStatus, setExamStatus] = useState<string>("DRAFT");

  // Questions Attached
  const [attachedQuestions, setAttachedQuestions] = useState<ExamQuestionDetail[]>([]);

  // Courses and Modules
  const [assignedCourses, setAssignedCourses] = useState<AssignedCourseOption[]>([]);
  const [courseModules, setCourseModules] = useState<CourseModuleOption[]>([]);

  // UI States
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(examId));
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  // 1. Load Assigned Courses
  useEffect(() => {
    async function fetchAssignedCourses() {
      try {
        const data = await apiFetch<AssignedCourseOption[]>("/api/v1/lms/admin/assigned-courses");
        setAssignedCourses(data);
      } catch (err) {
        console.error("Error loading assigned courses", err);
      }
    }
    fetchAssignedCourses();
  }, []);

  // 2. Load Modules when Course ID Changes
  useEffect(() => {
    async function fetchCourseModules() {
      if (!courseId) {
        setCourseModules([]);
        return;
      }
      try {
        const data = await apiFetch<CourseDetailResponse>(`/api/v1/lms/admin/courses/${courseId}`);
        setCourseModules(data.modules || []);
      } catch (err) {
        // Module load fallback
        setCourseModules([]);
      }
    }
    fetchCourseModules();
  }, [courseId]);

  // 3. Load Exam Details (if in Edit mode)
  const loadExamDetails = useCallback(async (id: string) => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      const data = await apiFetch<any>(`/api/v1/lms/admin/exams/${id}`);
      setTitle(data.title || "");
      setDescription(data.description || "");
      setCourseId(data.course_id || "");
      setModuleId(data.module_id || "");
      setLessonId(data.lesson_id || "");
      setDurationMinutes(data.duration_minutes ?? 30);
      setTotalMarks(data.total_marks ?? 100.0);
      setPassingPercentage(data.passing_percentage ?? 50.0);
      setAttemptLimit(data.attempt_limit ?? 1);
      setShuffleQuestions(Boolean(data.shuffle_questions));
      setShuffleOptions(Boolean(data.shuffle_options));
      setExamStatus(data.status || "DRAFT");

      // Format ISO datetimes to datetime-local values
      if (data.start_at) {
        setStartAt(new Date(data.start_at).toISOString().slice(0, 16));
      }
      if (data.end_at) {
        setEndAt(new Date(data.end_at).toISOString().slice(0, 16));
      }

      setAttachedQuestions(data.exam_questions || []);
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || t.loadError });
    } finally {
      setIsLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    if (examId) {
      loadExamDetails(examId);
    }
  }, [examId, loadExamDetails]);

  // Selected module lessons list
  const selectedModuleObj = courseModules.find((m) => m.id === moduleId);
  const moduleLessons = selectedModuleObj?.lessons || [];

  // Handle Save (Create or Update)
  const handleSaveExam = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim() || !courseId) {
      setStatusMessage({ type: "error", text: t.validationTitle });
      return;
    }
    if (totalMarks < 1.0) {
      setStatusMessage({ type: "error", text: t.validationMarks });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      const payload: any = {
        title: title.trim(),
        description: description.trim() || null,
        module_id: moduleId || null,
        lesson_id: lessonId || null,
        duration_minutes: Number(durationMinutes),
        total_marks: Number(totalMarks),
        passing_percentage: Number(passingPercentage),
        attempt_limit: Number(attemptLimit),
        start_at: startAt ? new Date(startAt).toISOString() : null,
        end_at: endAt ? new Date(endAt).toISOString() : null,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
      };

      if (!currentExamId) {
        // Create Mode
        payload.course_id = courseId;
        const created = await apiFetch<any>("/api/v1/lms/admin/exams", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setCurrentExamId(created.id);
        setExamStatus(created.status);
        setStatusMessage({ type: "success", text: t.saveSuccess });
        // Automatically switch to Questions tab after creation
        setActiveTab("questions");
        // Update URL cleanly without full reload
        router.replace(`/${locale}/portal/teacher/exams/${created.id}`);
      } else {
        // Update Mode
        const updated = await apiFetch<any>(`/api/v1/lms/admin/exams/${currentExamId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setExamStatus(updated.status);
        setStatusMessage({ type: "success", text: t.saveSuccess });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || "Failed to save exam." });
    } finally {
      setIsSaving(false);
    }
  };

  // Publish / Unpublish Action (Manager role only)
  const handleTogglePublish = async (action: "publish" | "unpublish") => {
    if (!currentExamId) return;
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const updated = await apiFetch<any>(
        `/api/v1/lms/admin/exams/${currentExamId}/${action}`,
        { method: "POST" }
      );
      setExamStatus(updated.status);
      setStatusMessage({
        type: "success",
        text: action === "publish" ? t.publishSuccess : t.unpublishSuccess,
      });
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || `Failed to ${action} exam.` });
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-300">
            {t.statusPublished}
          </span>
        );
      case "UNPUBLISHED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-800 border border-amber-300">
            {t.statusUnpublished}
          </span>
        );
      case "ARCHIVED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-stone-100 text-stone-700 border border-stone-300">
            {t.statusArchived}
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-700 border border-slate-300">
            {t.statusDraft}
          </span>
        );
    }
  };

  // Preview Data Object
  const previewData: ExamPreviewData | null = currentExamId
    ? {
        id: currentExamId,
        title,
        description,
        course_id: courseId,
        module_id: moduleId || null,
        lesson_id: lessonId || null,
        duration_minutes: durationMinutes,
        total_marks: totalMarks,
        passing_percentage: passingPercentage,
        attempt_limit: attemptLimit,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
        status: examStatus,
        exam_questions: attachedQuestions,
      }
    : null;

  if (isLoading) {
    return (
      <div className="p-16 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto" />
        <p className="text-xs text-[#4A5E52]">{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/${locale}/portal/teacher/exams`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
          >
            {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{t.backToExams}</span>
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-[#1C2921]">
              {currentExamId ? t.pageTitleEdit : t.pageTitleNew}
            </h1>
            {getStatusBadge(examStatus)}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {currentExamId && (
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DCE6D8] text-xs font-bold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors shadow-xs"
            >
              <Eye className="w-4 h-4" />
              <span>{t.previewBtn}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSaveExam()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? t.savingBtn : t.saveBtn}</span>
          </button>

          {/* Academic Manager / Super Admin Publish Buttons */}
          {canPublish && currentExamId && (
            <>
              {examStatus !== "PUBLISHED" ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleTogglePublish("publish")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.publishBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleTogglePublish("unpublish")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
                >
                  <Lock className="w-4 h-4" />
                  <span>{t.unpublishBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Teacher Publish Notice Banner (when user is Teacher) */}
      {!canPublish && (
        <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-900 text-xs flex items-center gap-2.5">
          <Shield className="w-4 h-4 text-blue-700 shrink-0" />
          <span>{t.teacherPublishNotice}</span>
        </div>
      )}

      {/* Status Alert Notification */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === "success" ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="p-1 text-stone-500 hover:text-stone-800"
          >
            ×
          </button>
        </div>
      )}

      {/* Tabs Header */}
      <div className="flex items-center gap-2 border-b border-[#DCE6D8]">
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "settings"
              ? "border-[#0A5F42] text-[#0A5F42]"
              : "border-transparent text-[#718779] hover:text-[#1C2921]"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{t.tabSettings}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!currentExamId) {
              setStatusMessage({ type: "error", text: t.saveFirstNotice });
              return;
            }
            setActiveTab("questions");
          }}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "questions"
              ? "border-[#0A5F42] text-[#0A5F42]"
              : "border-transparent text-[#718779] hover:text-[#1C2921]"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t.tabQuestions}</span>
          {attachedQuestions.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#EAF2E7] text-[#0A5F42]">
              {attachedQuestions.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: Configuration Form */}
      {activeTab === "settings" && (
        <form onSubmit={handleSaveExam} className="space-y-6">
          {/* Main Info Card */}
          <div className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                {t.titleLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.titlePlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                {t.descLabel}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.descPlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden resize-y font-medium leading-relaxed"
              />
            </div>

            {/* Course, Module, Lesson Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#DCE6D8]">
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.courseLabel} <span className="text-red-500">*</span>
                </label>
                <select
                  value={courseId}
                  disabled={Boolean(currentExamId)} // Cannot change course once created
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    setModuleId("");
                    setLessonId("");
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-semibold disabled:opacity-60"
                  required
                >
                  <option value="">{t.courseSelectPrompt}</option>
                  {assignedCourses.map((c) => (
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
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.moduleLabel}
                </label>
                <select
                  value={moduleId}
                  onChange={(e) => {
                    setModuleId(e.target.value);
                    setLessonId("");
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                >
                  <option value="">{t.moduleSelectPrompt}</option>
                  {courseModules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.lessonLabel}
                </label>
                <select
                  value={lessonId}
                  onChange={(e) => setLessonId(e.target.value)}
                  disabled={!moduleId}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium disabled:opacity-50"
                >
                  <option value="">{t.lessonSelectPrompt}</option>
                  {moduleLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Academic Rules & Scoring Card */}
          <div className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-5">
            <h3 className="text-sm font-extrabold text-[#0A5F42] flex items-center gap-2">
              <Award className="w-4 h-4" />
              <span>{t.tabSettings}</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.durationLabel}
                </label>
                <input
                  type="number"
                  min="1"
                  max="360"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 30)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.totalMarksLabel}
                </label>
                <input
                  type="number"
                  step="1"
                  min="1.0"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(parseFloat(e.target.value) || 100.0)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.passingLabel}
                </label>
                <input
                  type="number"
                  step="1"
                  min="0.0"
                  max="100.0"
                  value={passingPercentage}
                  onChange={(e) => setPassingPercentage(parseFloat(e.target.value) || 50.0)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  {t.attemptLimitLabel}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={attemptLimit}
                  onChange={(e) => setAttemptLimit(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                  required
                />
              </div>
            </div>

            {/* Availability Window */}
            <div className="pt-4 border-t border-[#DCE6D8] space-y-3">
              <div className="text-xs font-extrabold text-[#1C2921] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#0A5F42]" />
                <span>{t.datesTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#4A5E52] mb-1">
                    {t.startDateLabel}
                  </label>
                  <input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4A5E52] mb-1">
                    {t.endDateLabel}
                  </label>
                  <input
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Anti-Cheat & Shuffling Toggles */}
            <div className="pt-4 border-t border-[#DCE6D8] space-y-3">
              <div className="text-xs font-extrabold text-[#1C2921] flex items-center gap-1.5">
                <Shuffle className="w-4 h-4 text-emerald-600" />
                <span>{t.randomizationTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="p-3 rounded-2xl border border-[#DCE6D8] bg-[#F6F9F5] flex items-center gap-3 cursor-pointer hover:border-[#0A5F42]/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="w-4 h-4 rounded-md text-[#0A5F42] focus:ring-[#0A5F42]"
                  />
                  <span className="text-xs font-bold text-[#1C2921]">
                    {t.shuffleQuestionsLabel}
                  </span>
                </label>

                <label className="p-3 rounded-2xl border border-[#DCE6D8] bg-[#F6F9F5] flex items-center gap-3 cursor-pointer hover:border-[#0A5F42]/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="w-4 h-4 rounded-md text-[#0A5F42] focus:ring-[#0A5F42]"
                  />
                  <span className="text-xs font-bold text-[#1C2921]">
                    {t.shuffleOptionsLabel}
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Bottom Save Action */}
          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? t.savingBtn : t.saveBtn}</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Question Selector & Reordering */}
      {activeTab === "questions" && currentExamId && (
        <ExamQuestionSelector
          locale={locale}
          examId={currentExamId}
          courseId={courseId}
          examTotalMarks={totalMarks}
          attachedQuestions={attachedQuestions}
          onQuestionsChange={(updated) => setAttachedQuestions(updated)}
        />
      )}

      {/* Preview Modal */}
      {previewData && (
        <ExamPreviewModal
          locale={locale}
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          exam={previewData}
        />
      )}
    </div>
  );
}
