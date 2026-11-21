"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  Check,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  BookOpen,
  FolderOpen,
  Loader2,
  X,
  Layers,
} from "lucide-react";
import { QuestionData } from "./QuestionEditorModal";
import { ExamQuestionDetail } from "./ExamPreviewModal";
import { QuestionBankItem } from "./QuestionBankManager";

interface ExamQuestionSelectorProps {
  locale: Locale;
  examId: string;
  courseId: string;
  examTotalMarks: number;
  attachedQuestions: ExamQuestionDetail[];
  onQuestionsChange: (updated: ExamQuestionDetail[]) => void;
}

export default function ExamQuestionSelector({
  locale,
  examId,
  courseId,
  examTotalMarks,
  attachedQuestions,
  onQuestionsChange,
}: ExamQuestionSelectorProps) {
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      sectionTitle: "امتحانی سوالات اور ترتیب (Questions & Ordering)",
      sectionSubtitle: "سوالات کی ترتیب، فی سوال نمبرات، اور بینک سے سوالات منسلک کریں۔",
      addFromBankBtn: "بینک سے سوالات منتخب کریں",
      marksMonitorTitle: "نمبرات کا تقابل:",
      marksMatched: "نمبرات کا میزان مکمل طور پر درست ہے!",
      marksMismatchWarning: "متنبہ: سوالات کے کل نمبرات امتحان کے طے شدہ نمبرات سے مطابقت نہیں رکھتے۔",
      totalTarget: "امتحان کے طے شدہ نمبرات:",
      currentSum: "منتخب سوالات کے مجموعی نمبرات:",
      difference: "فرق:",
      noQuestionsAttached: "اس امتحان میں فی الوقت کوئی سوال شامل نہیں ہے۔",
      drawerTitle: "سوال بینک سے انتخاب کریں",
      selectBankLabel: "سوال بینک منتخب کریں",
      allBanks: "-- تمام سوال بینک --",
      searchPlaceholder: "سوال کا متن تلاش کریں...",
      attachBtn: "امتحان میں شامل کریں",
      alreadyAttached: "پہلے سے شامل ہے",
      marksLabel: "نمبر:",
      moveUp: "اوپر کریں",
      moveDown: "نیچے کریں",
      removeBtn: "حذف کریں",
      savingReorder: "ترتیب محفوظ ہو رہی ہے...",
      attachSuccess: "سوال کامیابی سے شامل ہو گیا۔",
      removeSuccess: "سوال امتحان سے خارج کر دیا گیا۔",
      errorPrefix: "خرابی: ",
      loadingBanks: "بینک لوڈ ہو رہے ہیں...",
      loadingQuestions: "سوالات لوڈ ہو رہے ہیں...",
      noQuestionsInBank: "اس بینک میں کوئی سوال دستیاب نہیں ہے۔",
      closeDrawer: "بند کریں",
    },
    ar: {
      sectionTitle: "أسئلة الامتحان والترتيب (Questions & Ordering)",
      sectionSubtitle: "إدارة ترتيب الأسئلة، درجات كل سؤال، وإرفاق الأسئلة من بنوك الأسئلة.",
      addFromBankBtn: "إضافة أسئلة من بنك الأسئلة",
      marksMonitorTitle: "مطابقة مجموع الدرجات:",
      marksMatched: "إجمالي درجات الأسئلة مطابق للدرجة الكلية للامتحان!",
      marksMismatchWarning: "تنبيه: مجموع درجات الأسئلة الحالي لا يتطابق مع الدرجة الكلية المحددة للامتحان.",
      totalTarget: "الدرجة الكلية للامتحان:",
      currentSum: "مجموع درجات الأسئلة الحالية:",
      difference: "الفارق:",
      noQuestionsAttached: "لا توجد أسئلة مضافة لهذا الامتحان حالياً.",
      drawerTitle: "إضافة أسئلة من بنك الأسئلة",
      selectBankLabel: "اختر بنك الأسئلة",
      allBanks: "-- جميع بنوك الأسئلة --",
      searchPlaceholder: "بحث في نص السؤال...",
      attachBtn: "إرفاق بالامتحان",
      alreadyAttached: "تمت إضافته مسبقاً",
      marksLabel: "الدرجات:",
      moveUp: "تحريك لأعلى",
      moveDown: "تحريك لأسفل",
      removeBtn: "حذف من الامتحان",
      savingReorder: "جارٍ حفظ الترتيب...",
      attachSuccess: "تمت إضافة السؤال بنجاح.",
      removeSuccess: "تمت إزالة السؤال من الامتحان.",
      errorPrefix: "خطأ: ",
      loadingBanks: "جارٍ تحميل البنوك...",
      loadingQuestions: "جارٍ تحميل الأسئلة...",
      noQuestionsInBank: "لا توجد أسئلة في هذا البنك.",
      closeDrawer: "إغلاق",
    },
    en: {
      sectionTitle: "Exam Questions & Ordering",
      sectionSubtitle: "Manage question sequence, custom marks per question, and attach questions from banks.",
      addFromBankBtn: "Attach Questions from Bank",
      marksMonitorTitle: "Marks Reconciliation:",
      marksMatched: "Question marks perfectly reconcile with the total exam marks!",
      marksMismatchWarning: "Notice: The sum of question marks does not match the configured exam total marks.",
      totalTarget: "Target Exam Total:",
      currentSum: "Current Questions Sum:",
      difference: "Difference:",
      noQuestionsAttached: "No questions attached to this exam yet.",
      drawerTitle: "Attach Questions from Bank",
      selectBankLabel: "Select Question Bank",
      allBanks: "-- All Question Banks --",
      searchPlaceholder: "Search question text...",
      attachBtn: "Attach to Exam",
      alreadyAttached: "Already Added",
      marksLabel: "Marks:",
      moveUp: "Move Up",
      moveDown: "Move Down",
      removeBtn: "Remove",
      savingReorder: "Saving sequence...",
      attachSuccess: "Question attached successfully.",
      removeSuccess: "Question removed from exam.",
      errorPrefix: "Error: ",
      loadingBanks: "Loading banks...",
      loadingQuestions: "Loading questions...",
      noQuestionsInBank: "No questions available in this bank.",
      closeDrawer: "Close",
    },
  }[locale];

  // Bank selection drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [banks, setBanks] = useState<QuestionBankItem[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [bankQuestions, setBankQuestions] = useState<QuestionData[]>([]);
  const [isLoadingBanks, setIsLoadingBanks] = useState(false);
  const [isLoadingBankQuestions, setIsLoadingBankQuestions] = useState(false);
  const [searchBankQuery, setSearchBankQuery] = useState("");
  const [customMarksMap, setCustomMarksMap] = useState<Record<string, number>>({});

  const [isReordering, setIsReordering] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load question banks for selection
  const loadBanks = useCallback(async () => {
    setIsLoadingBanks(true);
    try {
      const data = await apiFetch<QuestionBankItem[]>("/api/v1/lms/admin/question-banks");
      setBanks(data);
      if (data.length > 0 && !selectedBankId) {
        // Prefer a bank matching courseId if exists
        const matching = data.find((b) => b.course_id === courseId);
        setSelectedBankId(matching ? matching.id : data[0].id);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load question banks.");
    } finally {
      setIsLoadingBanks(false);
    }
  }, [courseId, selectedBankId]);

  useEffect(() => {
    if (isDrawerOpen) {
      loadBanks();
    }
  }, [isDrawerOpen, loadBanks]);

  // Load questions for selected bank
  const loadBankQuestions = useCallback(async (bId: string) => {
    if (!bId) return;
    setIsLoadingBankQuestions(true);
    try {
      const data = await apiFetch<QuestionData[]>(
        `/api/v1/lms/admin/question-banks/${bId}/questions`
      );
      setBankQuestions(data);

      // Initialize custom marks default
      const initialMarks: Record<string, number> = {};
      for (const q of data) {
        if (q.id) {
          initialMarks[q.id] = q.default_marks || 1.0;
        }
      }
      setCustomMarksMap((prev) => ({ ...initialMarks, ...prev }));
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load bank questions.");
    } finally {
      setIsLoadingBankQuestions(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBankId) {
      loadBankQuestions(selectedBankId);
    } else {
      setBankQuestions([]);
    }
  }, [selectedBankId, loadBankQuestions]);

  // Check which question IDs are already attached
  const attachedQuestionIdSet = new Set(attachedQuestions.map((item) => item.question_id));

  // Marks sum calculation
  const currentMarksSum = attachedQuestions.reduce((acc, item) => acc + (item.marks || 0), 0);
  const marksDifference = Math.round((currentMarksSum - examTotalMarks) * 100) / 100;
  const isMarksReconciled = Math.abs(marksDifference) < 0.001;

  // 1. Attach Question
  const handleAttachQuestion = async (question: QuestionData) => {
    if (!question.id) return;
    setErrorMessage(null);
    try {
      const marks = customMarksMap[question.id] ?? question.default_marks ?? 1.0;
      const nextOrder = attachedQuestions.length + 1;

      const response = await apiFetch<ExamQuestionDetail>(
        `/api/v1/lms/admin/exams/${examId}/questions`,
        {
          method: "POST",
          body: JSON.stringify({
            question_id: question.id,
            marks: Number(marks),
            display_order: nextOrder,
          }),
        }
      );

      onQuestionsChange([...attachedQuestions, response]);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to attach question to exam.");
    }
  };

  // 2. Remove Question
  const handleRemoveQuestion = async (questionId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/v1/lms/admin/exams/${examId}/questions/${questionId}`, {
        method: "DELETE",
      });

      const updated = attachedQuestions.filter((item) => item.question_id !== questionId);
      // Re-index display orders
      const reindexed = updated.map((item, idx) => ({ ...item, display_order: idx + 1 }));
      onQuestionsChange(reindexed);

      // Persist reorder if non-empty
      if (reindexed.length > 0) {
        await apiFetch(`/api/v1/lms/admin/exams/${examId}/questions/reorder`, {
          method: "PUT",
          body: JSON.stringify({
            items: reindexed.map((item) => ({
              question_id: item.question_id,
              display_order: item.display_order,
              marks: item.marks,
            })),
          }),
        });
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to remove question.");
    }
  };

  // 3. Move Up / Move Down
  const handleMove = async (index: number, direction: "up" | "down") => {
    if (
      (direction === "up" && index === 0) ||
      (direction === "down" && index === attachedQuestions.length - 1)
    ) {
      return;
    }

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const newItems = [...attachedQuestions];
    const temp = newItems[index];
    newItems[index] = newItems[targetIndex];
    newItems[targetIndex] = temp;

    // Re-index display_order
    const reindexed = newItems.map((item, idx) => ({ ...item, display_order: idx + 1 }));
    onQuestionsChange(reindexed);

    // Call reorder API
    setIsReordering(true);
    setErrorMessage(null);
    try {
      await apiFetch(`/api/v1/lms/admin/exams/${examId}/questions/reorder`, {
        method: "PUT",
        body: JSON.stringify({
          items: reindexed.map((item) => ({
            question_id: item.question_id,
            display_order: item.display_order,
            marks: item.marks,
          })),
        }),
      });
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to persist question reordering.");
    } finally {
      setIsReordering(false);
    }
  };

  // 4. Update Custom Marks inline for attached question
  const handleUpdateMarks = async (questionId: string, newMarks: number) => {
    if (newMarks < 0.1 || newMarks > 100.0) return;

    const updated = attachedQuestions.map((item) =>
      item.question_id === questionId ? { ...item, marks: newMarks } : item
    );
    onQuestionsChange(updated);

    try {
      await apiFetch(`/api/v1/lms/admin/exams/${examId}/questions/reorder`, {
        method: "PUT",
        body: JSON.stringify({
          items: updated.map((item) => ({
            question_id: item.question_id,
            display_order: item.display_order,
            marks: item.marks,
          })),
        }),
      });
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to update question marks.");
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header & Attach Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-[#0A5F42] flex items-center gap-2">
            <Layers className="w-5 h-5" />
            <span>{t.sectionTitle}</span>
          </h2>
          <p className="text-xs text-[#4A5E52] mt-0.5">{t.sectionSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.addFromBankBtn}</span>
        </button>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="p-1 text-red-700 hover:bg-red-100 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Marks Reconciliation Monitor Banner */}
      <div
        className={`p-4 rounded-2xl border transition-all text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isMarksReconciled
            ? "border-emerald-300 bg-emerald-50/80 text-emerald-900"
            : "border-amber-300 bg-amber-50/80 text-amber-900"
        }`}
      >
        <div className="space-y-1">
          <div className="font-extrabold flex items-center gap-1.5">
            {isMarksReconciled ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600" />
            )}
            <span>{isMarksReconciled ? t.marksMatched : t.marksMismatchWarning}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] opacity-90">
            <span>
              {t.totalTarget} <strong>{examTotalMarks}</strong>
            </span>
            <span>
              {t.currentSum} <strong>{currentMarksSum}</strong>
            </span>
            {!isMarksReconciled && (
              <span className="font-bold text-amber-950">
                {t.difference} {marksDifference > 0 ? `+${marksDifference}` : marksDifference}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Attached Questions Table / List */}
      <div className="space-y-3">
        {attachedQuestions.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
            <Layers className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="text-xs text-[#4A5E52]">{t.noQuestionsAttached}</p>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addFromBankBtn}</span>
            </button>
          </div>
        ) : (
          attachedQuestions.map((item, index) => {
            const q = item.question;
            return (
              <div
                key={item.id || item.question_id || index}
                className="p-4 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-[#0A5F42]/30 transition-all"
              >
                {/* Reorder and Index Controls */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      disabled={index === 0 || isReordering}
                      onClick={() => handleMove(index, "up")}
                      className="p-1 rounded text-stone-400 hover:text-[#0A5F42] hover:bg-[#EAF2E7] disabled:opacity-30"
                      title={t.moveUp}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === attachedQuestions.length - 1 || isReordering}
                      onClick={() => handleMove(index, "down")}
                      className="p-1 rounded text-stone-400 hover:text-[#0A5F42] hover:bg-[#EAF2E7] disabled:opacity-30"
                      title={t.moveDown}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="w-7 h-7 rounded-lg bg-[#EAF2E7] text-[#0A5F42] font-black text-xs flex items-center justify-center">
                    {index + 1}
                  </span>
                </div>

                {/* Question Info */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                      {q?.question_type || "MCQ"}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      {q?.difficulty || "MEDIUM"}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#1C2921] line-clamp-2">
                    {q?.question_text || "Question prompt"}
                  </p>
                </div>

                {/* Marks Edit & Remove Action */}
                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C2921]">
                    <span className="text-[11px] text-[#718779]">{t.marksLabel}</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      max="100.0"
                      value={item.marks}
                      onChange={(e) =>
                        handleUpdateMarks(item.question_id, parseFloat(e.target.value) || 0)
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-[#DCE6D8] text-center font-bold text-xs focus:ring-2 focus:ring-[#0A5F42] outline-hidden"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(item.question_id)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title={t.removeBtn}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Drawer / Modal: Attach Questions from Bank */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-[#DCE6D8] overflow-hidden">
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#DCE6D8] flex items-center justify-between bg-[#F6F9F5]">
              <div>
                <h3 className="text-base font-extrabold text-[#0A5F42]">{t.drawerTitle}</h3>
                <p className="text-xs text-[#4A5E52] mt-0.5">
                  Exam ID: {examId.slice(0, 8)}...
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-[#EAF2E7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Bank Select & Search Row */}
            <div className="p-4 border-b border-[#DCE6D8] grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white">
              <div>
                <label className="block text-[11px] font-bold text-[#1C2921] mb-1">
                  {t.selectBankLabel}
                </label>
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.questions_count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1C2921] mb-1">
                  {t.searchPlaceholder}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute top-2.5 start-3" />
                  <input
                    type="text"
                    value={searchBankQuery}
                    onChange={(e) => setSearchBankQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Questions to Attach List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {isLoadingBankQuestions ? (
                <div className="p-8 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#0A5F42] animate-spin mx-auto" />
                  <p className="text-xs text-[#4A5E52]">{t.loadingQuestions}</p>
                </div>
              ) : bankQuestions.length === 0 ? (
                <div className="p-8 text-center space-y-2 text-xs text-[#4A5E52]">
                  <p>{t.noQuestionsInBank}</p>
                </div>
              ) : (
                bankQuestions
                  .filter((q) => {
                    if (
                      searchBankQuery.trim() &&
                      !q.question_text.toLowerCase().includes(searchBankQuery.toLowerCase())
                    ) {
                      return false;
                    }
                    return true;
                  })
                  .map((q) => {
                    const isAlreadyAttached = q.id ? attachedQuestionIdSet.has(q.id) : false;
                    const qMarks = q.id
                      ? customMarksMap[q.id] ?? q.default_marks ?? 1.0
                      : q.default_marks;

                    return (
                      <div
                        key={q.id}
                        className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                          isAlreadyAttached
                            ? "border-emerald-200 bg-emerald-50/40 opacity-75"
                            : "border-[#DCE6D8] bg-white hover:border-[#0A5F42]/30"
                        }`}
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF2E7] text-[#0A5F42]">
                              {q.question_type}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                              {q.difficulty}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#1C2921] line-clamp-2">
                            {q.question_text}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                          {!isAlreadyAttached && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-[#1C2921]">
                              <span>{t.marksLabel}</span>
                              <input
                                type="number"
                                step="0.5"
                                min="0.1"
                                max="100.0"
                                value={qMarks}
                                onChange={(e) => {
                                  if (q.id) {
                                    setCustomMarksMap({
                                      ...customMarksMap,
                                      [q.id]: parseFloat(e.target.value) || 0,
                                    });
                                  }
                                }}
                                className="w-14 px-1.5 py-1 rounded-lg border border-[#DCE6D8] text-center text-xs focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-bold"
                              />
                            </div>
                          )}

                          {isAlreadyAttached ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>{t.alreadyAttached}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAttachQuestion(q)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{t.attachBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#DCE6D8] flex items-center justify-end bg-[#F6F9F5]">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="px-5 py-2 rounded-xl bg-white border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#EAF2E7] transition-colors"
              >
                {t.closeDrawer}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
