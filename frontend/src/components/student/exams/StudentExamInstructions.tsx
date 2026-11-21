"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import {
  ClipboardCheck,
  Clock,
  Award,
  AlertCircle,
  CheckCircle2,
  PlayCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ShieldAlert,
  Calendar,
  Layers,
  FileText,
  HelpCircle,
  X,
  History,
} from "lucide-react";

interface ExamDetailStudent {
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
  start_at?: string | null;
  end_at?: string | null;
  questions_count: number;
  created_at: string;
}

interface AttemptSummary {
  id: string;
  exam_id: string;
  attempt_number: number;
  status: string;
  started_at: string;
  expires_at: string;
  submitted_at?: string | null;
  total_marks: number;
}

interface StudentExamInstructionsProps {
  locale: Locale;
  examId: string;
}

export default function StudentExamInstructions({
  locale,
  examId,
}: StudentExamInstructionsProps) {
  const router = useRouter();
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = {
    ur: {
      backToExams: "تمام امتحانات کی فہرست",
      pageTitle: "امتحانی ہدایات و قواعد",
      examRulesTitle: "لازمی امتحانی ضوابط و ہدایات",
      rule1Title: "سرور کا خودکار وقت (Server-Authoritative Timer):",
      rule1Text: "امتحان کا وقت اکیڈمی کے مرکزی سرور کے مطابق چلے گا۔ براؤزر بند کرنے، صفحہ ریفریش کرنے، یا انٹرنیٹ منقطع ہونے سے امتحان کا وقت نہیں رکے گا۔",
      rule2Title: "خودکار محفوظیت (Continuous Autosave):",
      rule2Text: "ہر سوال کا جواب منتخب کرتے ہی یا تحریر کرتے ہی خودکار طور پر سرور پر محفوظ ہو جاتا ہے۔",
      rule3Title: "حتمی سبمشن (Final Submission):",
      rule3Text: "امتحان سبمٹ کرنے کے بعد ترامیم ممکن نہیں ہوں گی۔ وقت ختم ہونے پر پرچہ از خود مکمل تصور کیا جائے گا۔",
      specDuration: "کل امتحانی وقت",
      specMarks: "کل نمبرات",
      specPassing: "پاسنگ تناسب",
      specQuestions: "کل سوالات",
      specAttempts: "امتحانی مواقع",
      minutesSuffix: "منٹ",
      unlimited: "لامحدود",
      startExamBtn: "امتحان شروع کریں",
      resumeExamBtn: "جاری امتحان دوبارہ شروع کریں",
      limitReachedBtn: "امتحانی مواقع ختم ہو چکے ہیں",
      upcomingNotice: "یہ امتحان ابھی شروع نہیں ہوا ہے۔ براہ کرم مقررہ وقت پر تشریف لائیں۔",
      closedNotice: "اس امتحان کا دورانیہ ختم ہو چکا ہے۔",
      activeAttemptBanner: "آپ کا ایک امتحانی پرچہ پہلے سے جاری ہے! آپ فوری طور پر اسے دوبارہ شروع کر سکتے ہیں۔",
      confirmModalTitle: "امتحانی پرچہ شروع کریں؟",
      confirmModalText: "کیا آپ واقعی یہ امتحان شروع کرنے کے لیے تیار ہیں؟ شروع پر کلک کرتے ہی سرور پر وقت کی الٹی گنتی شروع ہو جائے گی اور آپ کی نئی کوشش ریکارڈ ہو جائے گی۔",
      cancel: "منسوخ کریں",
      confirmStart: "ہاں، امتحان شروع کریں",
      starting: "امتحان شروع ہو رہا ہے...",
      pastAttemptsTitle: "سابقہ کوششوں کا ریکارڈ",
      colAttemptNum: "کوشش نمبر",
      colStatus: "حیثیت",
      colStartedAt: "آغاز",
      colSubmittedAt: "جمع ہونے کا وقت",
      loading: "امتحان کی معلومات لوڈ ہو رہی ہیں...",
      loadError: "امتحان کی تفصیلات حاصل نہ ہو سکیں۔",
      retry: "دوبارہ کوشش کریں",
    },
    ar: {
      backToExams: "العودة لقائمة الامتحانات",
      pageTitle: "تعليمات وقواعد الاختبار",
      examRulesTitle: "الضوابط والتعليمات الهامة قبل البدء",
      rule1Title: "التوقيت الأكاديمي الحاكم (Server-Authoritative Timer):",
      rule1Text: "يتم احتساب وقت الاختبار من خلال خادم الأكاديمية تلقائياً. إغلاق المتصفح أو تحديث الصفحة أو انقطاع الاتصال لن يوقف عداد الوقت أو يعيد ضبطه.",
      rule2Title: "الحفظ التلقائي المستمر (Continuous Autosave):",
      rule2Text: "يتم حفظ إجاباتكم باستمرار على خادم الأكاديمية فور تحديد الخيار أو كتابة الإجابة.",
      rule3Title: "التسليم النهائي (Final Submission):",
      rule3Text: "بمجرد تسليم الاختبار لا يمكن تعديل الإجابات. عند انتهاء الوقت المحدد يتم اعتماد الإجابات المحفوظة وقفل المحاولة.",
      specDuration: "المدة الزمنية",
      specMarks: "إجمالي الدرجات",
      specPassing: "نسبة النجاح",
      specQuestions: "عدد الأسئلة",
      specAttempts: "المحاولات المتاحة",
      minutesSuffix: "دقيقة",
      unlimited: "غير محدود",
      startExamBtn: "بدء الاختبار الآن",
      resumeExamBtn: "متابعة الاختبار الجاري",
      limitReachedBtn: "تم استنفاد المحاولات المسموحة",
      upcomingNotice: "هذا الاختبار لم يبدأ بعد. يرجى الانتظار حتى الموعد المحدد.",
      closedNotice: "انتهت فترة إتاحة هذا الاختبار.",
      activeAttemptBanner: "لديك محاولة اختبار جارية حالياً! يمكنك استئنافها ومتابعة الإجابة مباشرة.",
      confirmModalTitle: "تأكيد بدء الاختبار الأكاديمي؟",
      confirmModalText: "هل أنت مستعد لبدء الاختبار؟ الضغط على زر البدء سيسجل محاولة رسمية ويبدأ العداد التنازلي على خادم الأكاديمية فوراً.",
      cancel: "إلغاء",
      confirmStart: "نعم، ابدأ الاختبار",
      starting: "جارٍ بدء الاختبار...",
      pastAttemptsTitle: "سجل المحاولات السابقة",
      colAttemptNum: "رقم المحاولة",
      colStatus: "الحالة",
      colStartedAt: "وقت البدء",
      colSubmittedAt: "وقت التسليم",
      loading: "جارٍ تحميل بيانات الاختبار...",
      loadError: "تعذر تحميل بيانات الاختبار.",
      retry: "إعادة المحاولة",
    },
    en: {
      backToExams: "Back to Examinations",
      pageTitle: "Examination Instructions & Rules",
      examRulesTitle: "Important Examination Regulations",
      rule1Title: "Server-Authoritative Timer:",
      rule1Text: "The examination countdown is calculated by Noorul Huda Academy's central server. Closing your browser or refreshing the page will NOT pause or extend your allotted time.",
      rule2Title: "Continuous Autosave:",
      rule2Text: "Your answers are continuously persisted to the server as you select choices or type responses.",
      rule3Title: "Final Submission:",
      rule3Text: "Once submitted, responses cannot be edited. When the timer expires, the attempt will automatically conclude.",
      specDuration: "Duration",
      specMarks: "Total Marks",
      specPassing: "Passing Rate",
      specQuestions: "Questions",
      specAttempts: "Attempts Allowed",
      minutesSuffix: "mins",
      unlimited: "Unlimited",
      startExamBtn: "Start Examination",
      resumeExamBtn: "Resume Active Examination",
      limitReachedBtn: "Maximum Attempt Limit Reached",
      upcomingNotice: "This examination has not opened yet. Please check back at the scheduled start time.",
      closedNotice: "The availability window for this examination has expired.",
      activeAttemptBanner: "You have an active examination attempt in progress! You can resume it immediately.",
      confirmModalTitle: "Start Examination Attempt?",
      confirmModalText: "Are you ready to begin? Clicking Start will record your attempt and immediately initiate the server-controlled examination timer.",
      cancel: "Cancel",
      confirmStart: "Yes, Start Examination",
      starting: "Starting Examination...",
      pastAttemptsTitle: "Historical Attempts",
      colAttemptNum: "Attempt #",
      colStatus: "Status",
      colStartedAt: "Started At",
      colSubmittedAt: "Submitted At",
      loading: "Loading examination details...",
      loadError: "Failed to load examination details.",
      retry: "Retry",
    },
  }[locale];

  const [exam, setExam] = useState<ExamDetailStudent | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<AttemptSummary | null>(null);
  const [pastAttempts, setPastAttempts] = useState<AttemptSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Start modal & in-flight state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  // Fetch Exam metadata, active attempt, and attempt history
  const loadExamDetails = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [examData, activeRes, historyRes] = await Promise.all([
        apiFetch<ExamDetailStudent>(`/api/v1/lms/student/exams/${examId}`),
        apiFetch<any>(`/api/v1/lms/student/exams/${examId}/active-attempt`).catch(() => null),
        apiFetch<AttemptSummary[]>(`/api/v1/lms/student/exams/${examId}/attempts`).catch(() => []),
      ]);

      setExam(examData);
      if (activeRes?.id && activeRes?.status === "IN_PROGRESS") {
        setActiveAttempt(activeRes);
      } else {
        setActiveAttempt(null);
      }
      setPastAttempts(Array.isArray(historyRes) ? historyRes : []);
    } catch (err: any) {
      setErrorMessage(err?.message || t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [examId, t.loadError]);

  useEffect(() => {
    loadExamDetails();
  }, [loadExamDetails]);

  // Initiate Attempt Action
  const handleStartExam = async () => {
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch<any>(
        `/api/v1/lms/student/exams/${examId}/attempts`,
        { method: "POST" }
      );
      // Navigate to player
      router.push(`/${locale}/portal/student/exams/${examId}/take`);
    } catch (err: any) {
      if (err?.status === 409) {
        // Attempt already in progress -> Navigate directly to player
        router.push(`/${locale}/portal/student/exams/${examId}/take`);
      } else {
        setErrorMessage(err?.message || "Failed to start examination.");
        setIsConfirmOpen(false);
      }
    } finally {
      setIsStarting(false);
    }
  };

  const now = new Date();
  const isUpcoming = exam?.start_at ? new Date(exam.start_at) > now : false;
  const isClosed = exam?.end_at ? new Date(exam.end_at) < now : false;
  const isLimitReached =
    exam && exam.attempt_limit > 0 && pastAttempts.length >= exam.attempt_limit;

  if (isLoading) {
    return (
      <div className="p-16 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto" />
        <p className="text-xs text-[#4A5E52]">{t.loading}</p>
      </div>
    );
  }

  if (errorMessage && !exam) {
    return (
      <div className="p-8 rounded-3xl bg-red-50 border border-red-200 text-red-700 space-y-4 max-w-lg mx-auto text-center">
        <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
        <p className="text-sm font-bold">{errorMessage}</p>
        <button
          onClick={loadExamDetails}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors"
        >
          {t.retry}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Breadcrumb */}
      <div>
        <Link
          href={`/${locale}/portal/student/exams`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
        >
          {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
          <span>{t.backToExams}</span>
        </Link>
      </div>

      {/* Active Attempt Alert Banner */}
      {activeAttempt && (
        <div className="p-5 rounded-3xl bg-amber-50 border border-amber-300 text-amber-900 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-200/80 flex items-center justify-center shrink-0">
              <PlayCircle className="w-6 h-6 text-amber-800" />
            </div>
            <div>
              <div className="text-xs font-black text-amber-950">
                {t.activeAttemptBanner}
              </div>
              <div className="text-[11px] text-amber-800 font-medium">
                Attempt #{activeAttempt.attempt_number}
              </div>
            </div>
          </div>
          <Link
            href={`/${locale}/portal/student/exams/${examId}/take`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <PlayCircle className="w-4 h-4" />
            <span>{t.resumeExamBtn}</span>
          </Link>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="p-1 text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Card: Exam Overview & Specifications */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-xs font-bold">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{t.pageTitle}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1C2921]">
            {exam?.title}
          </h1>
          {exam?.description && (
            <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
              {exam.description}
            </p>
          )}
        </div>

        {/* Specifications Grid */}
        <div className="p-5 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] grid grid-cols-2 sm:grid-cols-5 gap-4 text-center">
          <div className="space-y-1">
            <div className="text-[10px] text-[#718779] font-bold uppercase">{t.specDuration}</div>
            <div className="text-base sm:text-lg font-black text-[#1C2921] flex items-center justify-center gap-1">
              <Clock className="w-4 h-4 text-[#0A5F42]" />
              <span>
                {exam?.duration_minutes} {t.minutesSuffix}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] text-[#718779] font-bold uppercase">{t.specMarks}</div>
            <div className="text-base sm:text-lg font-black text-[#1C2921] flex items-center justify-center gap-1">
              <Award className="w-4 h-4 text-amber-600" />
              <span>{exam?.total_marks}</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] text-[#718779] font-bold uppercase">{t.specPassing}</div>
            <div className="text-base sm:text-lg font-black text-[#1C2921]">
              {exam?.passing_percentage}%
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] text-[#718779] font-bold uppercase">{t.specQuestions}</div>
            <div className="text-base sm:text-lg font-black text-[#0A5F42]">
              {exam?.questions_count}
            </div>
          </div>

          <div className="space-y-1 col-span-2 sm:col-span-1">
            <div className="text-[10px] text-[#718779] font-bold uppercase">{t.specAttempts}</div>
            <div className="text-base sm:text-lg font-black text-[#1C2921]">
              {pastAttempts.length} /{" "}
              {exam?.attempt_limit === 0 ? t.unlimited : exam?.attempt_limit}
            </div>
          </div>
        </div>

        {/* Rules & Warnings Section */}
        <div className="space-y-4 pt-2">
          <h2 className="text-sm font-extrabold text-[#1C2921] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#0A5F42]" />
            <span>{t.examRulesTitle}</span>
          </h2>

          <div className="space-y-3 text-xs text-[#4A5E52] leading-relaxed">
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-900 block font-bold mb-0.5">
                  {t.rule1Title}
                </strong>
                <span>{t.rule1Text}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#0A5F42] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#1C2921] block font-bold mb-0.5">
                  {t.rule2Title}
                </strong>
                <span>{t.rule2Text}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#1C2921] block font-bold mb-0.5">
                  {t.rule3Title}
                </strong>
                <span>{t.rule3Text}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Start / Action Controls */}
        <div className="pt-4 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-[#718779]">
            {isUpcoming && <span className="font-bold text-amber-600">{t.upcomingNotice}</span>}
            {isClosed && <span className="font-bold text-red-600">{t.closedNotice}</span>}
          </div>

          <div>
            {activeAttempt ? (
              <Link
                href={`/${locale}/portal/student/exams/${examId}/take`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                <span>{t.resumeExamBtn}</span>
              </Link>
            ) : isLimitReached ? (
              <button
                disabled
                className="px-6 py-3 rounded-2xl bg-stone-100 text-stone-500 text-xs sm:text-sm font-bold cursor-not-allowed border border-stone-200"
              >
                {t.limitReachedBtn}
              </button>
            ) : isUpcoming || isClosed ? (
              <button
                disabled
                className="px-6 py-3 rounded-2xl bg-stone-100 text-stone-400 text-xs sm:text-sm font-bold cursor-not-allowed border border-stone-200"
              >
                {t.startExamBtn}
              </button>
            ) : (
              <button
                onClick={() => setIsConfirmOpen(true)}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all"
              >
                <PlayCircle className="w-4 h-4" />
                <span>{t.startExamBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Historical Attempts Table */}
      {pastAttempts.length > 0 && (
        <div className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-4">
          <h2 className="text-sm font-extrabold text-[#1C2921] flex items-center gap-2">
            <History className="w-4 h-4 text-[#0A5F42]" />
            <span>{t.pastAttemptsTitle}</span>
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-[#DCE6D8] text-[#718779] font-bold">
                  <th className="pb-2.5 text-start">{t.colAttemptNum}</th>
                  <th className="pb-2.5 text-start">{t.colStatus}</th>
                  <th className="pb-2.5 text-start">{t.colStartedAt}</th>
                  <th className="pb-2.5 text-start">{t.colSubmittedAt}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D8]/50">
                {pastAttempts.map((att) => (
                  <tr key={att.id} className="py-2.5">
                    <td className="py-2.5 font-bold text-[#1C2921]">
                      Attempt #{att.attempt_number}
                    </td>
                    <td className="py-2.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#EAF2E7] text-[#0A5F42]">
                        {att.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-[#718779]">
                      {new Date(att.started_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-[#718779]">
                      {att.submitted_at
                        ? new Date(att.submitted_at).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {isConfirmOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DCE6D8] space-y-4 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#0A5F42] mx-auto flex items-center justify-center">
              <PlayCircle className="w-8 h-8" />
            </div>

            <h3 className="text-base font-extrabold text-[#1C2921]">
              {t.confirmModalTitle}
            </h3>

            <p className="text-xs text-[#4A5E52] leading-relaxed">
              {t.confirmModalText}
            </p>

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isStarting}
                onClick={() => setIsConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isStarting}
                onClick={handleStartExam}
                className="px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2 disabled:opacity-60"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.starting}</span>
                  </>
                ) : (
                  <span>{t.confirmStart}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
