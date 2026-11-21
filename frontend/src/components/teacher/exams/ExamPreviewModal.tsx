"use client";

import React from "react";
import { Locale } from "../../../lib/types";
import {
  X,
  Clock,
  Award,
  HelpCircle,
  CheckCircle,
  FileText,
  AlertCircle,
  Shuffle,
  Shield,
  Layers,
} from "lucide-react";
import { QuestionData } from "./QuestionEditorModal";

export interface ExamQuestionDetail {
  id: string;
  exam_id: string;
  question_id: string;
  marks: number;
  display_order: number;
  question: QuestionData;
}

export interface ExamPreviewData {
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
  shuffle_questions: boolean;
  shuffle_options: boolean;
  status: string;
  questions_count?: number;
  exam_questions?: ExamQuestionDetail[];
}

interface ExamPreviewModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  exam: ExamPreviewData | null;
}

export default function ExamPreviewModal({
  locale,
  isOpen,
  onClose,
  exam,
}: ExamPreviewModalProps) {
  if (!isOpen || !exam) return null;

  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      title: "امتحان کا پیش نظارہ (Faculty Exam Preview)",
      close: "بند کریں",
      duration: "وقت:",
      minutesSuffix: "منٹ",
      totalMarks: "کل نمبرات:",
      passingRate: "کامیابی شرح:",
      attemptLimit: "امتحانی مواقع:",
      unlimited: "لامحدود",
      questionsCount: "کل سوالات:",
      shuffleQuestions: "سوالات کی بے ترتیبی (Shuffle):",
      shuffleOptions: "اختیارات کی بے ترتیبی (Shuffle):",
      yes: "ہاں",
      no: "نہیں",
      studentNoticeTitle: "طلبہ کے لیے ہدایات:",
      studentNoticeText: "یہ امتحان وقت کی پابندی کے ساتھ لیا جائے گا۔ تمام سوالات حل کرنے کے بعد سبمٹ کریں۔ سرور پر وقت کی خودکار جانچ پڑتال نافذ ہے۔",
      marksSuffix: "نمبر",
      questionNumber: "سوال نمبر",
      teacherAnswerKeyBadge: "استاذ کے لیے تصدیقی جواب",
      explanation: "حل کی وضاحت / اصول:",
      noQuestions: "اس امتحان کے ساتھ ابھی تک کوئی سوال منسلک نہیں کیا گیا۔",
    },
    ar: {
      title: "معاينة الامتحان (Faculty Exam Preview)",
      close: "إغلاق",
      duration: "المدة الزمنية:",
      minutesSuffix: "دقيقة",
      totalMarks: "إجمالي الدرجات:",
      passingRate: "نسبة النجاح:",
      attemptLimit: "المحاولات المسموحة:",
      unlimited: "غير محدود",
      questionsCount: "عدد الأسئلة:",
      shuffleQuestions: "خلط الأسئلة:",
      shuffleOptions: "خلط الخيارات:",
      yes: "نعم",
      no: "لا",
      studentNoticeTitle: "تعليمات الاختبار للطلاب:",
      studentNoticeText: "يخضع هذا الاختبار لتوقيت محكم من الخادم. يرجى الإجابة على جميع الأسئلة ثم الضغط على زر التسليم.",
      marksSuffix: "درجة",
      questionNumber: "السؤال رقم",
      teacherAnswerKeyBadge: "مفتاح الإجابة للمدرس",
      explanation: "شرح الإجابة والنموذج:",
      noQuestions: "لم يتم ربط أي أسئلة بهذا الامتحان حتى الآن.",
    },
    en: {
      title: "Faculty Exam Preview",
      close: "Close Preview",
      duration: "Duration:",
      minutesSuffix: "minutes",
      totalMarks: "Total Marks:",
      passingRate: "Passing Rate:",
      attemptLimit: "Attempt Limit:",
      unlimited: "Unlimited",
      questionsCount: "Questions:",
      shuffleQuestions: "Shuffle Questions:",
      shuffleOptions: "Shuffle Options:",
      yes: "Yes",
      no: "No",
      studentNoticeTitle: "Student Examination Notice:",
      studentNoticeText: "This examination is governed by server-authoritative timers. Ensure all answers are selected and submitted before the allotted time expires.",
      marksSuffix: "marks",
      questionNumber: "Question",
      teacherAnswerKeyBadge: "Faculty Answer Key",
      explanation: "Explanation / Rubric:",
      noQuestions: "No questions attached to this exam yet.",
    },
  }[locale];

  const questions = exam.exam_questions || [];

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#DCE6D8] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#DCE6D8] flex items-center justify-between bg-linear-to-r from-[#074631] to-[#0A5F42] text-white">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-semibold">
              <FileText className="w-3.5 h-3.5" />
              <span>{t.title}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black">{exam.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Configuration Summary Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#0A5F42] shrink-0" />
              <div>
                <div className="text-[10px] text-[#718779] font-medium">{t.duration}</div>
                <div className="font-bold text-[#1C2921]">
                  {exam.duration_minutes} {t.minutesSuffix}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Award className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <div className="text-[10px] text-[#718779] font-medium">{t.totalMarks}</div>
                <div className="font-bold text-[#1C2921]">
                  {exam.total_marks} ({exam.passing_percentage}%)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <div className="text-[10px] text-[#718779] font-medium">{t.attemptLimit}</div>
                <div className="font-bold text-[#1C2921]">
                  {exam.attempt_limit === 0 ? t.unlimited : exam.attempt_limit}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Shuffle className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <div className="text-[10px] text-[#718779] font-medium">{t.questionsCount}</div>
                <div className="font-bold text-[#1C2921]">{questions.length}</div>
              </div>
            </div>
          </div>

          {/* Student Notice Banner */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-950">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              <span>{t.studentNoticeTitle}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800">
              {exam.description || t.studentNoticeText}
            </p>
          </div>

          {/* Questions Render */}
          <div className="space-y-4">
            {questions.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white border border-[#DCE6D8] text-center space-y-2 text-[#4A5E52] text-xs">
                <FileText className="w-8 h-8 text-stone-300 mx-auto" />
                <p>{t.noQuestions}</p>
              </div>
            ) : (
              questions.map((item, index) => {
                const q = item.question;
                return (
                  <div
                    key={item.id || index}
                    className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-3.5"
                  >
                    {/* Question Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-[#0A5F42] text-white text-xs font-black flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>
                        <span className="text-xs font-bold text-[#0A5F42]">
                          {t.questionNumber} {index + 1}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#EAF2E7] text-[#0A5F42]">
                          {item.marks} {t.marksSuffix}
                        </span>
                      </div>

                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                        {t.teacherAnswerKeyBadge}
                      </span>
                    </div>

                    {/* Question Prompt */}
                    <p className="text-sm font-bold text-[#1C2921] leading-relaxed">
                      {q.question_text}
                    </p>

                    {/* Options Preview */}
                    {q.options && q.options.length > 0 ? (
                      <div className="space-y-2 pt-1">
                        {q.options.map((opt, oIdx) => {
                          const optionLetter = String.fromCharCode(65 + oIdx);
                          return (
                            <div
                              key={opt.id || oIdx}
                              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                                opt.is_correct
                                  ? "border-emerald-400 bg-emerald-50 text-emerald-900 font-bold"
                                  : "border-[#DCE6D8] bg-[#F6F9F5] text-[#1C2921]"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                    opt.is_correct
                                      ? "bg-emerald-600 text-white"
                                      : "bg-white border border-stone-300 text-stone-600"
                                  }`}
                                >
                                  {optionLetter}
                                </span>
                                <span>{opt.option_text}</span>
                              </div>
                              {opt.is_correct && (
                                <span className="text-[11px] font-bold text-emerald-700">
                                  ✓ Correct
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      /* Short answer / essay placeholder */
                      <div className="p-3.5 rounded-xl border border-dashed border-[#DCE6D8] bg-[#F6F9F5] text-stone-400 text-xs italic">
                        {q.question_type === "SHORT_ANSWER"
                          ? "[Student short text answer input box]"
                          : "[Student descriptive essay response editor]"}
                      </div>
                    )}

                    {/* Explanation */}
                    {q.explanation && (
                      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs space-y-0.5">
                        <div className="font-bold flex items-center gap-1 text-[11px]">
                          <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
                          <span>{t.explanation}</span>
                        </div>
                        <p className="leading-relaxed">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#DCE6D8] flex items-center justify-end bg-[#F6F9F5]">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
