"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Locale } from "../../../lib/types";
import { apiFetch } from "../../../lib/api-client";
import {
  FileQuestion,
  Plus,
  Trash2,
  Edit3,
  Search,
  Filter,
  CheckCircle,
  HelpCircle,
  AlertCircle,
  Loader2,
  FolderPlus,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  RefreshCw,
} from "lucide-react";
import QuestionEditorModal, { QuestionData } from "./QuestionEditorModal";

export interface QuestionBankItem {
  id: string;
  title: string;
  description?: string | null;
  course_id?: string | null;
  created_by_user_id: string;
  status: string;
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

interface QuestionBankManagerProps {
  locale: Locale;
}

export default function QuestionBankManager({ locale }: QuestionBankManagerProps) {
  const isRtl = locale === "ur" || locale === "ar";

  const t = {
    ur: {
      pageTitle: "بینکِ سوالات (Question Banks)",
      pageSubtitle: "امتحانات اور کوئزز کے لیے سوالات کے ذخائر منظم اور مرتب کریں۔",
      newBankBtn: "نیا سوال بینک بنائیں",
      coursesFilterAll: "تمام تفویض کردہ کورسز",
      bankSelectPrompt: "سوالات دیکھنے کے لیے بائیں جانب سے بینک منتخب کریں۔",
      searchQuestionsPlaceholder: "سوال کا متن تلاش کریں...",
      filterAllTypes: "تمام اقسام",
      filterAllDifficulties: "تمام درجات",
      filterEasy: "آسان",
      filterMedium: "متوسط",
      filterHard: "مشکل",
      typeSingle: "واحد انتخاب",
      typeMulti: "کثیر انتخاب",
      typeTF: "صحیح / غلط",
      typeShort: "مختصر جواب",
      typeEssay: "انشائیہ",
      marksSuffix: "نمبر",
      addQuestionBtn: "نیا سوال شامل کریں",
      noBanksFound: "کوئی سوال بینک نہیں ملا۔",
      noQuestionsInBank: "اس بینک میں ابھی تک کوئی سوال شامل نہیں ہے۔",
      createFirstQuestion: "پہلا سوال شامل کریں",
      modalCreateBankTitle: "نیا سوال بینک تشکیل دیں",
      modalBankTitleLabel: "بینک کا عنوان",
      modalBankTitlePlaceholder: "مثلاً: فقہ العبادات - سوالات برائے سمسٹر 1",
      modalBankDescLabel: "تفصیل (اختیاری)",
      modalBankDescPlaceholder: "اس بینک کے اغراض و مقاصد...",
      modalBankCourseLabel: "متعلقہ کورس",
      modalBankCourseGlobal: "-- عمومی / بغیر کورس (Global) --",
      cancel: "منسوخ کریں",
      create: "تشکیل دیں",
      creating: "تشکیل جاری ہے...",
      confirmDeleteBank: "کیا آپ واقعی اس سوال بینک کو حذف کرنا چاہتے ہیں؟ اس سے منسلک تمام سوالات بھی ضائع ہو جائیں گے۔",
      confirmDeleteQuestion: "کیا آپ واقعی یہ سوال حذف کرنا چاہتے ہیں؟",
      deleteSuccess: "کامیابی سے حذف کر دیا گیا۔",
      deleteError: "حذف کرنے میں ناکامی۔",
      saveSuccess: "کامیابی سے محفوظ ہو گیا۔",
      loading: "سوال بینک لوڈ ہو رہے ہیں...",
      loadingQuestions: "سوالات لوڈ ہو رہے ہیں...",
      loadError: "ڈیٹا حاصل کرنے میں دشواری پیش آئی۔",
      retry: "دوبارہ کوشش کریں",
      explanation: "وضاحت / ماڈل جواب:",
      optionsList: "اختیارات:",
    },
    ar: {
      pageTitle: "بنك الأسئلة (Question Banks)",
      pageSubtitle: "تنظيم وإدارة مخزون الأسئلة للامتحانات والاختبارات الأكاديمية.",
      newBankBtn: "إنشاء بنك أسئلة جديد",
      coursesFilterAll: "جميع المقررات المكلفة",
      bankSelectPrompt: "يرجى تحديد بنك أسئلة لعرض محتوياته.",
      searchQuestionsPlaceholder: "بحث في نص الأسئلة...",
      filterAllTypes: "جميع الأنواع",
      filterAllDifficulties: "جميع المستويات",
      filterEasy: "سهل",
      filterMedium: "متوسط",
      filterHard: "صعب",
      typeSingle: "اختيار أحادي",
      typeMulti: "اختيار متعدد",
      typeTF: "صح أم خطأ",
      typeShort: "إجابة قصيرة",
      typeEssay: "سؤال مقالي",
      marksSuffix: "درجة",
      addQuestionBtn: "إضافة سؤال جديد",
      noBanksFound: "لم يتم العثور على أي بنك أسئلة.",
      noQuestionsInBank: "لا توجد أسئلة مسجلة في هذا البنك حتى الآن.",
      createFirstQuestion: "إضافة أول سؤال",
      modalCreateBankTitle: "إنشاء بنك أسئلة جديد",
      modalBankTitleLabel: "عنوان البنك",
      modalBankTitlePlaceholder: "مثال: فقه المعاملات - أسئلة الفصل الأول",
      modalBankDescLabel: "الوصف (اختياري)",
      modalBankDescPlaceholder: "وصف لأهداف وموضوعات البنك...",
      modalBankCourseLabel: "المقرر المرتبط",
      modalBankCourseGlobal: "-- بنك عام (Global) --",
      cancel: "إلغاء",
      create: "إنشاء",
      creating: "جارٍ الإنشاء...",
      confirmDeleteBank: "هل أنت متأكد من حذف بنك الأسئلة هذا؟ سيتم حذف جميع الأسئلة التابعة له.",
      confirmDeleteQuestion: "هل أنت متأكد من حذف هذا السؤال؟",
      deleteSuccess: "تم الحذف بنجاح.",
      deleteError: "فشل الحذف.",
      saveSuccess: "تم الحفظ بنجاح.",
      loading: "جارٍ تحميل بنوك الأسئلة...",
      loadingQuestions: "جارٍ تحميل الأسئلة...",
      loadError: "حدث خطأ أثناء تحميل البيانات.",
      retry: "إعادة المحاولة",
      explanation: "التوضيح ونموذج الإجابة:",
      optionsList: "خيارات الإجابة:",
    },
    en: {
      pageTitle: "Question Banks",
      pageSubtitle: "Author and organize question repositories for examinations and assessments.",
      newBankBtn: "New Question Bank",
      coursesFilterAll: "All Assigned Courses",
      bankSelectPrompt: "Select a question bank to view and manage questions.",
      searchQuestionsPlaceholder: "Search question prompt...",
      filterAllTypes: "All Types",
      filterAllDifficulties: "All Difficulties",
      filterEasy: "Easy",
      filterMedium: "Medium",
      filterHard: "Hard",
      typeSingle: "Single Choice",
      typeMulti: "Multiple Choice",
      typeTF: "True / False",
      typeShort: "Short Answer",
      typeEssay: "Essay",
      marksSuffix: "marks",
      addQuestionBtn: "Add Question",
      noBanksFound: "No question banks found.",
      noQuestionsInBank: "No questions in this bank yet.",
      createFirstQuestion: "Add First Question",
      modalCreateBankTitle: "Create New Question Bank",
      modalBankTitleLabel: "Bank Title",
      modalBankTitlePlaceholder: "e.g., Fiqh of Worship - Exam Question Pool",
      modalBankDescLabel: "Description (Optional)",
      modalBankDescPlaceholder: "Scope and topics of this bank...",
      modalBankCourseLabel: "Associated Course",
      modalBankCourseGlobal: "-- Global / Unassigned --",
      cancel: "Cancel",
      create: "Create Bank",
      creating: "Creating...",
      confirmDeleteBank: "Are you sure you want to delete this question bank? All attached questions will be removed.",
      confirmDeleteQuestion: "Are you sure you want to delete this question?",
      deleteSuccess: "Deleted successfully.",
      deleteError: "Failed to delete.",
      saveSuccess: "Saved successfully.",
      loading: "Loading question banks...",
      loadingQuestions: "Loading questions...",
      loadError: "Failed to load data.",
      retry: "Retry",
      explanation: "Explanation / Rubric:",
      optionsList: "Options:",
    },
  }[locale];

  // States
  const [banks, setBanks] = useState<QuestionBankItem[]>([]);
  const [courses, setCourses] = useState<AssignedCourseOption[]>([]);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>("ALL");
  const [selectedBank, setSelectedBank] = useState<QuestionBankItem | null>(null);
  const [questions, setQuestions] = useState<QuestionData[]>([]);

  const [isLoadingBanks, setIsLoadingBanks] = useState(true);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filters for questions
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");

  // Modals
  const [isCreateBankOpen, setIsCreateBankOpen] = useState(false);
  const [newBankTitle, setNewBankTitle] = useState("");
  const [newBankDesc, setNewBankDesc] = useState("");
  const [newBankCourseId, setNewBankCourseId] = useState("");
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  const [isQuestionEditorOpen, setIsQuestionEditorOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionData | null>(null);

  // Delete modal state
  const [itemToDelete, setItemToDelete] = useState<{ type: "bank" | "question"; id: string } | null>(null);

  // 1. Load Assigned Courses & Question Banks
  const loadInitialData = useCallback(async () => {
    setIsLoadingBanks(true);
    setActionError(null);
    try {
      const [coursesData, banksData] = await Promise.all([
        apiFetch<AssignedCourseOption[]>("/api/v1/lms/admin/assigned-courses").catch(() => []),
        apiFetch<QuestionBankItem[]>("/api/v1/lms/admin/question-banks").catch(() => []),
      ]);
      setCourses(coursesData);
      setBanks(banksData);
      if (banksData.length > 0 && !selectedBank) {
        setSelectedBank(banksData[0]);
      }
    } catch (err: any) {
      setActionError(err?.message || t.loadError);
    } finally {
      setIsLoadingBanks(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // 2. Load Questions when Selected Bank Changes
  const loadQuestions = useCallback(async (bankId: string) => {
    setIsLoadingQuestions(true);
    try {
      const data = await apiFetch<QuestionData[]>(
        `/api/v1/lms/admin/question-banks/${bankId}/questions`
      );
      setQuestions(data);
    } catch (err: any) {
      setActionError(err?.message || t.loadError);
    } finally {
      setIsLoadingQuestions(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    if (selectedBank?.id) {
      loadQuestions(selectedBank.id);
    } else {
      setQuestions([]);
    }
  }, [selectedBank, loadQuestions]);

  // Create Question Bank handler
  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankTitle.trim()) return;

    setIsSubmittingBank(true);
    setActionError(null);
    try {
      const created = await apiFetch<QuestionBankItem>("/api/v1/lms/admin/question-banks", {
        method: "POST",
        body: JSON.stringify({
          title: newBankTitle.trim(),
          description: newBankDesc.trim() || null,
          course_id: newBankCourseId || null,
        }),
      });
      setBanks((prev) => [created, ...prev]);
      setSelectedBank(created);
      setIsCreateBankOpen(false);
      setNewBankTitle("");
      setNewBankDesc("");
      setNewBankCourseId("");
    } catch (err: any) {
      setActionError(err?.message || "Failed to create question bank.");
    } finally {
      setIsSubmittingBank(false);
    }
  };

  // Delete Action Confirm
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setActionError(null);
    try {
      if (itemToDelete.type === "bank") {
        await apiFetch(`/api/v1/lms/admin/question-banks/${itemToDelete.id}`, {
          method: "DELETE",
        });
        setBanks((prev) => prev.filter((b) => b.id !== itemToDelete.id));
        if (selectedBank?.id === itemToDelete.id) {
          const remaining = banks.filter((b) => b.id !== itemToDelete.id);
          setSelectedBank(remaining.length > 0 ? remaining[0] : null);
        }
      } else if (itemToDelete.type === "question") {
        await apiFetch(`/api/v1/lms/admin/questions/${itemToDelete.id}`, {
          method: "DELETE",
        });
        setQuestions((prev) => prev.filter((q) => q.id !== itemToDelete.id));
        if (selectedBank) {
          setBanks((prev) =>
            prev.map((b) =>
              b.id === selectedBank.id
                ? { ...b, questions_count: Math.max(0, b.questions_count - 1) }
                : b
            )
          );
        }
      }
      setItemToDelete(null);
    } catch (err: any) {
      setActionError(err?.message || t.deleteError);
    }
  };

  // Save / Update Question handler
  const handleSaveQuestion = async (qData: QuestionData) => {
    if (!selectedBank) return;

    if (qData.id) {
      // Update
      const updated = await apiFetch<QuestionData>(`/api/v1/lms/admin/questions/${qData.id}`, {
        method: "PUT",
        body: JSON.stringify({
          question_text: qData.question_text,
          question_type: qData.question_type,
          difficulty: qData.difficulty,
          explanation: qData.explanation,
          default_marks: qData.default_marks,
          options: qData.options,
        }),
      });
      setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    } else {
      // Create
      const created = await apiFetch<QuestionData>(
        `/api/v1/lms/admin/question-banks/${selectedBank.id}/questions`,
        {
          method: "POST",
          body: JSON.stringify({
            question_text: qData.question_text,
            question_type: qData.question_type,
            difficulty: qData.difficulty,
            explanation: qData.explanation,
            default_marks: qData.default_marks,
            options: qData.options || [],
          }),
        }
      );
      setQuestions((prev) => [...prev, created]);
      setBanks((prev) =>
        prev.map((b) =>
          b.id === selectedBank.id ? { ...b, questions_count: b.questions_count + 1 } : b
        )
      );
    }
  };

  // Filtered Banks
  const filteredBanks = banks.filter((b) => {
    if (selectedCourseFilter === "ALL") return true;
    return b.course_id === selectedCourseFilter;
  });

  // Filtered Questions
  const filteredQuestions = questions.filter((q) => {
    if (searchQuery.trim() && !q.question_text.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (typeFilter !== "ALL" && q.question_type !== typeFilter) {
      return false;
    }
    if (difficultyFilter !== "ALL" && q.difficulty !== difficultyFilter) {
      return false;
    }
    return true;
  });

  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case "EASY":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            {t.filterEasy}
          </span>
        );
      case "HARD":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
            {t.filterHard}
          </span>
        );
      case "MEDIUM":
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
            {t.filterMedium}
          </span>
        );
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "SINGLE_CHOICE":
        return t.typeSingle;
      case "MULTIPLE_CHOICE":
        return t.typeMulti;
      case "TRUE_FALSE":
        return t.typeTF;
      case "SHORT_ANSWER":
        return t.typeShort;
      case "ESSAY":
        return t.typeEssay;
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#074631] to-[#0A5F42] text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs">
            <FileQuestion className="w-3.5 h-3.5 text-yellow-300" />
            <span>{t.pageTitle}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl">
            {t.pageSubtitle}
          </p>
        </div>
        <button
          onClick={() => setIsCreateBankOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0A5F42] hover:bg-[#F6F9F5] text-xs sm:text-sm font-bold shadow-xs transition-colors shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          <span>{t.newBankBtn}</span>
        </button>
      </div>

      {actionError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{actionError}</span>
          </div>
          <button
            onClick={() => setActionError(null)}
            className="p-1 rounded-md text-red-700 hover:bg-red-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Grid: Banks List Sidebar + Questions Main Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Question Banks Listing */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1C2921] flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#0A5F42]" />
                <span>{t.pageTitle}</span>
              </h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#EAF2E7] text-[#0A5F42]">
                {filteredBanks.length}
              </span>
            </div>

            {/* Course Filter */}
            {courses.length > 0 && (
              <div>
                <select
                  value={selectedCourseFilter}
                  onChange={(e) => setSelectedCourseFilter(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                >
                  <option value="ALL">{t.coursesFilterAll}</option>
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
            )}
          </div>

          {/* Banks list */}
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
            {isLoadingBanks ? (
              <div className="p-8 rounded-2xl bg-white border border-[#DCE6D8] text-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#0A5F42] animate-spin mx-auto" />
                <p className="text-xs text-[#4A5E52]">{t.loading}</p>
              </div>
            ) : filteredBanks.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-[#DCE6D8] text-center space-y-2">
                <p className="text-xs text-[#4A5E52]">{t.noBanksFound}</p>
              </div>
            ) : (
              filteredBanks.map((bank) => {
                const isSelected = selectedBank?.id === bank.id;
                return (
                  <div
                    key={bank.id}
                    onClick={() => setSelectedBank(bank)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-[#0A5F42] bg-[#EAF2E7]/60 shadow-xs"
                        : "border-[#DCE6D8] bg-white hover:border-[#0A5F42]/40 hover:bg-[#F6F9F5]"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-[#1C2921] truncate">
                          {bank.title}
                        </h3>
                      </div>
                      {bank.description && (
                        <p className="text-[11px] text-[#4A5E52] line-clamp-1">
                          {bank.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1 text-[10px] text-[#718779]">
                        <span className="font-semibold px-2 py-0.5 rounded bg-white border border-[#DCE6D8]">
                          {bank.questions_count} {t.pageTitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setItemToDelete({ type: "bank", id: bank.id });
                        }}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title={t.confirmDeleteBank}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Question List for Selected Bank */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedBank ? (
            <div className="p-12 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
              <FileQuestion className="w-10 h-10 text-stone-400 mx-auto" />
              <h3 className="text-sm font-bold text-[#1C2921]">{t.bankSelectPrompt}</h3>
            </div>
          ) : (
            <>
              {/* Selected Bank Header & Controls */}
              <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0A5F42]">
                      {selectedBank.title}
                    </h2>
                    {selectedBank.description && (
                      <p className="text-xs text-[#4A5E52] mt-0.5">{selectedBank.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setEditingQuestion(null);
                      setIsQuestionEditorOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.addQuestionBtn}</span>
                  </button>
                </div>

                {/* Filter and Search Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#DCE6D8]">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute top-2.5 start-3" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchQuestionsPlaceholder}
                      className="w-full ps-9 pe-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                    />
                  </div>

                  <div>
                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                    >
                      <option value="ALL">{t.filterAllTypes}</option>
                      <option value="SINGLE_CHOICE">{t.typeSingle}</option>
                      <option value="MULTIPLE_CHOICE">{t.typeMulti}</option>
                      <option value="TRUE_FALSE">{t.typeTF}</option>
                      <option value="SHORT_ANSWER">{t.typeShort}</option>
                      <option value="ESSAY">{t.typeEssay}</option>
                    </select>
                  </div>

                  <div>
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                    >
                      <option value="ALL">{t.filterAllDifficulties}</option>
                      <option value="EASY">{t.filterEasy}</option>
                      <option value="MEDIUM">{t.filterMedium}</option>
                      <option value="HARD">{t.filterHard}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Questions List */}
              {isLoadingQuestions ? (
                <div className="p-12 rounded-2xl bg-white border border-[#DCE6D8] text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#0A5F42] animate-spin mx-auto" />
                  <p className="text-xs text-[#4A5E52]">{t.loadingQuestions}</p>
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="p-8 sm:p-12 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-3">
                  <FileQuestion className="w-10 h-10 text-stone-300 mx-auto" />
                  <h3 className="text-sm font-bold text-[#1C2921]">{t.noQuestionsInBank}</h3>
                  <button
                    onClick={() => {
                      setEditingQuestion(null);
                      setIsQuestionEditorOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#074631] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.createFirstQuestion}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredQuestions.map((q, idx) => (
                    <div
                      key={q.id || idx}
                      className="p-5 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-3.5 hover:border-[#0A5F42]/30 transition-colors"
                    >
                      {/* Question Top Row: Type, Difficulty, Marks, Actions */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8]">
                            {getTypeLabel(q.question_type)}
                          </span>
                          {getDifficultyBadge(q.difficulty)}
                          <span className="text-[11px] font-semibold text-[#4A5E52]">
                            {q.default_marks} {t.marksSuffix}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingQuestion(q);
                              setIsQuestionEditorOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {q.id && (
                            <button
                              onClick={() => setItemToDelete({ type: "question", id: q.id! })}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Prompt Text */}
                      <div className="text-sm font-bold text-[#1C2921] leading-relaxed">
                        {q.question_text}
                      </div>

                      {/* Options Preview for MCQ / TF */}
                      {q.options && q.options.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] font-bold text-[#718779]">
                            {t.optionsList}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, oIdx) => (
                              <div
                                key={opt.id || oIdx}
                                className={`px-3 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                  opt.is_correct
                                    ? "border-emerald-400 bg-emerald-50 text-emerald-900 font-bold"
                                    : "border-[#DCE6D8] bg-[#F6F9F5] text-[#1C2921]"
                                }`}
                              >
                                <span>{opt.option_text}</span>
                                {opt.is_correct && (
                                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[3]" />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Explanation */}
                      {q.explanation && (
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs space-y-0.5">
                          <div className="font-bold flex items-center gap-1 text-[11px]">
                            <HelpCircle className="w-3 h-3 text-amber-700" />
                            <span>{t.explanation}</span>
                          </div>
                          <p className="leading-relaxed">{q.explanation}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal: Create Question Bank */}
      {isCreateBankOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#DCE6D8] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE6D8]">
              <h2 className="text-base font-extrabold text-[#0A5F42]">
                {t.modalCreateBankTitle}
              </h2>
              <button
                onClick={() => setIsCreateBankOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-[#F6F9F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBank} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1">
                  {t.modalBankTitleLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newBankTitle}
                  onChange={(e) => setNewBankTitle(e.target.value)}
                  placeholder={t.modalBankTitlePlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1">
                  {t.modalBankDescLabel}
                </label>
                <textarea
                  rows={2}
                  value={newBankDesc}
                  onChange={(e) => setNewBankDesc(e.target.value)}
                  placeholder={t.modalBankDescPlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42] outline-hidden resize-y font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1">
                  {t.modalBankCourseLabel}
                </label>
                <select
                  value={newBankCourseId}
                  onChange={(e) => setNewBankCourseId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-xs text-[#1C2921] bg-[#F6F9F5] focus:ring-2 focus:ring-[#0A5F42] outline-hidden font-medium"
                >
                  <option value="">{t.modalBankCourseGlobal}</option>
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

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateBankOpen(false)}
                  disabled={isSubmittingBank}
                  className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBank}
                  className="px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
                >
                  {isSubmittingBank ? t.creating : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {itemToDelete && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          dir={isRtl ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DCE6D8] space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-[#1C2921]">
              {itemToDelete.type === "bank" ? t.confirmDeleteBank : t.confirmDeleteQuestion}
            </h3>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                {t.cancel === "Cancel" ? "Delete" : "حذف کریں"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Question Editor Modal */}
      {selectedBank && (
        <QuestionEditorModal
          locale={locale}
          isOpen={isQuestionEditorOpen}
          onClose={() => {
            setIsQuestionEditorOpen(false);
            setEditingQuestion(null);
          }}
          onSave={handleSaveQuestion}
          initialData={editingQuestion}
          bankId={selectedBank.id}
        />
      )}
    </div>
  );
}
