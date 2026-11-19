"use client";

import React, { useState, useEffect } from "react";
import { apiFetch, ApiError } from "../../lib/api-client";
import { Locale } from "../../lib/types";
import {
  Layers,
  Plus,
  Trash2,
  Edit3,
  ChevronUp,
  ChevronDown,
  GripVertical,
  Video,
  FileText,
  Download,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Clock,
  Sparkles,
  HelpCircle,
  X,
} from "lucide-react";
import LessonEditorModal from "./LessonEditorModal";

export interface LessonSummary {
  id: string;
  order_index: number;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY" | string;
  is_published: boolean;
  is_free_preview: boolean;
  duration_seconds: number;
}

export interface ModuleSummary {
  id: string;
  order_index: number;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lesson_count: number;
  lessons?: LessonSummary[];
}

export interface CurriculumBuilderProps {
  courseId: string;
  modules: ModuleSummary[];
  isEditable: boolean;
  locale: Locale;
  onRefresh: () => Promise<void>;
  courseStatus: string;
  courseReviewStatus: string;
}

export default function CurriculumBuilder({
  courseId,
  modules,
  isEditable,
  locale,
  onRefresh,
  courseStatus,
  courseReviewStatus,
}: CurriculumBuilderProps) {
  const isRtl = locale === "ur" || locale === "ar";

  // Local state for optimistic updates
  const [localModules, setLocalModules] = useState<ModuleSummary[]>(modules);
  const [isReordering, setIsReordering] = useState<boolean>(false);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Drag and Drop state
  const [draggedModuleIndex, setDraggedModuleIndex] = useState<number | null>(null);
  const [dragOverModuleIndex, setDragOverModuleIndex] = useState<number | null>(null);
  const [draggedLesson, setDraggedLesson] = useState<{ moduleId: string; index: number } | null>(null);
  const [dragOverLesson, setDragOverLesson] = useState<{ moduleId: string; index: number } | null>(null);

  // Modals state
  const [isModuleModalOpen, setIsModuleModalOpen] = useState<boolean>(false);
  const [editingModule, setEditingModule] = useState<ModuleSummary | null>(null);
  const [moduleFormUr, setModuleFormUr] = useState<string>("");
  const [moduleFormAr, setModuleFormAr] = useState<string>("");
  const [moduleFormEn, setModuleFormEn] = useState<string>("");

  // Delete Confirmation state
  const [deletingTarget, setDeletingTarget] = useState<{
    type: "module" | "lesson";
    id: string;
    title: string;
    childCount?: number;
  } | null>(null);

  // Lesson Editor state
  const [lessonEditorState, setLessonEditorState] = useState<{
    isOpen: boolean;
    mode: "create" | "edit";
    moduleId: string;
    lessonId?: string | null;
  }>({
    isOpen: false,
    mode: "create",
    moduleId: "",
    lessonId: null,
  });

  // Sync with prop changes when not in the middle of reordering
  useEffect(() => {
    if (!isReordering) {
      setLocalModules(modules);
    }
  }, [modules, isReordering]);

  // Dismiss notification timer
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const t = {
    ur: {
      sectionTitle: "کورس کا نصاب اور اسباق کی ترتیب",
      sectionSubtitle: "ماڈیولز اور اسباق کو مرتب کریں، نئی ترتیبات محفوظ کریں، اور نصابی تسلسل سنواریں۔",
      readOnlyAlert: "یہ کورس مقفل حالت میں ہے۔ جائزے یا اشاعت کے دوران ماڈیولز اور اسباق میں تدوین مقفل رہے گی۔",
      addModuleBtn: "نیا ماڈیول شامل کریں",
      editModuleBtn: "ترمیم",
      deleteModuleBtn: "حذف کریں",
      deleteLessonBtn: "سبق حذف کریں",
      moveUp: "اوپر منتقل کریں",
      moveDown: "نیچے منتقل کریں",
      dragHandleTooltip: "ترتیب بدلنے کے لیے پکڑ کر کھینچیں",
      moduleNumberPrefix: "ماڈیول",
      lessonNumberPrefix: "سبق",
      emptyCurriculumTitle: "اس کورس میں ابھی کوئی ماڈیول موجود نہیں ہے۔",
      emptyCurriculumDesc: "طلبہ کو منظم نصاب فراہم کرنے کے لیے 'نیا ماڈیول شامل کریں' کے بٹن پر کلک کریں۔",
      emptyLessonsTitle: "اس ماڈیول میں فی الوقت کوئی سبق شامل نہیں ہے۔",
      emptyLessonsDesc: "'نیا سبق شامل کریں' کا بٹن دبا کر اس ماڈیول میں پہلا سبق شامل کریں۔",
      lessonTypeVideo: "ویڈیو لیکچر",
      lessonTypeText: "مطالعہ و متن",
      lessonTypeHybrid: "مشترکہ (ویڈیو + متن)",
      lessonTypeResource: "وسائل و فائلز",
      badgeFreePreview: "مفت پیش نظارہ",
      badgePublished: "شائع شدہ",
      badgeDraft: "مسودہ",
      deleteModuleConfirmTitle: "ماڈیول حذف کرنے کی تصدیق",
      deleteModuleConfirmBody: (count: number) =>
        `کیا آپ واقعی اس ماڈیول کو حذف کرنا چاہتے ہیں؟ اس ماڈیول میں شامل تمام (${count}) اسباق بھی مستقل طور پر حذف ہو جائیں گے۔`,
      deleteLessonConfirmTitle: "سبق حذف کرنے کی تصدیق",
      deleteLessonConfirmBody: "کیا آپ واقعی اس سبق کو مستقل طور پر حذف کرنا چاہتے ہیں؟",
      confirmDeleteBtn: "ہاں، حذف کریں",
      cancelBtn: "منسوخ کریں",
      moduleModalCreateTitle: "نیا ماڈیول تخلیق کریں",
      moduleModalEditTitle: "ماڈیول کی عنوانات میں ترمیم",
      titleUrLabel: "اردو عنوان",
      titleArLabel: "عربی عنوان",
      titleEnLabel: "انگریزی عنوان",
      saveModuleBtn: "ماڈیول محفوظ کریں",
      savingBtn: "محفوظ کیا جا رہا ہے...",
      deletingBtn: "حذف کیا جا رہا ہے...",
      orderSuccess: "نصاب کی ترتیب کامیابی سے اپ ڈیٹ ہو گئی۔",
      orderError: "ترتیب محفوظ کرنے میں خرابی پیش آئی، پرانی حالت بحال کر دی گئی۔",
      moduleCreateSuccess: "نیا ماڈیول کامیابی سے شامل ہو گیا۔",
      moduleUpdateSuccess: "ماڈیول کے عنوانات کامیابی سے تبدیل ہو گئے۔",
      moduleDeleteSuccess: "ماڈیول کامیابی سے حذف کر دیا گیا۔",
      lessonDeleteSuccess: "سبق کامیابی سے حذف کر دیا گیا۔",
      addLessonBtn: "نیا سبق شامل کریں",
      editLessonBtn: "سبق میں ترمیم",
      lessonCreatedSuccess: "نیا سبق کامیابی سے شامل ہو گیا۔",
      lessonUpdatedSuccess: "سبق کی ترتیبات کامیابی سے محفوظ ہو گئیں۔",
      validationTitleRequired: "کم از کم ایک زبان میں ماڈیول کا عنوان درج کرنا لازمی ہے۔",
    },
    ar: {
      sectionTitle: "المنهج الدراسي والوحدات التعليمية",
      sectionSubtitle: "إدارة الوحدات الدراسية وترتيب الدروس وبناء هيكلية الدورة التعليمية.",
      readOnlyAlert: "هذه الدورة في وضع القراءة فقط. التعديل مقفل أثناء مرحلة المراجعة أو النشر.",
      addModuleBtn: "إضافة وحدة جديدة",
      editModuleBtn: "تعديل",
      deleteModuleBtn: "حذف",
      deleteLessonBtn: "حذف الدرس",
      addLessonBtn: "إضافة درس",
      editLessonBtn: "تعديل الدرس",
      moveUp: "تحريك للأعلى",
      moveDown: "تحريك للأسفل",
      dragHandleTooltip: "اسحب لإعادة الترتيب",
      moduleNumberPrefix: "الوحدة",
      lessonNumberPrefix: "الدرس",
      emptyCurriculumTitle: "لا توجد وحدات دراسية في هذه الدورة بعد.",
      emptyCurriculumDesc: "انقر على زر 'إضافة وحدة جديدة' للبدء في بناء المنهج الدراسي.",
      emptyLessonsTitle: "لا توجد دروس في هذه الوحدة حالياً.",
      emptyLessonsDesc: "انقر على زر 'إضافة درس' لإضافة أول درس في هذه الوحدة.",
      lessonTypeVideo: "درس مرئي",
      lessonTypeText: "قراءة ومطالعة",
      lessonTypeHybrid: "مدمج (فيديو + قراءة)",
      lessonTypeResource: "ملحقات وملفات",
      badgeFreePreview: "معاينة مجانية",
      badgePublished: "منشور",
      badgeDraft: "مسودة",
      deleteModuleConfirmTitle: "تأكيد حذف الوحدة",
      deleteModuleConfirmBody: (count: number) =>
        `هل أنت متأكد من حذف هذه الوحدة الدراسية؟ سيتم حذف جميع الدروس المرتبطة بها (${count}) نهائياً.`,
      deleteLessonConfirmTitle: "تأكيد حذف الدرس",
      deleteLessonConfirmBody: "هل أنت متأكد من رغبتك في حذف هذا الدرس نهائياً؟",
      confirmDeleteBtn: "نعم، حذف",
      cancelBtn: "إلغاء",
      moduleModalCreateTitle: "إضافة وحدة دراسية جديدة",
      moduleModalEditTitle: "تعديل عنوان الوحدة الدراسية",
      titleUrLabel: "العنوان بالأردية",
      titleArLabel: "العنوان بالعربية",
      titleEnLabel: "العنوان بالإنجليزية",
      saveModuleBtn: "حفظ الوحدة",
      savingBtn: "جاري الحفظ...",
      deletingBtn: "جاري الحذف...",
      orderSuccess: "تم تحديث ترتيب المنهج بنجاح.",
      orderError: "فشل حفظ الترتيب الجديد، تمت استعادة الترتيب السابق.",
      moduleCreateSuccess: "تمت إضافة الوحدة الجديدة بنجاح.",
      moduleUpdateSuccess: "تم تحديث الوحدة بنجاح.",
      moduleDeleteSuccess: "تم حذف الوحدة بنجاح.",
      lessonDeleteSuccess: "تم حذف الدرس بنجاح.",
      lessonCreatedSuccess: "تمت إضافة الدرس الجديد بنجاح.",
      lessonUpdatedSuccess: "تم حفظ تعديلات الدرس بنجاح.",
      validationTitleRequired: "يجب إدخال عنوان الوحدة بلغة واحدة على الأقل.",
    },
    en: {
      sectionTitle: "Curriculum & Lesson Builder",
      sectionSubtitle: "Organize modules, arrange lessons, and manage the course learning path.",
      readOnlyAlert: "This course is currently locked. Curriculum modifications are disabled during review and publication states.",
      addModuleBtn: "Add Module",
      editModuleBtn: "Edit",
      deleteModuleBtn: "Delete",
      deleteLessonBtn: "Delete Lesson",
      addLessonBtn: "Add Lesson",
      editLessonBtn: "Edit Lesson",
      moveUp: "Move Up",
      moveDown: "Move Down",
      dragHandleTooltip: "Drag to reorder",
      moduleNumberPrefix: "Module",
      lessonNumberPrefix: "Lesson",
      emptyCurriculumTitle: "No modules in this course yet.",
      emptyCurriculumDesc: "Click 'Add Module' to begin structuring your curriculum.",
      emptyLessonsTitle: "No lessons in this module yet.",
      emptyLessonsDesc: "Click 'Add Lesson' to create your first lesson in this module.",
      lessonTypeVideo: "Video",
      lessonTypeText: "Reading",
      lessonTypeHybrid: "Hybrid",
      lessonTypeResource: "Resources",
      badgeFreePreview: "Free Preview",
      badgePublished: "Published",
      badgeDraft: "Draft",
      deleteModuleConfirmTitle: "Confirm Module Deletion",
      deleteModuleConfirmBody: (count: number) =>
        `Are you sure you want to delete this module? All ${count} lessons inside will be permanently deleted.`,
      deleteLessonConfirmTitle: "Confirm Lesson Deletion",
      deleteLessonConfirmBody: "Are you sure you want to permanently delete this lesson?",
      confirmDeleteBtn: "Yes, Delete",
      cancelBtn: "Cancel",
      moduleModalCreateTitle: "Create New Module",
      moduleModalEditTitle: "Edit Module Titles",
      titleUrLabel: "Urdu Title",
      titleArLabel: "Arabic Title",
      titleEnLabel: "English Title",
      saveModuleBtn: "Save Module",
      savingBtn: "Saving...",
      deletingBtn: "Deleting...",
      orderSuccess: "Curriculum order updated successfully.",
      orderError: "Failed to update order. Previous ordering restored.",
      moduleCreateSuccess: "Module created successfully.",
      moduleUpdateSuccess: "Module updated successfully.",
      moduleDeleteSuccess: "Module deleted successfully.",
      lessonDeleteSuccess: "Lesson deleted successfully.",
      lessonCreatedSuccess: "New lesson successfully created.",
      lessonUpdatedSuccess: "Lesson updated successfully.",
      validationTitleRequired: "Please provide a module title in at least one language.",
    },
  }[locale];

  // Helper to get localized title with fallbacks
  const getLocalizedTitle = (item: {
    title_ur?: string;
    title_ar?: string;
    title_en?: string;
  }) => {
    if (locale === "ur" && item.title_ur) return item.title_ur;
    if (locale === "ar" && item.title_ar) return item.title_ar;
    if (locale === "en" && item.title_en) return item.title_en;
    return item.title_en || item.title_ur || item.title_ar || "Untitled";
  };

  // Helper to format duration
  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return null;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `${hrs}h ${remMins}m`;
    }
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Optimistic Module Reordering
  // ──────────────────────────────────────────────────────────────────────────
  const reorderModulesOptimistic = async (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || !isEditable || isReordering) return;

    const previousModules = [...localModules];
    const newModules = [...localModules];
    const [moved] = newModules.splice(fromIndex, 1);
    newModules.splice(toIndex, 0, moved);

    // Optimistic update
    setLocalModules(newModules);
    setIsReordering(true);
    setErrorMessage(null);

    try {
      const orderedIds = newModules.map((m) => m.id);
      await apiFetch(`/api/v1/lms/admin/courses/${courseId}/modules/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ ordered_ids: orderedIds }),
      });
      setNotification(t.orderSuccess);
      await onRefresh();
    } catch (err: any) {
      // Rollback on failure!
      setLocalModules(previousModules);
      setErrorMessage(err?.message || t.orderError);
    } finally {
      setIsReordering(false);
    }
  };

  const handleModuleMoveUp = (index: number) => {
    if (index > 0) {
      reorderModulesOptimistic(index, index - 1);
    }
  };

  const handleModuleMoveDown = (index: number) => {
    if (index < localModules.length - 1) {
      reorderModulesOptimistic(index, index + 1);
    }
  };

  // HTML5 Drag-and-Drop handlers for Modules
  const handleModuleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.setData("text/plain", `module:${index}`);
    e.dataTransfer.effectAllowed = "move";
    setDraggedModuleIndex(index);
  };

  const handleModuleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverModuleIndex !== index) {
      setDragOverModuleIndex(index);
    }
  };

  const handleModuleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedModuleIndex !== null && draggedModuleIndex !== targetIndex) {
      reorderModulesOptimistic(draggedModuleIndex, targetIndex);
    }
    setDraggedModuleIndex(null);
    setDragOverModuleIndex(null);
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Optimistic Lesson Reordering (within same module)
  // ──────────────────────────────────────────────────────────────────────────
  const reorderLessonsOptimistic = async (
    moduleId: string,
    fromIndex: number,
    toIndex: number
  ) => {
    if (fromIndex === toIndex || !isEditable || isReordering) return;

    const targetMod = localModules.find((m) => m.id === moduleId);
    if (!targetMod || !targetMod.lessons) return;

    const previousModules = JSON.parse(JSON.stringify(localModules));
    const newLessons = [...targetMod.lessons];
    const [moved] = newLessons.splice(fromIndex, 1);
    newLessons.splice(toIndex, 0, moved);

    const newModules = localModules.map((m) =>
      m.id === moduleId ? { ...m, lessons: newLessons } : m
    );

    // Optimistic update
    setLocalModules(newModules);
    setIsReordering(true);
    setErrorMessage(null);

    try {
      const orderedIds = newLessons.map((l) => l.id);
      await apiFetch(`/api/v1/lms/admin/modules/${moduleId}/lessons/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ ordered_ids: orderedIds }),
      });
      setNotification(t.orderSuccess);
      await onRefresh();
    } catch (err: any) {
      // Rollback on failure!
      setLocalModules(previousModules);
      setErrorMessage(err?.message || t.orderError);
    } finally {
      setIsReordering(false);
    }
  };

  const handleLessonMoveUp = (moduleId: string, index: number) => {
    if (index > 0) {
      reorderLessonsOptimistic(moduleId, index, index - 1);
    }
  };

  const handleLessonMoveDown = (moduleId: string, index: number, total: number) => {
    if (index < total - 1) {
      reorderLessonsOptimistic(moduleId, index, index + 1);
    }
  };

  // HTML5 Drag-and-Drop handlers for Lessons (strictly scoped to same module)
  const handleLessonDragStart = (
    e: React.DragEvent,
    moduleId: string,
    index: number
  ) => {
    e.stopPropagation();
    e.dataTransfer.setData("text/plain", `lesson:${moduleId}:${index}`);
    e.dataTransfer.effectAllowed = "move";
    setDraggedLesson({ moduleId, index });
  };

  const handleLessonDragOver = (
    e: React.DragEvent,
    moduleId: string,
    index: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    // Strictly forbid cross-module dropping
    if (!draggedLesson || draggedLesson.moduleId !== moduleId) {
      e.dataTransfer.dropEffect = "none";
      return;
    }
    e.dataTransfer.dropEffect = "move";
    if (
      !dragOverLesson ||
      dragOverLesson.moduleId !== moduleId ||
      dragOverLesson.index !== index
    ) {
      setDragOverLesson({ moduleId, index });
    }
  };

  const handleLessonDrop = (
    e: React.DragEvent,
    moduleId: string,
    targetIndex: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    // Strictly forbid cross-module dropping
    if (
      draggedLesson &&
      draggedLesson.moduleId === moduleId &&
      draggedLesson.index !== targetIndex
    ) {
      reorderLessonsOptimistic(moduleId, draggedLesson.index, targetIndex);
    }
    setDraggedLesson(null);
    setDragOverLesson(null);
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Module Create / Edit Handler
  // ──────────────────────────────────────────────────────────────────────────
  const openCreateModuleModal = () => {
    setEditingModule(null);
    setModuleFormUr("");
    setModuleFormAr("");
    setModuleFormEn("");
    setErrorMessage(null);
    setIsModuleModalOpen(true);
  };

  const openEditModuleModal = (m: ModuleSummary) => {
    setEditingModule(m);
    setModuleFormUr(m.title_ur || "");
    setModuleFormAr(m.title_ar || "");
    setModuleFormEn(m.title_en || "");
    setErrorMessage(null);
    setIsModuleModalOpen(true);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const ur = moduleFormUr.trim();
    const ar = moduleFormAr.trim();
    const en = moduleFormEn.trim();

    if (!ur && !ar && !en) {
      setErrorMessage(t.validationTitleRequired);
      return;
    }

    // Auto-fallback: backend requires all 3 language titles to be non-empty strings
    const finalUr = ur || en || ar;
    const finalAr = ar || en || ur;
    const finalEn = en || ur || ar;

    setActionLoading(true);
    try {
      if (editingModule) {
        // Update Module via PUT /api/v1/lms/admin/modules/{id}
        await apiFetch(`/api/v1/lms/admin/modules/${editingModule.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title_ur: finalUr,
            title_ar: finalAr,
            title_en: finalEn,
          }),
        });
        setNotification(t.moduleUpdateSuccess);
      } else {
        // Create Module via POST /api/v1/lms/admin/courses/{id}/modules
        await apiFetch(`/api/v1/lms/admin/courses/${courseId}/modules`, {
          method: "POST",
          body: JSON.stringify({
            title_ur: finalUr,
            title_ar: finalAr,
            title_en: finalEn,
            order_index: localModules.length,
          }),
        });
        setNotification(t.moduleCreateSuccess);
      }
      setIsModuleModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      setErrorMessage(err?.message || "Operation failed");
    } finally {
      setActionLoading(false);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Delete Module & Lesson Handlers
  // ──────────────────────────────────────────────────────────────────────────
  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;

    setActionLoading(true);
    setErrorMessage(null);
    try {
      if (deletingTarget.type === "module") {
        await apiFetch(`/api/v1/lms/admin/modules/${deletingTarget.id}`, {
          method: "DELETE",
        });
        setNotification(t.moduleDeleteSuccess);
      } else {
        await apiFetch(`/api/v1/lms/admin/lessons/${deletingTarget.id}`, {
          method: "DELETE",
        });
        setNotification(t.lessonDeleteSuccess);
      }
      setDeletingTarget(null);
      await onRefresh();
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to delete item");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header & Controls Bar */}
      <div className="p-6 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#0A5F42]" />
            <h2 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.sectionTitle}
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#EAF2E7] text-[#0A5F42]">
              {localModules.length} {t.moduleNumberPrefix}
            </span>
          </div>
          <p className="text-xs text-[#718779] max-w-xl">
            {t.sectionSubtitle}
          </p>
        </div>

        {/* Add Module Action Button */}
        {isEditable && (
          <button
            type="button"
            onClick={openCreateModuleModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addModuleBtn}</span>
          </button>
        )}
      </div>

      {/* Read-only Alert when course locked */}
      {!isEditable && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3 shadow-xs">
          <Lock className="w-4 h-4 shrink-0 text-amber-700" />
          <span>{t.readOnlyAlert}</span>
        </div>
      )}

      {/* Feedback Notifications */}
      {notification && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 animate-fade-in shadow-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notification}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-3 animate-fade-in shadow-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Empty Curriculum State */}
      {localModules.length === 0 ? (
        <div className="p-12 sm:p-16 rounded-3xl bg-white border border-[#DCE6D8] text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto shadow-xs">
            <Layers className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-[#1C2921]">
              {t.emptyCurriculumTitle}
            </h3>
            <p className="text-xs text-[#718779] max-w-md mx-auto">
              {t.emptyCurriculumDesc}
            </p>
          </div>
          {isEditable && (
            <button
              type="button"
              onClick={openCreateModuleModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addModuleBtn}</span>
            </button>
          )}
        </div>
      ) : (
        /* Modules List */
        <div className="space-y-5">
          {localModules.map((module, modIdx) => {
            const lessons = module.lessons || [];
            const isDraggingThisModule = draggedModuleIndex === modIdx;
            const isDragOverThisModule = dragOverModuleIndex === modIdx;

            return (
              <div
                key={module.id}
                draggable={isEditable && !isReordering}
                onDragStart={(e) => handleModuleDragStart(e, modIdx)}
                onDragOver={(e) => handleModuleDragOver(e, modIdx)}
                onDrop={(e) => handleModuleDrop(e, modIdx)}
                onDragEnd={() => {
                  setDraggedModuleIndex(null);
                  setDragOverModuleIndex(null);
                }}
                className={`rounded-3xl bg-white border transition-all duration-200 overflow-hidden shadow-xs ${
                  isDraggingThisModule
                    ? "opacity-40 border-dashed border-[#0A5F42]"
                    : isDragOverThisModule
                    ? "border-[#0A5F42] ring-2 ring-[#0A5F42]/20"
                    : "border-[#DCE6D8] hover:border-[#BFD1BA]"
                }`}
              >
                {/* Module Header Bar */}
                <div className="p-4 sm:p-5 bg-[#F6F9F5] border-b border-[#DCE6D8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Drag Handle & Move Controls */}
                    {isEditable && (
                      <div className="flex items-center gap-1 shrink-0 text-[#718779]">
                        <span
                          title={t.dragHandleTooltip}
                          className="cursor-grab active:cursor-grabbing p-1 rounded-md hover:bg-[#EAF2E7] transition-colors"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                        <button
                          type="button"
                          aria-label={`${t.moveUp} - ${getLocalizedTitle(module)}`}
                          disabled={modIdx === 0 || isReordering}
                          onClick={() => handleModuleMoveUp(modIdx)}
                          className="p-1 rounded-md hover:bg-[#EAF2E7] hover:text-[#0A5F42] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${t.moveDown} - ${getLocalizedTitle(module)}`}
                          disabled={modIdx === localModules.length - 1 || isReordering}
                          onClick={() => handleModuleMoveDown(modIdx)}
                          className="p-1 rounded-md hover:bg-[#EAF2E7] hover:text-[#0A5F42] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-[#EAF2E7] text-[#0A5F42] font-bold shrink-0">
                      {modIdx + 1}
                    </span>

                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#1C2921] truncate">
                        {getLocalizedTitle(module)}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-[#718779]">
                        <span>
                          {lessons.length} {t.lessonNumberPrefix}
                        </span>
                        <span>•</span>
                        <span className="font-mono text-[10px]">
                          ID: {module.id.slice(0, 8)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Module Action Controls */}
                  {isEditable && (
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() =>
                          setLessonEditorState({
                            isOpen: true,
                            mode: "create",
                            moduleId: module.id,
                            lessonId: null,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.addLessonBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModuleModal(module)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.editModuleBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeletingTarget({
                            type: "module",
                            id: module.id,
                            title: getLocalizedTitle(module),
                            childCount: lessons.length,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.deleteModuleBtn}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Lessons Container */}
                <div className="p-4 sm:p-5 space-y-3">
                  {lessons.length === 0 ? (
                    <div className="p-6 rounded-2xl border border-dashed border-[#DCE6D8] bg-[#FDFEFD] text-center space-y-2">
                      <p className="text-xs font-bold text-[#4A5E52]">
                        {t.emptyLessonsTitle}
                      </p>
                      <p className="text-[11px] text-[#718779]">
                        {t.emptyLessonsDesc}
                      </p>
                      {isEditable && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setLessonEditorState({
                                isOpen: true,
                                mode: "create",
                                moduleId: module.id,
                                lessonId: null,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t.addLessonBtn}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {lessons.map((lesson, lesIdx) => {
                        const isDraggingThisLesson =
                          draggedLesson?.moduleId === module.id &&
                          draggedLesson.index === lesIdx;
                        const isDragOverThisLesson =
                          dragOverLesson?.moduleId === module.id &&
                          dragOverLesson.index === lesIdx;

                        return (
                          <div
                            key={lesson.id}
                            draggable={isEditable && !isReordering}
                            onDragStart={(e) =>
                              handleLessonDragStart(e, module.id, lesIdx)
                            }
                            onDragOver={(e) =>
                              handleLessonDragOver(e, module.id, lesIdx)
                            }
                            onDrop={(e) =>
                              handleLessonDrop(e, module.id, lesIdx)
                            }
                            onDragEnd={() => {
                              setDraggedLesson(null);
                              setDragOverLesson(null);
                            }}
                            className={`p-3 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all duration-150 ${
                              isDraggingThisLesson
                                ? "opacity-30 border-dashed border-[#0A5F42]"
                                : isDragOverThisLesson
                                ? "border-[#0A5F42] bg-[#EAF2E7]/40 ring-1 ring-[#0A5F42]"
                                : "border-[#E5ECE3] bg-white hover:border-[#DCE6D8]"
                            }`}
                          >
                            {/* Lesson Title & Order Info */}
                            <div className="flex items-center gap-3 min-w-0">
                              {/* Reorder controls for lesson */}
                              {isEditable && (
                                <div className="flex items-center gap-0.5 shrink-0 text-[#718779]">
                                  <span
                                    title={t.dragHandleTooltip}
                                    className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-[#F6F9F5] transition-colors"
                                  >
                                    <GripVertical className="w-3.5 h-3.5" />
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`${t.moveUp} - ${getLocalizedTitle(lesson)}`}
                                    disabled={lesIdx === 0 || isReordering}
                                    onClick={() =>
                                      handleLessonMoveUp(module.id, lesIdx)
                                    }
                                    className="p-1 rounded hover:bg-[#F6F9F5] hover:text-[#0A5F42] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`${t.moveDown} - ${getLocalizedTitle(lesson)}`}
                                    disabled={
                                      lesIdx === lessons.length - 1 || isReordering
                                    }
                                    onClick={() =>
                                      handleLessonMoveDown(
                                        module.id,
                                        lesIdx,
                                        lessons.length
                                      )
                                    }
                                    className="p-1 rounded hover:bg-[#F6F9F5] hover:text-[#0A5F42] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              <span className="text-[11px] font-mono text-[#718779] shrink-0">
                                {modIdx + 1}.{lesIdx + 1}
                              </span>

                              <div className="min-w-0">
                                <h4
                                  onClick={() => {
                                    if (isEditable) {
                                      setLessonEditorState({
                                        isOpen: true,
                                        mode: "edit",
                                        moduleId: module.id,
                                        lessonId: lesson.id,
                                      });
                                    }
                                  }}
                                  className={`text-xs sm:text-sm font-semibold text-[#1C2921] truncate ${
                                    isEditable ? "cursor-pointer hover:text-[#0A5F42] hover:underline" : ""
                                  }`}
                                >
                                  {getLocalizedTitle(lesson)}
                                </h4>
                                <div className="flex items-center gap-2 text-[10px] text-[#718779] mt-0.5">
                                  {formatDuration(lesson.duration_seconds) && (
                                    <span className="inline-flex items-center gap-1 font-mono">
                                      <Clock className="w-3 h-3 text-[#718779]" />
                                      {formatDuration(lesson.duration_seconds)}
                                    </span>
                                  )}
                                  <span className="font-mono">
                                    ID: {lesson.id.slice(0, 8)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Badges & Actions */}
                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              {/* Lesson Type Badge */}
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  lesson.lesson_type === "VIDEO"
                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                    : lesson.lesson_type === "TEXT"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : lesson.lesson_type === "HYBRID"
                                    ? "bg-teal-50 text-teal-700 border-teal-200"
                                    : "bg-amber-50 text-amber-700 border-amber-200"
                                }`}
                              >
                                {lesson.lesson_type === "VIDEO" ? (
                                  <Video className="w-3 h-3" />
                                ) : lesson.lesson_type === "TEXT" ? (
                                  <FileText className="w-3 h-3" />
                                ) : lesson.lesson_type === "HYBRID" ? (
                                  <Layers className="w-3 h-3" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                <span>
                                  {lesson.lesson_type === "VIDEO"
                                    ? t.lessonTypeVideo
                                    : lesson.lesson_type === "TEXT"
                                    ? t.lessonTypeText
                                    : lesson.lesson_type === "HYBRID"
                                    ? t.lessonTypeHybrid
                                    : t.lessonTypeResource}
                                </span>
                              </span>

                              {/* Free Preview Badge */}
                              {lesson.is_free_preview && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/70 text-amber-900 border border-amber-200">
                                  <Sparkles className="w-3 h-3 text-amber-700" />
                                  <span>{t.badgeFreePreview}</span>
                                </span>
                              )}

                              {/* Published / Draft status indicator */}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                  lesson.is_published
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-gray-100 text-gray-600 border-gray-200"
                                }`}
                              >
                                {lesson.is_published
                                  ? t.badgePublished
                                  : t.badgeDraft}
                              </span>

                              {/* Edit Lesson Button */}
                              {isEditable && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLessonEditorState({
                                      isOpen: true,
                                      mode: "edit",
                                      moduleId: module.id,
                                      lessonId: lesson.id,
                                    })
                                  }
                                  className="p-1 rounded-lg text-gray-400 hover:text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                                  title={t.editLessonBtn}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Delete Lesson Button */}
                              {isEditable && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeletingTarget({
                                      type: "lesson",
                                      id: lesson.id,
                                      title: getLocalizedTitle(lesson),
                                    })
                                  }
                                  className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                  title={t.deleteLessonBtn}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* Module Create / Edit Modal */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {isModuleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div
            className="w-full max-w-lg rounded-3xl bg-white border border-[#DCE6D8] p-6 sm:p-7 shadow-xl space-y-5"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-center justify-between border-b border-[#DCE6D8] pb-3">
              <h3 className="text-base font-bold text-[#1C2921]">
                {editingModule
                  ? t.moduleModalEditTitle
                  : t.moduleModalCreateTitle}
              </h3>
              <button
                type="button"
                onClick={() => setIsModuleModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-[#1C2921] hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModule} className="space-y-4">
              {/* Urdu Title */}
              <div className="space-y-1.5" dir="rtl">
                <label className="text-xs font-bold text-[#1C2921]">
                  {t.titleUrLabel} (اردو)
                </label>
                <input
                  type="text"
                  value={moduleFormUr}
                  onChange={(e) => setModuleFormUr(e.target.value)}
                  placeholder="مثال: ماڈیول ۱ - حروف کے مخارج اور صفات"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                />
              </div>

              {/* Arabic Title */}
              <div className="space-y-1.5" dir="rtl">
                <label className="text-xs font-bold text-[#1C2921]">
                  {t.titleArLabel} (العربية)
                </label>
                <input
                  type="text"
                  value={moduleFormAr}
                  onChange={(e) => setModuleFormAr(e.target.value)}
                  placeholder="مثال: الوحدة الأولى - مخارج الحروف وصفاتها"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                />
              </div>

              {/* English Title */}
              <div className="space-y-1.5" dir="ltr">
                <label className="text-xs font-bold text-[#1C2921]">
                  {t.titleEnLabel} (English)
                </label>
                <input
                  type="text"
                  value={moduleFormEn}
                  onChange={(e) => setModuleFormEn(e.target.value)}
                  placeholder="e.g. Module 1 - Letter Articulation & Characteristics"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                />
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#DCE6D8]">
                <button
                  type="button"
                  onClick={() => setIsModuleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#4A5E52] hover:bg-[#F6F9F5] transition-colors"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.savingBtn}</span>
                    </>
                  ) : (
                    <span>{t.saveModuleBtn}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* Delete Confirmation Modal */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-red-200 p-6 shadow-xl space-y-4"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-base font-bold text-[#1C2921]">
                {deletingTarget.type === "module"
                  ? t.deleteModuleConfirmTitle
                  : t.deleteLessonConfirmTitle}
              </h3>
            </div>

            <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
              {deletingTarget.type === "module"
                ? t.deleteModuleConfirmBody(deletingTarget.childCount || 0)
                : t.deleteLessonConfirmBody}
            </p>

            <div className="p-3 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-xs font-bold text-[#1C2921] truncate">
              {deletingTarget.title}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#4A5E52] hover:bg-[#F6F9F5] transition-colors"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.deletingBtn}</span>
                  </>
                ) : (
                  <span>{t.confirmDeleteBtn}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* Lesson Editor Modal */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <LessonEditorModal
        isOpen={lessonEditorState.isOpen}
        mode={lessonEditorState.mode}
        moduleId={lessonEditorState.moduleId}
        lessonId={lessonEditorState.lessonId}
        courseId={courseId}
        isEditable={isEditable}
        locale={locale}
        onClose={() =>
          setLessonEditorState((prev) => ({ ...prev, isOpen: false }))
        }
        onSaved={async () => {
          setNotification(
            lessonEditorState.mode === "create"
              ? t.lessonCreatedSuccess
              : t.lessonUpdatedSuccess
          );
          await onRefresh();
        }}
      />
    </div>
  );
}
