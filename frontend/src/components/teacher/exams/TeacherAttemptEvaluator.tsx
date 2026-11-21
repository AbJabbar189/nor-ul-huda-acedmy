"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Locale } from "../../../lib/types";
import { apiFetch, ApiError } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import {
  ClipboardCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
  User,
  GraduationCap,
  Calendar,
  Layers,
  ChevronRight,
  ArrowRight,
  ArrowLeft,
  X,
  FileCheck,
  Award,
  HelpCircle,
  Save,
  Check,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";

export interface QuestionEvaluationOption {
  id: string;
  option_text: string;
  is_correct: boolean;
  display_order: number;
}

export interface StudentAnswerEvaluationDetail {
  id?: string | null;
  selected_option_ids?: string[] | null;
  answer_text?: string | null;
  saved_at?: string | null;
  is_graded: boolean;
  awarded_marks?: number | null;
  teacher_feedback?: string | null;
  evaluated_at?: string | null;
}

export interface QuestionEvaluationDetail {
  exam_question_id: string;
  question_id: string;
  question_text: string;
  question_type: string;
  max_marks: number;
  display_order: number;
  explanation?: string | null;
  options: QuestionEvaluationOption[];
  student_answer?: StudentAnswerEvaluationDetail | null;
}

export interface AttemptEvaluationDetail {
  id: string;
  exam_id: string;
  exam_title: string;
  course_id: string;
  course_title?: string | null;
  student_id: string;
  student_name: string;
  student_email?: string | null;
  attempt_number: number;
  status: string;
  started_at: string;
  submitted_at?: string | null;
  evaluated_at?: string | null;
  duration_minutes: number;
  total_marks: number;
  obtained_marks?: number | null;
  percentage?: number | null;
  is_passed?: boolean | null;
  passing_percentage: number;
  pending_manual_grading_count: number;
  questions: QuestionEvaluationDetail[];
}

interface TeacherAttemptEvaluatorProps {
  locale: Locale;
  attemptId: string;
}

export default function TeacherAttemptEvaluator({
  locale,
  attemptId,
}: TeacherAttemptEvaluatorProps) {
  const { user } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitle: "امتحانی پرچے کی جانچ و تفصیلی جائزہ",
      backToQueue: "واپس جانچ کی فہرست",
      loading: "امتحانی پرچہ لوڈ ہو رہا ہے...",
      loadError: "امتحانی پرچے کی تفصیلات حاصل نہ ہو سکیں۔",
      retry: "دوبارہ کوشش کریں",
      studentInfo: "طالب علم کی معلومات",
      examInfo: "امتحان کی تفصیل",
      attemptNumber: "کوشش نمبر",
      submittedAt: "جمع کرانے کا وقت",
      totalScore: "کل نمبرات",
      currentScore: "حاصل کردہ نمبرات",
      passingScore: "پاسنگ تناسب",
      status: "حیثیت",
      statusPending: "زیرِ جانچ (Pending)",
      statusEvaluated: "جانچ مکمل (Evaluated)",
      statusExpired: "منقضی شدہ (Expired)",
      passedBadge: "کامیاب (PASSED)",
      failedBadge: "ناکام (FAILED)",
      pendingCountBadge: "سوالات کی جانچ باقی ہے",
      allQuestionsGraded: "تمام سوالات جانچے جا چکے ہیں",
      questionNumber: "سوال نمبر",
      marksLabel: "نمبرات",
      maxMarks: "زیادہ سے زیادہ نمبر",
      awardedMarks: "عطا کردہ نمبرات",
      teacherFeedback: "استاذ کا تبصرہ / رہنمائی",
      feedbackPlaceholder: "طالب علم کے لیے تعمیری تبصرہ یا رہنمائی درج کریں...",
      saveGradeBtn: "نمبر محفوظ کریں",
      savingGrade: "محفوظ ہو رہا ہے...",
      gradeSavedSuccess: "نمبرات کامیابی سے محفوظ کر لیے گئے!",
      autoGradedBadge: "خودکار جانچ شدہ (Auto-Graded)",
      manualGradingRequired: "استاذ کی جانچ درکار ہے",
      studentSelectedOption: "طالب علم کا انتخاب",
      correctOption: "درست جواب",
      studentWrittenAnswer: "طالب علم کا تحریری جواب",
      noAnswerSubmitted: "طالب علم نے کوئی جواب درج نہیں کیا۔",
      explanationLabel: "جواب کی وضاحت / ماڈل جواب",
      finalizeTitle: "امتحانی پرچے کی حتمی توثیق",
      finalizeDescPending: "حتمی نتیجہ مرتب کرنے کے لیے باقی سوالات کی جانچ مکمل فرمائیں۔",
      finalizeDescReady: "تمام معروضی و تفصیلی سوالات جانچے جا چکے ہیں۔ حتمی سکور اور کامیابی کا تعین کرنے کے لیے نیچے بٹن دبائیں۔",
      finalizeBtn: "حتمی نتیجہ مرتب کریں (Finalize Evaluation)",
      finalizing: "نتیجہ مرتب ہو رہا ہے...",
      finalizedNotice: "اس امتحانی پرچے کی حتمی جانچ مکمل ہو چکی ہے۔",
      reFinalizeBtn: "نتائج کی تجدید کریں (Re-Finalize)",
      marksOutOfRangeError: "عطا کردہ نمبر 0 اور زیادہ سے زیادہ نمبر کے درمیان ہونے چاہئیں۔",
    },
    ar: {
      pageTitle: "تقييم ورقة الامتحان وتصحيح الإجابات",
      backToQueue: "العودة لقائمة التقييم",
      loading: "جاري تحميل تفاصيل الامتحان...",
      loadError: "تعذر تحميل تفاصيل ورقة الامتحان.",
      retry: "إعادة المحاولة",
      studentInfo: "بيانات الطالب",
      examInfo: "تفاصيل الامتحان",
      attemptNumber: "رقم المحاولة",
      submittedAt: "وقت التسليم",
      totalScore: "الدرجة الكلية",
      currentScore: "الدرجة المحرزة",
      passingScore: "نسبة النجاح",
      status: "الحالة",
      statusPending: "قيد التصحيح (Pending)",
      statusEvaluated: "تم التصحيح (Evaluated)",
      statusExpired: "منتهي الصلاحية (Expired)",
      passedBadge: "ناجح (PASSED)",
      failedBadge: "راسب (FAILED)",
      pendingCountBadge: "أسئلة متبقية للتصحيح",
      allQuestionsGraded: "تم تصحيح جميع الأسئلة",
      questionNumber: "السؤال",
      marksLabel: "الدرجات",
      maxMarks: "الدرجة العظمى",
      awardedMarks: "الدرجة المرصودة",
      teacherFeedback: "ملاحظات وتوجيهات الأستاذ",
      feedbackPlaceholder: "أدخل ملاحظات بناءة للطالب أو أسباب التقدير...",
      saveGradeBtn: "حفظ الدرجة",
      savingGrade: "جاري الحفظ...",
      gradeSavedSuccess: "تم حفظ الدرجة بنجاح!",
      autoGradedBadge: "تم التصحيح تلقائياً (Auto-Graded)",
      manualGradingRequired: "يتطلب تقييم الأستاذ",
      studentSelectedOption: "اختيار الطالب",
      correctOption: "الإجابة الصحيحة",
      studentWrittenAnswer: "إجابة الطالب التحريرية",
      noAnswerSubmitted: "لم يقم الطالب بكتابة أي إجابة.",
      explanationLabel: "توضيح الإجابة / النموذج الإرشادي",
      finalizeTitle: "اعتماد النتيجة النهائية للامتحان",
      finalizeDescPending: "يرجى تصحيح الأسئلة المتبقية قبل اعتماد النتيجة النهائية.",
      finalizeDescReady: "تم تصحيح كافة الأسئلة الموضوعية والمقالية. انقر أدناه لاعتماد النتيجة وتحديد حالة النجاح/الرسوب.",
      finalizeBtn: "اعتماد النتيجة النهائية (Finalize Evaluation)",
      finalizing: "جاري الاعتماد...",
      finalizedNotice: "تم اعتماد التقييم والنتيجة النهائية لهذا الامتحان.",
      reFinalizeBtn: "تحديث النتيجة (Re-Finalize)",
      marksOutOfRangeError: "يجب أن تكون الدرجة بين 0 والدرجة القصوى للسؤال.",
    },
    en: {
      pageTitle: "Exam Evaluation & Answer Review",
      backToQueue: "Back to Evaluation Queue",
      loading: "Loading exam attempt details...",
      loadError: "Failed to load examination attempt details.",
      retry: "Retry",
      studentInfo: "Student Information",
      examInfo: "Exam Details",
      attemptNumber: "Attempt Number",
      submittedAt: "Submitted At",
      totalScore: "Total Marks",
      currentScore: "Current Obtained Marks",
      passingScore: "Passing Requirement",
      status: "Status",
      statusPending: "Pending Evaluation",
      statusEvaluated: "Evaluated",
      statusExpired: "Expired",
      passedBadge: "PASSED",
      failedBadge: "FAILED",
      pendingCountBadge: "questions pending manual grading",
      allQuestionsGraded: "All questions evaluated",
      questionNumber: "Question",
      marksLabel: "Marks",
      maxMarks: "Max Marks",
      awardedMarks: "Awarded Marks",
      teacherFeedback: "Teacher Feedback / Rubric Notes",
      feedbackPlaceholder: "Enter feedback or constructive remarks for the student...",
      saveGradeBtn: "Save Marks",
      savingGrade: "Saving...",
      gradeSavedSuccess: "Marks and feedback saved successfully!",
      autoGradedBadge: "Auto-Graded",
      manualGradingRequired: "Manual Grading Required",
      studentSelectedOption: "Student Selection",
      correctOption: "Correct Answer",
      studentWrittenAnswer: "Student's Written Answer",
      noAnswerSubmitted: "No written answer was submitted.",
      explanationLabel: "Question Explanation / Rubric",
      finalizeTitle: "Evaluation Finalization",
      finalizeDescPending: "Please grade all pending descriptive questions before finalizing the evaluation.",
      finalizeDescReady: "All questions have been evaluated. Click below to compute final percentage and pass/fail status.",
      finalizeBtn: "Finalize Evaluation",
      finalizing: "Finalizing...",
      finalizedNotice: "This exam evaluation is finalized.",
      reFinalizeBtn: "Re-Finalize Evaluation",
      marksOutOfRangeError: "Awarded marks must be between 0 and maximum question marks.",
    },
  }[locale];

  const [attempt, setAttempt] = useState<AttemptEvaluationDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Per-question manual grading input state
  const [gradesState, setGradesState] = useState<{
    [eqId: string]: {
      awardedMarks: string;
      feedback: string;
      isSaving: boolean;
      successMsg: boolean;
      errorMsg: string | null;
    };
  }>({});

  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);
  const [finalizeSuccess, setFinalizeSuccess] = useState<string | null>(null);

  const loadAttempt = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<AttemptEvaluationDetail>(
        `/api/v1/lms/admin/attempts/${attemptId}/evaluation`
      );
      setAttempt(data);

      // Initialize form inputs for questions
      const initialGrades: typeof gradesState = {};
      data.questions.forEach((q) => {
        initialGrades[q.exam_question_id] = {
          awardedMarks:
            q.student_answer?.awarded_marks !== null && q.student_answer?.awarded_marks !== undefined
              ? String(q.student_answer.awarded_marks)
              : "",
          feedback: q.student_answer?.teacher_feedback || "",
          isSaving: false,
          successMsg: false,
          errorMsg: null,
        };
      });
      setGradesState(initialGrades);
    } catch (err: any) {
      setError(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [attemptId, t.loadError]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  const handleGradeChange = (eqId: string, value: string) => {
    setGradesState((prev) => ({
      ...prev,
      [eqId]: {
        ...prev[eqId],
        awardedMarks: value,
        errorMsg: null,
      },
    }));
  };

  const handleFeedbackChange = (eqId: string, value: string) => {
    setGradesState((prev) => ({
      ...prev,
      [eqId]: {
        ...prev[eqId],
        feedback: value,
      },
    }));
  };

  const handleSaveQuestionGrade = async (eq: QuestionEvaluationDetail) => {
    const eqId = eq.exam_question_id;
    const currentGrade = gradesState[eqId];
    if (!currentGrade) return;

    const numMarks = parseFloat(currentGrade.awardedMarks);
    if (isNaN(numMarks) || numMarks < 0 || numMarks > eq.max_marks) {
      setGradesState((prev) => ({
        ...prev,
        [eqId]: {
          ...prev[eqId],
          errorMsg: t.marksOutOfRangeError,
        },
      }));
      return;
    }

    setGradesState((prev) => ({
      ...prev,
      [eqId]: { ...prev[eqId], isSaving: true, errorMsg: null, successMsg: false },
    }));

    try {
      const res = await apiFetch<{
        exam_question_id: string;
        awarded_marks: number;
        teacher_feedback?: string | null;
        is_graded: boolean;
        current_obtained_marks: number;
        pending_manual_grading_count: number;
      }>(`/api/v1/lms/admin/attempts/${attemptId}/answers/${eqId}/grade`, {
        method: "POST",
        body: JSON.stringify({
          awarded_marks: numMarks,
          teacher_feedback: currentGrade.feedback.trim() || null,
        }),
      });

      // Update local attempt state reactively
      setAttempt((prev) => {
        if (!prev) return prev;
        const updatedQuestions = prev.questions.map((q) => {
          if (q.exam_question_id === eqId) {
            return {
              ...q,
              student_answer: {
                ...(q.student_answer || { is_graded: true }),
                is_graded: true,
                awarded_marks: res.awarded_marks,
                teacher_feedback: res.teacher_feedback || null,
              },
            };
          }
          return q;
        });

        return {
          ...prev,
          obtained_marks: res.current_obtained_marks,
          pending_manual_grading_count: res.pending_manual_grading_count,
          questions: updatedQuestions,
        };
      });

      setGradesState((prev) => ({
        ...prev,
        [eqId]: { ...prev[eqId], isSaving: false, successMsg: true },
      }));

      setTimeout(() => {
        setGradesState((prev) => ({
          ...prev,
          [eqId]: { ...prev[eqId], successMsg: false },
        }));
      }, 3000);
    } catch (err: any) {
      setGradesState((prev) => ({
        ...prev,
        [eqId]: {
          ...prev[eqId],
          isSaving: false,
          errorMsg: err?.message || "Error saving grade",
        },
      }));
    }
  };

  const handleFinalizeEvaluation = async () => {
    setIsFinalizing(true);
    setFinalizeError(null);
    setFinalizeSuccess(null);

    try {
      const res = await apiFetch<{
        id: string;
        status: string;
        obtained_marks: number;
        total_marks: number;
        percentage: number;
        is_passed: boolean;
        evaluated_at: string;
        message: string;
      }>(`/api/v1/lms/admin/attempts/${attemptId}/finalize-evaluation`, {
        method: "POST",
      });

      setAttempt((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: res.status,
          obtained_marks: res.obtained_marks,
          total_marks: res.total_marks,
          percentage: res.percentage,
          is_passed: res.is_passed,
          evaluated_at: res.evaluated_at,
          pending_manual_grading_count: 0,
        };
      });

      setFinalizeSuccess(res.message);
    } catch (err: any) {
      setFinalizeError(err?.message || "Failed to finalize evaluation.");
    } finally {
      setIsFinalizing(false);
    }
  };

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

  const ArrowBackIcon = isRtl ? ArrowRight : ArrowLeft;

  if (isLoading) {
    return (
      <div className="bg-white border border-[#DCE6D8] rounded-xl p-16 text-center shadow-2xs">
        <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto mb-3" />
        <p className="text-sm font-semibold text-[#1C2921]">{t.loading}</p>
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-10 text-center shadow-2xs space-y-4">
        <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
        <p className="text-sm font-bold text-red-800">{error || t.loadError}</p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href={`/${locale}/portal/teacher/exams/evaluation`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE6D8] text-xs font-semibold text-[#4A5E52] hover:bg-[#F6F9F5]"
          >
            <ArrowBackIcon className="w-3.5 h-3.5" />
            <span>{t.backToQueue}</span>
          </Link>
          <button
            onClick={() => loadAttempt()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A5F42] text-white text-xs font-semibold hover:bg-[#084C35]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      </div>
    );
  }

  const isEvaluated = attempt.status === "EVALUATED";
  const hasPendingQuestions = attempt.pending_manual_grading_count > 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href={`/${locale}/portal/teacher/exams/evaluation`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
        >
          <ArrowBackIcon className="w-4 h-4" />
          <span>{t.backToQueue}</span>
        </Link>
      </div>

      {/* Header Card: Student and Exam Context */}
      <div className="bg-white border border-[#DCE6D8] rounded-xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DCE6D8]/60 pb-4">
          <div>
            <div className="text-xs font-semibold text-[#0A5F42] mb-1 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{attempt.course_title || "Course"}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1C2921]">{attempt.exam_title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block px-2.5 py-1 rounded-md text-xs font-bold bg-gray-100 text-gray-800">
              {t.attemptNumber} #{attempt.attempt_number}
            </span>
            {isEvaluated ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>{t.statusEvaluated}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                <Clock className="w-3.5 h-3.5 text-amber-700" />
                <span>{t.statusPending}</span>
              </span>
            )}
          </div>
        </div>

        {/* Student & Date Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[#4A5E52] block font-medium mb-0.5">{t.studentInfo}</span>
            <div className="font-bold text-[#1C2921] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#0A5F42]" />
              <span>{attempt.student_name}</span>
            </div>
            {attempt.student_email && (
              <div className="text-[11px] text-[#4A5E52]">{attempt.student_email}</div>
            )}
          </div>

          <div>
            <span className="text-[#4A5E52] block font-medium mb-0.5">{t.submittedAt}</span>
            <div className="font-bold text-[#1C2921] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#4A5E52]" />
              <span>{formatDate(attempt.submitted_at || attempt.started_at)}</span>
            </div>
          </div>

          <div>
            <span className="text-[#4A5E52] block font-medium mb-0.5">{t.passingScore}</span>
            <div className="font-bold text-[#1C2921]">{attempt.passing_percentage}%</div>
          </div>

          <div>
            <span className="text-[#4A5E52] block font-medium mb-0.5">{t.currentScore}</span>
            <div className="font-black text-sm text-[#0A5F42]">
              {attempt.obtained_marks ?? 0} / {attempt.total_marks}
              {attempt.percentage !== null && attempt.percentage !== undefined && (
                <span className="ms-1.5 text-xs">({attempt.percentage}%)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Evaluated Final Banner */}
      {isEvaluated && (
        <div
          className={`border rounded-xl p-4 flex items-center justify-between gap-4 shadow-2xs ${
            attempt.is_passed
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : "bg-red-50 border-red-300 text-red-950"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                attempt.is_passed ? "bg-emerald-200 text-emerald-800" : "bg-red-200 text-red-800"
              }`}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm">
                {attempt.is_passed ? t.passedBadge : t.failedBadge} — {attempt.percentage}%
              </div>
              <div className="text-xs opacity-90 mt-0.5">
                {t.totalScore}: {attempt.obtained_marks} / {attempt.total_marks} | {t.passingScore}:{" "}
                {attempt.passing_percentage}%
              </div>
            </div>
          </div>

          <div className="text-xs font-semibold text-end">
            <span className="block opacity-75">{t.statusEvaluated}</span>
            <span>{formatDate(attempt.evaluated_at)}</span>
          </div>
        </div>
      )}

      {/* Pending status warning banner */}
      {!isEvaluated && hasPendingQuestions && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-4 flex items-center gap-3 shadow-2xs">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
          <div className="text-xs sm:text-sm font-semibold">
            {attempt.pending_manual_grading_count} {t.pendingCountBadge}
          </div>
        </div>
      )}

      {/* Question-by-Question Grading List */}
      <div className="space-y-4">
        {attempt.questions.map((q, idx) => {
          const isObjective =
            q.question_type === "SINGLE_CHOICE" ||
            q.question_type === "MULTIPLE_CHOICE" ||
            q.question_type === "TRUE_FALSE";
          const isDescriptive =
            q.question_type === "SHORT_ANSWER" || q.question_type === "ESSAY";

          const studentAns = q.student_answer;
          const isGraded = studentAns?.is_graded;
          const studentSelectedIds = studentAns?.selected_option_ids || [];

          const qGradeState = gradesState[q.exam_question_id] || {
            awardedMarks: "",
            feedback: "",
            isSaving: false,
            successMsg: false,
            errorMsg: null,
          };

          return (
            <div
              key={q.exam_question_id}
              className={`bg-white border rounded-xl p-5 shadow-2xs space-y-4 transition-all ${
                isGraded ? "border-[#DCE6D8]" : "border-amber-300 ring-1 ring-amber-200"
              }`}
            >
              {/* Question Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE6D8]/60 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-xs font-black flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-bold text-[#4A5E52]">
                    {t.questionNumber} #{idx + 1}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                    {q.question_type}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-[#1C2921]">
                    {t.maxMarks}: {q.max_marks}
                  </span>
                  {isObjective && isGraded && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        {studentAns?.awarded_marks ?? 0} / {q.max_marks}
                      </span>
                    </span>
                  )}
                  {isDescriptive && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isGraded
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isGraded ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {studentAns?.awarded_marks ?? 0} / {q.max_marks}
                          </span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" />
                          <span>{t.manualGradingRequired}</span>
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* Question Text */}
              <div className="text-sm sm:text-base font-semibold text-[#1C2921] leading-relaxed">
                {q.question_text}
              </div>

              {/* Objective Options Display */}
              {isObjective && (
                <div className="space-y-2 pt-1">
                  {q.options.map((opt) => {
                    const isSelectedByStudent = studentSelectedIds.includes(opt.id);
                    const isCorrect = opt.is_correct;

                    let borderClass = "border-[#DCE6D8]";
                    let bgClass = "bg-white";

                    if (isCorrect && isSelectedByStudent) {
                      borderClass = "border-emerald-500 ring-1 ring-emerald-400";
                      bgClass = "bg-emerald-50/50";
                    } else if (isCorrect && !isSelectedByStudent) {
                      borderClass = "border-emerald-400 border-dashed";
                      bgClass = "bg-emerald-50/20";
                    } else if (!isCorrect && isSelectedByStudent) {
                      borderClass = "border-red-400 ring-1 ring-red-300";
                      bgClass = "bg-red-50/40";
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-3 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-3 ${borderClass} ${bgClass}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#1C2921]">{opt.option_text}</span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] font-bold">
                          {isSelectedByStudent && (
                            <span
                              className={`px-2 py-0.5 rounded ${
                                isCorrect
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {t.studentSelectedOption}
                            </span>
                          )}
                          {isCorrect && (
                            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>{t.correctOption}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Descriptive Student Answer Box */}
              {isDescriptive && (
                <div className="space-y-3 pt-1">
                  <div>
                    <span className="text-xs font-bold text-[#4A5E52] block mb-1">
                      {t.studentWrittenAnswer}:
                    </span>
                    <div className="bg-[#F6F9F5] border border-[#DCE6D8] rounded-lg p-3.5 text-xs sm:text-sm text-[#1C2921] font-normal leading-relaxed whitespace-pre-wrap">
                      {studentAns?.answer_text?.trim() ? (
                        studentAns.answer_text
                      ) : (
                        <span className="italic text-gray-400">{t.noAnswerSubmitted}</span>
                      )}
                    </div>
                  </div>

                  {/* Manual Evaluation Form */}
                  <div className="bg-amber-50/30 border border-amber-200 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                      {/* Marks Input */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C2921] mb-1">
                          {t.awardedMarks} (0 – {q.max_marks}):
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={q.max_marks}
                          value={qGradeState.awardedMarks}
                          onChange={(e) => handleGradeChange(q.exam_question_id, e.target.value)}
                          placeholder={`0 – ${q.max_marks}`}
                          className="w-full px-3 py-1.5 border border-[#DCE6D8] rounded-md text-xs sm:text-sm font-bold bg-white text-[#1C2921] focus:ring-1 focus:ring-[#0A5F42] focus:outline-none"
                        />
                      </div>

                      {/* Feedback Textarea */}
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#1C2921] mb-1 flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-[#0A5F42]" />
                          <span>{t.teacherFeedback}:</span>
                        </label>
                        <textarea
                          rows={2}
                          value={qGradeState.feedback}
                          onChange={(e) =>
                            handleFeedbackChange(q.exam_question_id, e.target.value)
                          }
                          placeholder={t.feedbackPlaceholder}
                          className="w-full px-3 py-1.5 border border-[#DCE6D8] rounded-md text-xs bg-white text-[#1C2921] focus:ring-1 focus:ring-[#0A5F42] focus:outline-none resize-none"
                        />
                      </div>
                    </div>

                    {qGradeState.errorMsg && (
                      <div className="text-xs font-bold text-red-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{qGradeState.errorMsg}</span>
                      </div>
                    )}

                    {qGradeState.successMsg && (
                      <div className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.gradeSavedSuccess}</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        onClick={() => handleSaveQuestionGrade(q)}
                        disabled={qGradeState.isSaving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A5F42] hover:bg-[#084C35] text-white text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        {qGradeState.isSaving ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>{t.savingGrade}</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3 h-3" />
                            <span>{t.saveGradeBtn}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Rubric / Explanation Reference */}
              {q.explanation && (
                <div className="border-t border-[#DCE6D8]/60 pt-2.5 text-xs text-[#4A5E52] flex items-start gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-[#0A5F42] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#1C2921] me-1">{t.explanationLabel}:</span>
                    <span>{q.explanation}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Finalization Card */}
      <div className="bg-white border border-[#DCE6D8] rounded-xl p-5 shadow-sm space-y-3 sticky bottom-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#1C2921] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#0A5F42]" />
              <span>{t.finalizeTitle}</span>
            </h3>
            <p className="text-xs text-[#4A5E52] mt-0.5">
              {hasPendingQuestions
                ? t.finalizeDescPending
                : isEvaluated
                ? t.finalizedNotice
                : t.finalizeDescReady}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleFinalizeEvaluation}
              disabled={isFinalizing || hasPendingQuestions}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all shadow-sm ${
                hasPendingQuestions
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : isEvaluated
                  ? "bg-[#0A5F42] hover:bg-[#084C35] text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {isFinalizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.finalizing}</span>
                </>
              ) : isEvaluated ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>{t.reFinalizeBtn}</span>
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  <span>{t.finalizeBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {finalizeError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{finalizeError}</span>
          </div>
        )}

        {finalizeSuccess && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{finalizeSuccess}</span>
          </div>
        )}
      </div>
    </div>
  );
}
