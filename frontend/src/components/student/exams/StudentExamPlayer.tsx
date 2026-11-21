"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Send,
  Save,
  Check,
  X,
  FileText,
  Award,
  HelpCircle,
  Shield,
  Layers,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

export interface StudentOptionItem {
  id: string;
  question_id: string;
  option_text: string;
  display_order: number;
}

export interface StudentQuestionItem {
  id: string;
  question_text: string;
  question_type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER" | "ESSAY";
  default_marks: number;
  options: StudentOptionItem[];
}

export interface StudentExamQuestion {
  id: string; // exam_question_id
  exam_id: string;
  question_id: string;
  marks: number;
  display_order: number;
  question: StudentQuestionItem;
}

export interface StudentSavedAnswer {
  id: string;
  attempt_id: string;
  exam_question_id: string;
  selected_option_ids: string[] | null;
  answer_text: string | null;
  saved_at: string;
}

export interface ExamAttemptDetail {
  id: string;
  exam_id: string;
  attempt_number: number;
  status: "IN_PROGRESS" | "SUBMITTED" | "EXPIRED" | "EVALUATED" | string;
  started_at: string;
  expires_at: string;
  duration_minutes: number;
  total_marks: number;
  exam: {
    id: string;
    title: string;
    description?: string | null;
    total_marks: number;
    duration_minutes: number;
    passing_percentage: number;
  };
  questions: StudentExamQuestion[];
  saved_answers: StudentSavedAnswer[];
}

export interface SubmitResponse {
  id: string;
  exam_id: string;
  attempt_number: number;
  status: string;
  submitted_at: string;
  total_marks: number;
  message: string;
}

interface StudentExamPlayerProps {
  locale: Locale;
  examId: string;
}

export default function StudentExamPlayer({ locale, examId }: StudentExamPlayerProps) {
  const router = useRouter();
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = {
    ur: {
      examTitleFallback: "امتحانی پرچہ",
      attemptNumber: "کوشش نمبر",
      timeRemaining: "باقی وقت:",
      savingStatus: "محفوظ ہو رہا ہے...",
      savedStatus: "محفوظ شدہ",
      saveFailedStatus: "محفوظ نہ ہو سکا",
      submitExamBtn: "پرچہ جمع کروائیں",
      previousQuestion: "پچھلا سوال",
      nextQuestion: "اگلا سوال",
      questionProgress: "سوالات کی پیش رفت",
      answeredCount: "حل شدہ",
      unansweredCount: "غیر حل شدہ",
      totalCount: "کل سوالات",
      marksSuffix: "نمبر",
      shortAnswerPlaceholder: "یہاں اپنا مختصر جواب تحریر فرمائیں...",
      essayPlaceholder: "یہاں تفصیلی جواب تحریر فرمائیں...",
      trueLabel: "صحیح (True)",
      falseLabel: "غلط (False)",
      confirmSubmitTitle: "امتحانی پرچہ جمع کروائیں؟",
      confirmSubmitDesc: "کیا آپ واقعی اپنا پرچہ جمع کروانا چاہتے ہیں؟ جمع کروانے کے بعد مزید ترمیم ممکن نہیں ہوگی۔",
      warningUnanswered: "متنبہ: آپ کے {count} سوالات ابھی حل طلب ہیں۔ کیا آپ پھر بھی پرچہ جمع کروانا چاہتے ہیں؟",
      cancel: "منسوخ کریں",
      confirmSubmitAction: "ہاں، پرچہ جمع کروائیں",
      submitting: "پرچہ جمع ہو رہا ہے...",
      timeExpiredBanner: "امتحانی وقت ختم ہو چکا ہے۔ آپ کے محفوظ شدہ جوابات کے ساتھ پرچہ خودکار طور پر بند ہو رہا ہے۔",
      submissionSuccessTitle: "امتحانی پرچہ کامیابی سے جمع ہو گیا!",
      submissionSuccessDesc: "آپ کے جوابات بحفاظت مرکزی سرور پر محفوظ کر لیے گئے ہیں۔",
      submittedAtLabel: "جمع ہونے کا وقت:",
      backToExamsBtn: "امتحانات کے مرکزی صفحے پر جائیں",
      loading: "امتحانی پرچہ لوڈ ہو رہا ہے...",
      loadError: "امتحانی پرچہ حاصل نہ ہو سکا۔ ہو سکتا ہے وقت ختم ہو چکا ہو یا کوئی فعال کوشش موجود نہ ہو۔",
      retry: "دوبارہ کوشش کریں",
      backToInstructions: "ہدایات کے صفحے پر جائیں",
      selectChoiceHint: "صحیح اختیار کا انتخاب کریں:",
    },
    ar: {
      examTitleFallback: "ورقة الامتحان",
      attemptNumber: "المحاولة رقم",
      timeRemaining: "الوقت المتبقي:",
      savingStatus: "جارٍ الحفظ...",
      savedStatus: "تم الحفظ",
      saveFailedStatus: "فشل الحفظ",
      submitExamBtn: "تسليم الامتحان",
      previousQuestion: "السؤال السابق",
      nextQuestion: "السؤال التالي",
      questionProgress: "تقدم الإجابات",
      answeredCount: "تمت الإجابة",
      unansweredCount: "لم تتم الإجابة",
      totalCount: "إجمالي الأسئلة",
      marksSuffix: "درجة",
      shortAnswerPlaceholder: "اكتب إجابتك القصيرة هنا...",
      essayPlaceholder: "اكتب إجابتك المقالية التفصيلية هنا...",
      trueLabel: "صحيح (True)",
      falseLabel: "خطأ (False)",
      confirmSubmitTitle: "تأكيد تسليم الامتحان؟",
      confirmSubmitDesc: "هل أنت متأكد من تسليم ورقة الامتحان؟ لا يمكن تعديل الإجابات بعد التسليم النهائي.",
      warningUnanswered: "تنبيه: يوجد لديك {count} سؤال لم تجب عليه. هل ترغب بالتسليم رغم ذلك؟",
      cancel: "إلغاء",
      confirmSubmitAction: "نعم، تسليم الامتحان",
      submitting: "جارٍ تسليم الامتحان...",
      timeExpiredBanner: "انتهى الوقت المحدد للاختبار. يتم إنهاء المحاولة وقفل الإجابات وفقاً للتوقيت الأكاديمي.",
      submissionSuccessTitle: "تم تسليم ورقة الامتحان بنجاح!",
      submissionSuccessDesc: "تم تسجيل إجاباتكم بنجاح على خادم الأكاديمية.",
      submittedAtLabel: "وقت التسليم:",
      backToExamsBtn: "العودة لقائمة الامتحانات",
      loading: "جارٍ تحميل ورقة الامتحان...",
      loadError: "تعذر تحميل ورقة الامتحان. يرجى التأكد من وجود محاولة نشطة.",
      retry: "إعادة المحاولة",
      backToInstructions: "الرجوع لصفحة التعليمات",
      selectChoiceHint: "حدد الإجابة الصحيحة:",
    },
    en: {
      examTitleFallback: "Examination",
      attemptNumber: "Attempt #",
      timeRemaining: "Time Remaining:",
      savingStatus: "Saving...",
      savedStatus: "Saved",
      saveFailedStatus: "Save failed",
      submitExamBtn: "Submit Examination",
      previousQuestion: "Previous",
      nextQuestion: "Next",
      questionProgress: "Question Progress",
      answeredCount: "Answered",
      unansweredCount: "Unanswered",
      totalCount: "Total",
      marksSuffix: "marks",
      shortAnswerPlaceholder: "Type your answer here...",
      essayPlaceholder: "Type your descriptive essay answer here...",
      trueLabel: "True",
      falseLabel: "False",
      confirmSubmitTitle: "Submit Examination?",
      confirmSubmitDesc: "Are you ready to submit your exam? Once submitted, your answers are finalized and cannot be edited.",
      warningUnanswered: "Warning: You have {count} unanswered question(s). Are you sure you wish to submit now?",
      cancel: "Cancel",
      confirmSubmitAction: "Yes, Submit Exam",
      submitting: "Submitting...",
      timeExpiredBanner: "Examination time has expired. Your attempt is now concluding according to server timing.",
      submissionSuccessTitle: "Examination Submitted Successfully!",
      submissionSuccessDesc: "Your answers have been securely recorded on the central server.",
      submittedAtLabel: "Submitted At:",
      backToExamsBtn: "Back to Examinations",
      loading: "Loading examination...",
      loadError: "Failed to load examination attempt. An active attempt may not exist or has expired.",
      retry: "Retry",
      backToInstructions: "Return to Instructions",
      selectChoiceHint: "Select the correct option:",
    },
  }[locale];

  // State
  const [attemptDetail, setAttemptDetail] = useState<ExamAttemptDetail | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // In-memory Answer State: Map of exam_question_id -> { selected_option_ids, answer_text }
  const [answersMap, setAnswersMap] = useState<
    Record<string, { selected_option_ids: string[]; answer_text: string }>
  >({});

  // Autosave status: 'idle' | 'saving' | 'saved' | 'error'
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("saved");

  // Timer State (Server-Authoritative countdown)
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isTimeExpired, setIsTimeExpired] = useState<boolean>(false);

  // Submission State
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionReceipt, setSubmissionReceipt] = useState<SubmitResponse | null>(null);

  // Debounce ref for text inputs
  const textDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Initial Load: Find active attempt or fetch attempt
  const loadAttempt = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Find active attempt for this exam
      const activeRes = await apiFetch<any>(
        `/api/v1/lms/student/exams/${examId}/active-attempt`
      );

      if (!activeRes || !activeRes.id) {
        throw new Error(t.loadError);
      }

      // Fetch full attempt questions and saved answers
      const detail = await apiFetch<ExamAttemptDetail>(
        `/api/v1/lms/student/attempts/${activeRes.id}`
      );

      setAttemptDetail(detail);

      // Populate answersMap from saved_answers
      const initialMap: Record<
        string,
        { selected_option_ids: string[]; answer_text: string }
      > = {};

      for (const q of detail.questions) {
        initialMap[q.id] = { selected_option_ids: [], answer_text: "" };
      }

      for (const sa of detail.saved_answers || []) {
        initialMap[sa.exam_question_id] = {
          selected_option_ids: sa.selected_option_ids || [],
          answer_text: sa.answer_text || "",
        };
      }

      setAnswersMap(initialMap);

      // Initialize Authoritative Timer from server expires_at
      const expiresAtMs = new Date(detail.expires_at).getTime();
      const nowMs = Date.now();
      const diffSecs = Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000));
      setRemainingSeconds(diffSecs);

      if (diffSecs <= 0 || detail.status === "EXPIRED") {
        setIsTimeExpired(true);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [examId, t.loadError]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  // 2. Server-Authoritative Timer Countdown Loop
  useEffect(() => {
    if (remainingSeconds === null || isTimeExpired || submissionReceipt) return;

    if (remainingSeconds <= 0) {
      setIsTimeExpired(true);
      return;
    }

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          setIsTimeExpired(true);
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [remainingSeconds, isTimeExpired, submissionReceipt]);

  // 3. Save Answer API Call
  const persistAnswer = useCallback(
    async (
      examQuestionId: string,
      selectedOptionIds: string[] | null,
      answerText: string | null
    ) => {
      if (!attemptDetail || isTimeExpired || submissionReceipt) return;

      setSaveStatus("saving");
      try {
        await apiFetch<StudentSavedAnswer>(
          `/api/v1/lms/student/attempts/${attemptDetail.id}/answers`,
          {
            method: "POST",
            body: JSON.stringify({
              exam_question_id: examQuestionId,
              selected_option_ids: selectedOptionIds && selectedOptionIds.length > 0 ? selectedOptionIds : null,
              answer_text: answerText ? answerText.trim() : null,
            }),
          }
        );
        setSaveStatus("saved");
      } catch (err: any) {
        console.error("Answer autosave error", err);
        setSaveStatus("error");
        if (err?.status === 400 && err?.message?.includes("expired")) {
          setIsTimeExpired(true);
        }
      }
    },
    [attemptDetail, isTimeExpired, submissionReceipt]
  );

  // 4. Handle Option Selection (MCQ / True-False)
  const handleSelectOption = (examQuestionId: string, optionId: string, isMulti: boolean) => {
    if (isTimeExpired || submissionReceipt) return;

    const current = answersMap[examQuestionId] || { selected_option_ids: [], answer_text: "" };
    let newOptions: string[] = [];

    if (isMulti) {
      // Toggle
      if (current.selected_option_ids.includes(optionId)) {
        newOptions = current.selected_option_ids.filter((id) => id !== optionId);
      } else {
        newOptions = [...current.selected_option_ids, optionId];
      }
    } else {
      // Radio / Single selection
      newOptions = [optionId];
    }

    setAnswersMap((prev) => ({
      ...prev,
      [examQuestionId]: {
        ...current,
        selected_option_ids: newOptions,
      },
    }));

    // Immediate persistence for option selections
    persistAnswer(examQuestionId, newOptions, current.answer_text);
  };

  // 5. Handle Text Changes (Short Answer / Essay) with Debounce
  const handleTextChange = (examQuestionId: string, text: string) => {
    if (isTimeExpired || submissionReceipt) return;

    const current = answersMap[examQuestionId] || { selected_option_ids: [], answer_text: "" };

    setAnswersMap((prev) => ({
      ...prev,
      [examQuestionId]: {
        ...current,
        answer_text: text,
      },
    }));

    setSaveStatus("saving");

    if (textDebounceTimerRef.current) {
      clearTimeout(textDebounceTimerRef.current);
    }

    textDebounceTimerRef.current = setTimeout(() => {
      persistAnswer(examQuestionId, current.selected_option_ids, text);
    }, 800);
  };

  // 6. Submit Final Attempt
  const handleSubmitAttempt = async () => {
    if (!attemptDetail || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch<SubmitResponse>(
        `/api/v1/lms/student/attempts/${attemptDetail.id}/submit`,
        { method: "POST" }
      );
      setSubmissionReceipt(response);
      setIsConfirmOpen(false);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to submit examination.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format seconds to HH:MM:SS or MM:SS
  const formatTimer = (totalSecs: number | null) => {
    if (totalSecs === null) return "--:--";
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  };

  const questions = attemptDetail?.questions || [];
  const currentExamQuestion = questions[currentIndex];
  const currentQuestionData = currentExamQuestion?.question;

  // Calculate answered vs unanswered
  const isQuestionAnswered = (eqId: string) => {
    const ans = answersMap[eqId];
    if (!ans) return false;
    if (ans.selected_option_ids && ans.selected_option_ids.length > 0) return true;
    if (ans.answer_text && ans.answer_text.trim().length > 0) return true;
    return false;
  };

  const answeredCount = questions.filter((q) => isQuestionAnswered(q.id)).length;
  const unansweredCount = questions.length - answeredCount;

  // If loading
  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 space-y-3">
        <Loader2 className="w-10 h-10 text-[#0A5F42] animate-spin" />
        <p className="text-xs text-[#4A5E52]">{t.loading}</p>
      </div>
    );
  }

  // If initial load error
  if (errorMessage && !attemptDetail) {
    return (
      <div className="max-w-lg mx-auto p-8 rounded-3xl bg-red-50 border border-red-200 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
        <h3 className="text-base font-extrabold text-red-900">{t.loadError}</h3>
        <p className="text-xs text-red-700">{errorMessage}</p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href={`/${locale}/portal/student/exams/${examId}`}
            className="px-4 py-2 rounded-xl bg-white border border-red-200 text-xs font-bold text-red-800 hover:bg-red-100"
          >
            {t.backToInstructions}
          </Link>
          <button
            onClick={loadAttempt}
            className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 shadow-xs"
          >
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  // 7. Post-Submission Screen
  if (submissionReceipt) {
    return (
      <div className="max-w-xl mx-auto p-8 sm:p-10 rounded-3xl bg-white border border-[#DCE6D8] shadow-lg text-center space-y-6" dir={isRtl ? "rtl" : "ltr"}>
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#0A5F42] mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#1C2921]">
            {t.submissionSuccessTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5E52]">
            {t.submissionSuccessDesc}
          </p>
        </div>

        {/* Receipt Details Box */}
        <div className="p-5 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] text-xs space-y-2.5 text-start">
          <div className="flex justify-between">
            <span className="text-[#718779] font-medium">{t.examTitleFallback}:</span>
            <span className="font-bold text-[#1C2921]">{attemptDetail?.exam?.title}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#718779] font-medium">{t.attemptNumber}:</span>
            <span className="font-bold text-[#1C2921]">#{submissionReceipt.attempt_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#718779] font-medium">Status:</span>
            <span className="font-extrabold text-[#0A5F42] bg-[#EAF2E7] px-2 py-0.5 rounded-full">
              {submissionReceipt.status}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#718779] font-medium">{t.submittedAtLabel}</span>
            <span className="font-bold text-[#1C2921]">
              {new Date(submissionReceipt.submitted_at).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href={`/${locale}/portal/student/exams`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <span>{t.backToExamsBtn}</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const isLowTime = remainingSeconds !== null && remainingSeconds < 300 && remainingSeconds > 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto" dir={isRtl ? "rtl" : "ltr"}>
      {/* Time Expired Notice */}
      {isTimeExpired && (
        <div className="p-4 rounded-2xl bg-red-600 text-white text-xs font-bold flex items-center justify-between gap-3 shadow-md animate-pulse">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t.timeExpiredBanner}</span>
          </div>
          <button
            onClick={handleSubmitAttempt}
            disabled={isSubmitting}
            className="px-4 py-1.5 rounded-xl bg-white text-red-700 hover:bg-stone-100 font-extrabold text-xs shrink-0"
          >
            {t.submitExamBtn}
          </button>
        </div>
      )}

      {/* Top Exam Header: Title, Timer, Autosave, Submit Button */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs sticky top-20 z-20 backdrop-blur-md bg-white/95 flex flex-wrap items-center justify-between gap-4">
        {/* Title & Attempt */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold text-[#1C2921] line-clamp-1">
              {attemptDetail?.exam?.title}
            </h1>
            <span className="text-[11px] font-semibold text-[#718779]">
              {t.attemptNumber} {attemptDetail?.attempt_number}
            </span>
          </div>
        </div>

        {/* Center: Authoritative Timer Clock */}
        <div
          className={`px-4 py-2 rounded-2xl border flex items-center gap-2 transition-colors ${
            isTimeExpired
              ? "border-red-400 bg-red-50 text-red-700"
              : isLowTime
              ? "border-amber-400 bg-amber-50 text-amber-900 animate-pulse"
              : "border-[#DCE6D8] bg-[#F6F9F5] text-[#1C2921]"
          }`}
        >
          <Clock
            className={`w-4 h-4 ${
              isTimeExpired ? "text-red-600" : isLowTime ? "text-amber-600" : "text-[#0A5F42]"
            }`}
          />
          <div className="text-center font-mono font-black text-sm sm:text-base">
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        {/* Right: Autosave Indicator & Submit Action */}
        <div className="flex items-center gap-3">
          {/* Autosave Status Badge */}
          <div className="text-xs font-semibold flex items-center gap-1.5 text-[#718779]">
            {saveStatus === "saving" && (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span className="text-amber-700 text-[11px] hidden sm:inline">
                  {t.savingStatus}
                </span>
              </>
            )}
            {saveStatus === "saved" && (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                <span className="text-emerald-700 text-[11px] hidden sm:inline">
                  {t.savedStatus}
                </span>
              </>
            )}
            {saveStatus === "error" && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                <span className="text-red-700 text-[11px] hidden sm:inline">
                  {t.saveFailedStatus}
                </span>
              </>
            )}
          </div>

          <button
            onClick={() => setIsConfirmOpen(true)}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.submitExamBtn}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Question Content + Question Palette Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left / Main: Current Question Area */}
        <div className="lg:col-span-8 space-y-6">
          {currentExamQuestion ? (
            <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
              {/* Question Top Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DCE6D8]">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#0A5F42] text-white font-black text-xs flex items-center justify-center">
                    {currentIndex + 1}
                  </span>
                  <span className="text-xs font-extrabold text-[#1C2921]">
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF2E7] text-[#0A5F42]">
                    {currentExamQuestion.marks} {t.marksSuffix}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                    {currentQuestionData?.question_type}
                  </span>
                </div>
              </div>

              {/* Prompt Text */}
              <div className="text-sm sm:text-base font-extrabold text-[#1C2921] leading-relaxed">
                {currentQuestionData?.question_text}
              </div>

              {/* Answer Input Area based on Question Type */}
              <div className="pt-2">
                {/* 1. SINGLE_CHOICE */}
                {currentQuestionData?.question_type === "SINGLE_CHOICE" && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold text-[#718779] mb-1">
                      {t.selectChoiceHint}
                    </div>
                    {currentQuestionData.options.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isSelected = answersMap[
                        currentExamQuestion.id
                      ]?.selected_option_ids.includes(opt.id);

                      return (
                        <div
                          key={opt.id}
                          onClick={() =>
                            handleSelectOption(currentExamQuestion.id, opt.id, false)
                          }
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                            isSelected
                              ? "border-[#0A5F42] bg-[#EAF2E7]/70 shadow-xs"
                              : "border-[#DCE6D8] bg-[#F6F9F5] hover:border-[#0A5F42]/40 hover:bg-white"
                          } ${isTimeExpired ? "pointer-events-none opacity-80" : ""}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "bg-[#0A5F42] text-white"
                                : "bg-white border border-stone-300 text-stone-600"
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#1C2921]">
                            {opt.option_text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 2. MULTIPLE_CHOICE */}
                {currentQuestionData?.question_type === "MULTIPLE_CHOICE" && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold text-[#718779] mb-1">
                      {t.selectChoiceHint} (Multiple)
                    </div>
                    {currentQuestionData.options.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isSelected = answersMap[
                        currentExamQuestion.id
                      ]?.selected_option_ids.includes(opt.id);

                      return (
                        <div
                          key={opt.id}
                          onClick={() =>
                            handleSelectOption(currentExamQuestion.id, opt.id, true)
                          }
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                            isSelected
                              ? "border-[#0A5F42] bg-[#EAF2E7]/70 shadow-xs"
                              : "border-[#DCE6D8] bg-[#F6F9F5] hover:border-[#0A5F42]/40 hover:bg-white"
                          } ${isTimeExpired ? "pointer-events-none opacity-80" : ""}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "bg-[#0A5F42] text-white"
                                : "bg-white border border-stone-300 text-stone-600"
                            }`}
                          >
                            {isSelected ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : letter}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#1C2921]">
                            {opt.option_text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 3. TRUE_FALSE */}
                {currentQuestionData?.question_type === "TRUE_FALSE" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuestionData.options.map((opt) => {
                      const isSelected = answersMap[
                        currentExamQuestion.id
                      ]?.selected_option_ids.includes(opt.id);

                      return (
                        <div
                          key={opt.id}
                          onClick={() =>
                            handleSelectOption(currentExamQuestion.id, opt.id, false)
                          }
                          className={`p-4 rounded-2xl border transition-all cursor-pointer text-center font-bold text-xs sm:text-sm ${
                            isSelected
                              ? "border-[#0A5F42] bg-[#EAF2E7] text-[#0A5F42] shadow-xs"
                              : "border-[#DCE6D8] bg-[#F6F9F5] text-[#1C2921] hover:border-[#0A5F42]/40 hover:bg-white"
                          } ${isTimeExpired ? "pointer-events-none opacity-80" : ""}`}
                        >
                          {opt.option_text}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. SHORT_ANSWER */}
                {currentQuestionData?.question_type === "SHORT_ANSWER" && (
                  <div>
                    <input
                      type="text"
                      disabled={isTimeExpired}
                      value={answersMap[currentExamQuestion.id]?.answer_text || ""}
                      onChange={(e) =>
                        handleTextChange(currentExamQuestion.id, e.target.value)
                      }
                      placeholder={t.shortAnswerPlaceholder}
                      className="w-full px-4 py-3 rounded-2xl border border-[#DCE6D8] text-xs sm:text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium disabled:bg-stone-50"
                    />
                  </div>
                )}

                {/* 5. ESSAY */}
                {currentQuestionData?.question_type === "ESSAY" && (
                  <div>
                    <textarea
                      rows={8}
                      disabled={isTimeExpired}
                      value={answersMap[currentExamQuestion.id]?.answer_text || ""}
                      onChange={(e) =>
                        handleTextChange(currentExamQuestion.id, e.target.value)
                      }
                      placeholder={t.essayPlaceholder}
                      className="w-full px-4 py-3 rounded-2xl border border-[#DCE6D8] text-xs sm:text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium resize-y leading-relaxed disabled:bg-stone-50"
                    />
                  </div>
                )}
              </div>

              {/* Prev / Next Question Actions */}
              <div className="pt-4 border-t border-[#DCE6D8] flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  <span>{t.previousQuestion}</span>
                </button>

                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <span>{t.nextQuestion}</span>
                    {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t.submitExamBtn}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[#4A5E52]">
              No questions found in this examination.
            </div>
          )}
        </div>

        {/* Right / Sidebar: Question Navigation Palette */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-4">
            <h2 className="text-xs font-extrabold text-[#1C2921] flex items-center justify-between">
              <span>{t.questionProgress}</span>
              <span className="text-[#0A5F42] font-black">
                {answeredCount} / {questions.length}
              </span>
            </h2>

            {/* Progress Bar */}
            <div className="w-full h-2 rounded-full bg-[#EAF2E7] overflow-hidden">
              <div
                className="h-full bg-[#0A5F42] transition-all duration-300"
                style={{
                  width: `${questions.length > 0 ? (answeredCount / questions.length) * 100 : 0}%`,
                }}
              />
            </div>

            {/* Question Numbers Grid */}
            <div className="grid grid-cols-5 gap-2 pt-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = isQuestionAnswered(q.id);

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-xl font-black text-xs transition-all flex items-center justify-center ${
                      isCurrent
                        ? "bg-[#0A5F42] text-white shadow-xs ring-2 ring-[#0A5F42]/30 ring-offset-1"
                        : isAnswered
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold"
                        : "bg-[#F6F9F5] text-stone-600 border border-[#DCE6D8] hover:border-[#0A5F42]/40"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="pt-3 border-t border-[#DCE6D8] flex items-center justify-between text-[11px] text-[#718779] font-semibold">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-100 border border-emerald-400" />
                <span>{t.answeredCount}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#F6F9F5] border border-[#DCE6D8]" />
                <span>{t.unansweredCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isConfirmOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DCE6D8] space-y-4 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#0A5F42] mx-auto flex items-center justify-center">
              <Send className="w-7 h-7" />
            </div>

            <h3 className="text-base font-extrabold text-[#1C2921]">
              {t.confirmSubmitTitle}
            </h3>

            <p className="text-xs text-[#4A5E52] leading-relaxed">
              {t.confirmSubmitDesc}
            </p>

            {unansweredCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2 text-start">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{t.warningUnanswered.replace("{count}", String(unansweredCount))}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitAttempt}
                className="px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.submitting}</span>
                  </>
                ) : (
                  <span>{t.confirmSubmitAction}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
