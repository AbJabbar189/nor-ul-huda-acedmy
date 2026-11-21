"use client";

import React, { useState, useEffect } from "react";
import { Locale } from "../../../lib/types";
import { X, Plus, Trash2, AlertCircle, Check, HelpCircle } from "lucide-react";

export interface QuestionOptionItem {
  id?: string;
  option_text: string;
  is_correct: boolean;
  display_order: number;
}

export interface QuestionData {
  id?: string;
  question_bank_id?: string;
  question_text: string;
  question_type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER" | "ESSAY";
  difficulty: "EASY" | "MEDIUM" | "HARD";
  explanation?: string | null;
  default_marks: number;
  options?: QuestionOptionItem[];
}

interface QuestionEditorModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  onSave: (question: QuestionData) => Promise<void>;
  initialData?: QuestionData | null;
  bankId: string;
}

export default function QuestionEditorModal({
  locale,
  isOpen,
  onClose,
  onSave,
  initialData,
  bankId,
}: QuestionEditorModalProps) {
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      modalTitleNew: "نیا سوال شامل کریں",
      modalTitleEdit: "سوال کی تدوین کریں",
      promptLabel: "سوال کا متن (Prompt)",
      promptPlaceholder: "یہاں سوال تحریر فرمائیں...",
      typeLabel: "سوال کی نوعیت",
      typeSingle: "واحد انتخاب (Single Choice MCQ)",
      typeMultiple: "کثیر انتخاب (Multiple Choice MCQ)",
      typeTrueFalse: "صحیح / غلط (True / False)",
      typeShortAnswer: "مختصر جواب (Short Answer)",
      typeEssay: "تفصیلی / انشائیہ (Essay)",
      diffLabel: "درجہ مشکل",
      diffEasy: "آسان (Easy)",
      diffMedium: "متوسط (Medium)",
      diffHard: "مشکل (Hard)",
      marksLabel: "طے شدہ نمبرات (Default Marks)",
      explanationLabel: "حل / وضاحتی رہنمائی (Teacher Explanation / Rubric)",
      explanationPlaceholder: "طالب علم کے لیے حل یا جانچ پڑتال کے اصول...",
      optionsTitle: "جوابی اختیارات (Answer Options)",
      addOptionBtn: "نیا اختیار شامل کریں",
      correctAnswerHint: "صحیح جواب کو منتخب کریں",
      optionPlaceholder: "اختیار کا متن درج کریں...",
      trueLabel: "صحیح (True)",
      falseLabel: "غلط (False)",
      saveBtn: "محفوظ کریں",
      savingBtn: "محفوظ ہو رہا ہے...",
      cancelBtn: "منسوخ کریں",
      errPromptReq: "سوال کا متن کم از کم 3 حروف پر مشتمل ہونا ضروری ہے۔",
      errOptionsMin: "اس نوعیت کے سوال کے لیے کم از کم 2 اختیارات لازمی ہیں۔",
      errSingleCorrect: "واحد انتخابی سوال میں صرف ایک صحیح اختیار کا انتخاب ضروری ہے۔",
      errMultiCorrect: "کثیر انتخابی سوال میں کم از کم ایک صحیح اختیار کا انتخاب لازمی ہے۔",
      errOptionEmpty: "کوئی بھی جوابی اختیار خالی نہیں چھوڑا جا سکتا۔",
      errMarks: "نمبرات 0.1 سے 100 کے درمیان ہونے چاہئیں۔",
    },
    ar: {
      modalTitleNew: "إضافة سؤال جديد",
      modalTitleEdit: "تعديل السؤال",
      promptLabel: "نص السؤال (Prompt)",
      promptPlaceholder: "اكتب نص السؤال هنا...",
      typeLabel: "نوع السؤال",
      typeSingle: "اختيار من متعدد أحادي (Single Choice)",
      typeMultiple: "اختيار من متعدد مركب (Multiple Choice)",
      typeTrueFalse: "صح أم خطأ (True / False)",
      typeShortAnswer: "إجابة قصيرة (Short Answer)",
      typeEssay: "سؤال مقالي (Essay)",
      diffLabel: "مستوى الصعوبة",
      diffEasy: "سهل (Easy)",
      diffMedium: "متوسط (Medium)",
      diffHard: "صعب (Hard)",
      marksLabel: "الدرجات الافتراضية (Default Marks)",
      explanationLabel: "التوضيح ونموذج الإجابة (Teacher Explanation / Rubric)",
      explanationPlaceholder: "شرح الإجابة أو معايير التصحيح...",
      optionsTitle: "خيارات الإجابة (Answer Options)",
      addOptionBtn: "إضافة خيار جديد",
      correctAnswerHint: "حدد الإجابة الصحيحة",
      optionPlaceholder: "أدخل نص الخيار...",
      trueLabel: "صحيح (True)",
      falseLabel: "خطأ (False)",
      saveBtn: "حفظ السؤال",
      savingBtn: "جارٍ الحفظ...",
      cancelBtn: "إلغاء",
      errPromptReq: "يجب ألا يقل نص السؤال عن 3 أحرف.",
      errOptionsMin: "يتطلب هذا النوع من الأسئلة خيارين على الأقل.",
      errSingleCorrect: "يجب تحديد خيار صحيح واحد بالضبط للسؤال أحادي الاختيار.",
      errMultiCorrect: "يجب تحديد خيار صحيح واحد على الأقل للسؤال متعدد الخيارات.",
      errOptionEmpty: "لا يمكن ترك أي خيار إجابة فارغاً.",
      errMarks: "يجب أن تكون الدرجات بين 0.1 و 100.",
    },
    en: {
      modalTitleNew: "Add New Question",
      modalTitleEdit: "Edit Question",
      promptLabel: "Question Prompt",
      promptPlaceholder: "Write the question text here...",
      typeLabel: "Question Type",
      typeSingle: "Single Choice MCQ",
      typeMultiple: "Multiple Choice MCQ",
      typeTrueFalse: "True / False",
      typeShortAnswer: "Short Answer",
      typeEssay: "Essay / Descriptive",
      diffLabel: "Difficulty",
      diffEasy: "Easy",
      diffMedium: "Medium",
      diffHard: "Hard",
      marksLabel: "Default Marks",
      explanationLabel: "Explanation / Grading Rubric",
      explanationPlaceholder: "Answer guide, explanation, or scoring criteria...",
      optionsTitle: "Answer Options",
      addOptionBtn: "Add Option",
      correctAnswerHint: "Select correct answer(s)",
      optionPlaceholder: "Option text...",
      trueLabel: "True",
      falseLabel: "False",
      saveBtn: "Save Question",
      savingBtn: "Saving...",
      cancelBtn: "Cancel",
      errPromptReq: "Question prompt must be at least 3 characters.",
      errOptionsMin: "At least 2 options are required for this question type.",
      errSingleCorrect: "Exactly one correct option must be selected for single choice.",
      errMultiCorrect: "At least one correct option must be selected for multiple choice.",
      errOptionEmpty: "Option text cannot be empty.",
      errMarks: "Marks must be between 0.1 and 100.0.",
    },
  }[locale];

  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState<QuestionData["question_type"]>("SINGLE_CHOICE");
  const [difficulty, setDifficulty] = useState<QuestionData["difficulty"]>("MEDIUM");
  const [explanation, setExplanation] = useState("");
  const [defaultMarks, setDefaultMarks] = useState<number>(1.0);
  const [options, setOptions] = useState<QuestionOptionItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialData) {
      setQuestionText(initialData.question_text || "");
      setQuestionType(initialData.question_type || "SINGLE_CHOICE");
      setDifficulty(initialData.difficulty || "MEDIUM");
      setExplanation(initialData.explanation || "");
      setDefaultMarks(initialData.default_marks || 1.0);
      setOptions(
        initialData.options && initialData.options.length > 0
          ? initialData.options.map((opt, idx) => ({
              id: opt.id,
              option_text: opt.option_text,
              is_correct: opt.is_correct,
              display_order: opt.display_order ?? idx,
            }))
          : getDefaultOptionsForType(initialData.question_type || "SINGLE_CHOICE")
      );
    } else {
      // Default reset
      setQuestionText("");
      setQuestionType("SINGLE_CHOICE");
      setDifficulty("MEDIUM");
      setExplanation("");
      setDefaultMarks(1.0);
      setOptions(getDefaultOptionsForType("SINGLE_CHOICE"));
    }
    setErrorMsg(null);
  }, [initialData, isOpen]);

  function getDefaultOptionsForType(type: QuestionData["question_type"]): QuestionOptionItem[] {
    if (type === "TRUE_FALSE") {
      return [
        { option_text: t.trueLabel, is_correct: true, display_order: 0 },
        { option_text: t.falseLabel, is_correct: false, display_order: 1 },
      ];
    }
    if (type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE") {
      return [
        { option_text: "", is_correct: true, display_order: 0 },
        { option_text: "", is_correct: false, display_order: 1 },
      ];
    }
    return [];
  }

  const handleTypeChange = (newType: QuestionData["question_type"]) => {
    setQuestionType(newType);
    setErrorMsg(null);
    setOptions(getDefaultOptionsForType(newType));
  };

  const handleAddOption = () => {
    setOptions((prev) => [
      ...prev,
      {
        option_text: "",
        is_correct: false,
        display_order: prev.length,
      },
    ]);
  };

  const handleRemoveOption = (index: number) => {
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOptionTextChange = (index: number, text: string) => {
    setOptions((prev) =>
      prev.map((opt, idx) => (idx === index ? { ...opt, option_text: text } : opt))
    );
  };

  const handleToggleCorrect = (index: number) => {
    if (questionType === "SINGLE_CHOICE" || questionType === "TRUE_FALSE") {
      // Radio behavior
      setOptions((prev) =>
        prev.map((opt, idx) => ({
          ...opt,
          is_correct: idx === index,
        }))
      );
    } else if (questionType === "MULTIPLE_CHOICE") {
      // Checkbox behavior
      setOptions((prev) =>
        prev.map((opt, idx) => (idx === index ? { ...opt, is_correct: !opt.is_correct } : opt))
      );
    }
  };

  const validate = (): boolean => {
    if (!questionText.trim() || questionText.trim().length < 3) {
      setErrorMsg(t.errPromptReq);
      return false;
    }
    if (isNaN(defaultMarks) || defaultMarks < 0.1 || defaultMarks > 100.0) {
      setErrorMsg(t.errMarks);
      return false;
    }

    if (questionType === "SINGLE_CHOICE" || questionType === "MULTIPLE_CHOICE" || questionType === "TRUE_FALSE") {
      if (options.length < 2) {
        setErrorMsg(t.errOptionsMin);
        return false;
      }
      for (const opt of options) {
        if (!opt.option_text.trim()) {
          setErrorMsg(t.errOptionEmpty);
          return false;
        }
      }
      const correctCount = options.filter((o) => o.is_correct).length;
      if (questionType === "SINGLE_CHOICE" || questionType === "TRUE_FALSE") {
        if (correctCount !== 1) {
          setErrorMsg(t.errSingleCorrect);
          return false;
        }
      }
      if (questionType === "MULTIPLE_CHOICE") {
        if (correctCount < 1) {
          setErrorMsg(t.errMultiCorrect);
          return false;
        }
      }
    }

    setErrorMsg(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const payload: QuestionData = {
        ...(initialData?.id ? { id: initialData.id } : {}),
        question_bank_id: bankId,
        question_text: questionText.trim(),
        question_type: questionType,
        difficulty,
        explanation: explanation.trim() || null,
        default_marks: Number(defaultMarks),
        options:
          questionType === "SHORT_ANSWER" || questionType === "ESSAY"
            ? []
            : options.map((opt, idx) => ({
                id: opt.id,
                option_text: opt.option_text.trim(),
                is_correct: opt.is_correct,
                display_order: idx,
              })),
      };

      await onSave(payload);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save question.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-[#DCE6D8] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#DCE6D8] flex items-center justify-between bg-[#F6F9F5]">
          <div>
            <h2 className="text-lg font-extrabold text-[#0A5F42]">
              {initialData ? t.modalTitleEdit : t.modalTitleNew}
            </h2>
            <p className="text-xs text-[#4A5E52] mt-0.5">
              {bankId ? `Bank ID: ${bankId.slice(0, 8)}...` : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#4A5E52] hover:text-[#1C2921] hover:bg-[#EAF2E7] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Question Text */}
          <div>
            <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
              {t.promptLabel} <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder={t.promptPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] focus:border-transparent outline-hidden resize-y"
              required
            />
          </div>

          {/* Type & Difficulty Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                {t.typeLabel}
              </label>
              <select
                value={questionType}
                onChange={(e) => handleTypeChange(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#1C2921] bg-white focus:ring-2 focus:ring-[#0A5F42] outline-hidden"
              >
                <option value="SINGLE_CHOICE">{t.typeSingle}</option>
                <option value="MULTIPLE_CHOICE">{t.typeMultiple}</option>
                <option value="TRUE_FALSE">{t.typeTrueFalse}</option>
                <option value="SHORT_ANSWER">{t.typeShortAnswer}</option>
                <option value="ESSAY">{t.typeEssay}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                {t.diffLabel}
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#1C2921] bg-white focus:ring-2 focus:ring-[#0A5F42] outline-hidden"
              >
                <option value="EASY">{t.diffEasy}</option>
                <option value="MEDIUM">{t.diffMedium}</option>
                <option value="HARD">{t.diffHard}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                {t.marksLabel}
              </label>
              <input
                type="number"
                step="0.5"
                min="0.1"
                max="100.0"
                value={defaultMarks}
                onChange={(e) => setDefaultMarks(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden"
                required
              />
            </div>
          </div>

          {/* Options Section (For MCQ and True/False) */}
          {(questionType === "SINGLE_CHOICE" ||
            questionType === "MULTIPLE_CHOICE" ||
            questionType === "TRUE_FALSE") && (
            <div className="space-y-3 pt-3 border-t border-[#DCE6D8]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-[#1C2921]">{t.optionsTitle}</h3>
                  <p className="text-[11px] text-[#4A5E52]">{t.correctAnswerHint}</p>
                </div>
                {questionType !== "TRUE_FALSE" && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0A5F42] bg-[#EAF2E7] hover:bg-[#DCE6D8] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.addOptionBtn}</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {options.map((opt, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                      opt.is_correct
                        ? "border-emerald-400 bg-emerald-50/50"
                        : "border-[#DCE6D8] bg-[#F6F9F5]"
                    }`}
                  >
                    {/* Correct Selector (Radio or Checkbox) */}
                    <button
                      type="button"
                      onClick={() => handleToggleCorrect(idx)}
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        opt.is_correct
                          ? "bg-emerald-600 text-white"
                          : "border-2 border-stone-300 hover:border-emerald-500 bg-white"
                      }`}
                      title={t.correctAnswerHint}
                    >
                      {opt.is_correct && <Check className="w-4 h-4 stroke-[3]" />}
                    </button>

                    {/* Option Text Input */}
                    <input
                      type="text"
                      value={opt.option_text}
                      onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                      placeholder={`${t.optionPlaceholder} (${idx + 1})`}
                      disabled={questionType === "TRUE_FALSE"}
                      className={`flex-1 px-3 py-1.5 rounded-lg border text-xs text-[#1C2921] bg-white focus:ring-2 focus:ring-[#0A5F42] outline-hidden ${
                        opt.is_correct ? "border-emerald-300 font-bold" : "border-[#DCE6D8]"
                      }`}
                      required
                    />

                    {/* Remove Option Button */}
                    {questionType !== "TRUE_FALSE" && options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Explanation / Rubric */}
          <div className="pt-3 border-t border-[#DCE6D8]">
            <label className="block text-xs font-bold text-[#1C2921] mb-1.5 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#0A5F42]" />
              <span>{t.explanationLabel}</span>
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder={t.explanationPlaceholder}
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden resize-y"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#DCE6D8] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5] transition-colors"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              {isSaving ? t.savingBtn : t.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
