"use client";

import React, { useState, useRef } from "react";
import { apiFetch, ApiError } from "../../lib/api-client";
import { Locale } from "../../lib/types";
import {
  FileText,
  FileArchive,
  FileSpreadsheet,
  FileCode,
  FileImage,
  File,
  UploadCloud,
  Trash2,
  Pencil,
  Lock,
  Globe,
  Plus,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Paperclip,
  X,
} from "lucide-react";

export interface AttachedResource {
  id: string;
  lesson_id?: string;
  title: string;
  file_type: string;
  file_size_bytes: number;
  is_protected: boolean;
  download_count?: number;
  created_at?: string | null;
}

export interface LessonResourceSectionProps {
  lessonId: string | null;
  mode: "create" | "edit";
  isEditable: boolean;
  locale: Locale;
  initialResources: AttachedResource[];
  onResourcesChanged?: (updated: AttachedResource[]) => void;
}

// 50 MB max limit (in bytes)
export const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024;

// Blocked dangerous extensions
export const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".sh", ".bat", ".cmd", ".ps1", ".py", ".rb", ".php",
  ".js", ".ts", ".jar", ".class", ".dll", ".so", ".dylib", ".bin",
  ".msi", ".dmg", ".apk", ".deb", ".rpm",
]);

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function getFileTypeBadge(fileType: string): string {
  if (!fileType) return "FILE";
  const lower = fileType.toLowerCase();
  if (lower.includes("pdf")) return "PDF";
  if (lower.includes("zip")) return "ZIP";
  if (lower.includes("spreadsheet") || lower.includes("excel") || lower.includes("sheet")) return "XLSX";
  if (lower.includes("presentation") || lower.includes("powerpoint") || lower.includes("presentationml")) return "PPTX";
  if (lower.includes("word") || lower.includes("wordprocessing") || lower.includes("document")) return "DOCX";
  if (lower.includes("png")) return "PNG";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "JPG";
  if (lower.includes("svg")) return "SVG";
  if (lower.includes("text/plain")) return "TXT";
  return "FILE";
}

export function validateFileSelection(file: { name: string; size: number } | null | undefined): {
  valid: boolean;
  errorKey?: "noFile" | "oversized" | "blockedExt";
} {
  if (!file || !file.name) {
    return { valid: false, errorKey: "noFile" };
  }
  const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, errorKey: "blockedExt" };
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, errorKey: "oversized" };
  }
  return { valid: true };
}

export default function LessonResourceSection({
  lessonId,
  mode,
  isEditable,
  locale,
  initialResources,
  onResourcesChanged,
}: LessonResourceSectionProps) {
  const isRtl = locale === "ur" || locale === "ar";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Resources state
  const [resources, setResources] = useState<AttachedResource[]>(initialResources || []);

  // Upload Form State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [isProtectedUpload, setIsProtectedUpload] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Edit Resource Modal State
  const [editingResource, setEditingResource] = useState<AttachedResource | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editIsProtected, setEditIsProtected] = useState(true);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Resource Confirmation State
  const [deletingResource, setDeletingResource] = useState<AttachedResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Trilingual dictionary
  const t = {
    ur: {
      sectionTitle: "منسلک تعلیمی وسائل و فائلز",
      sectionSubtitle: "اس سبق سے متعلق پی ڈی ایف نوٹس، دستاویزات اور مشقی مواد کا انتظام کریں۔",
      createModeNotice: "وسائل اور فائلز منسلک کرنے کے لیے پہلے سبق کو محفوظ فرمائیں۔",
      readOnlyBanner: "کورس مقفل ہے، لہٰذا فائلز میں ردوبدل یا نئی فائل کا اندراج ممکن نہیں۔",
      noResources: "ابھی تک کوئی فائل منسلک نہیں کی گئی۔",
      noResourcesHint: "لیکچر نوٹس، پی ڈی ایف سلائیڈز یا مشقی سوالات اپ لوڈ کریں۔",
      addBtn: "نئی فائل منسلک کریں",
      cancelBtn: "منسوخ کریں",
      saveChangesBtn: "تبدیلیاں محفوظ کریں",
      uploadBtn: "اپ لوڈ کریں",
      uploading: "اپ لوڈ جاری ہے...",
      saving: "محفوظ ہو رہا ہے...",
      deleting: "حذف ہو رہا ہے...",
      fileSelectTitle: "فائل کا انتخاب کریں یا یہاں ڈریگ کریں",
      fileSelectHint: "پی ڈی ایف، ورڈ، ایکسل، پاورپوائنٹ، زپ، تصاویر (زیادہ سے زیادہ 50 ایم بی)",
      selectedFileLabel: "منتخب فائل",
      resourceTitleLabel: "فائل کا عنوان / نام",
      resourceTitlePlaceholder: "مثلاً: پہلے ہفتے کے جامع نوٹس (PDF)",
      protectedToggleLabel: "محفوظ مواد (صرف باقاعدہ داخلہ شدہ طلبہ ڈاؤن لوڈ کر سکیں گے)",
      protectedToggleHint: "غیر منتخب کرنے کی صورت میں فری پریویو دیکھنے والے صارفین بھی ڈاؤن لوڈ کر سکیں گے۔",
      statusProtected: "محفوظ مواد",
      statusPublic: "عام مواد",
      downloadsCount: "ڈاؤن لوڈز",
      actionEdit: "ترمیم کریں",
      actionDelete: "حذف کریں",
      editModalTitle: "فائل کے کوائف میں ترمیم",
      deleteConfirmTitle: "فائل مستقل حذف کریں؟",
      deleteConfirmBody: (title: string) =>
        `کیا آپ واقعی '${title}' کو مستقل طور پر حذف کرنا چاہتے ہیں؟ فائل سرور سے مکمل حذف ہو جائے گی۔`,
      deleteYesBtn: "ہاں، حذف کریں",
      deleteCancelBtn: "منسوخ",
      // Validation & Messages
      errNoFile: "براہ کرم اپ لوڈ کرنے کے لیے پہلے کسی فائل کا انتخاب فرمائیں۔",
      errOversized: "فائل کا سائز 50 ایم بی سے زیادہ نہیں ہونا چاہیے۔",
      errBlockedExt: "اس نوعیت کی فائل (.exe, .sh, .bat وغیرہ) اپ لوڈ کرنے کی اجازت نہیں ہے۔",
      errEmptyTitle: "فائل کا عنوان درج کرنا لازمی ہے۔",
      successUpload: "فائل کامیابی سے اپ لوڈ اور منسلک ہو گئی۔",
      successEdit: "وسیلہ کے کوائف کامیابی سے اپ ڈیٹ ہو گئے۔",
      successDelete: "فائل کامیابی سے حذف کر دی گئی۔",
    },
    ar: {
      sectionTitle: "المرفقات والوسائل التعليمية",
      sectionSubtitle: "إدارة ملفات المحاضرات والمستندات والواجبات المرتبطة بهذا الدرس.",
      createModeNotice: "يرجى حفظ الدرس أولاً لإرفاق الملفات والمستندات التعليمية.",
      readOnlyBanner: "الدورة التدريبية مقفلة حالياً، التعديل ورفع الملفات غير متاح.",
      noResources: "لا توجد ملفات مرفقة بهذا الدرس حتى الآن.",
      noResourcesHint: "يمكنك رفع ملخصات المحاضرات، ملفات PDF، أو أوراق العمل.",
      addBtn: "إضافة ملف مرفق",
      cancelBtn: "إلغاء",
      saveChangesBtn: "حفظ التغييرات",
      uploadBtn: "رفع الملف",
      uploading: "جاري الرفع...",
      saving: "جاري الحفظ...",
      deleting: "جاري الحذف...",
      fileSelectTitle: "اختر ملفاً أو اسحبه إلى هنا",
      fileSelectHint: "PDF، Word، Excel، PowerPoint، ZIP، صور (بحد أقصى 50 ميجابايت)",
      selectedFileLabel: "الملف المختار",
      resourceTitleLabel: "عنوان الملف / الوصف",
      resourceTitlePlaceholder: "مثال: مذكرة الأسبوع الأول (PDF)",
      protectedToggleLabel: "محتوى محمي (متاح فقط للطلاب المسجلين في الدورة)",
      protectedToggleHint: "عند إلغاء التحديد، سيتاح تحميل الملف للزوار في المعاينة المجانية.",
      statusProtected: "محتوى محمي",
      statusPublic: "محتوى عام",
      downloadsCount: "مرات التحميل",
      actionEdit: "تعديل",
      actionDelete: "حذف",
      editModalTitle: "تعديل بيانات الملف المرفق",
      deleteConfirmTitle: "تأكيد حذف الملف نهائياً؟",
      deleteConfirmBody: (title: string) =>
        `هل أنت متأكد من رغبتك في حذف '${title}' نهائياً؟ سيتم إزالة الملف من الخادم.`,
      deleteYesBtn: "نعم، احذف الملف",
      deleteCancelBtn: "إلغاء",
      // Validation & Messages
      errNoFile: "يرجى اختيار ملف للرفع أولاً.",
      errOversized: "حجم الملف يتجاوز الحد الأقصى المسموح به (50 ميجابايت).",
      errBlockedExt: "هذا النوع من الملفات (.exe, .sh, إلخ) غير مسموح برفعه لأسباب أمنية.",
      errEmptyTitle: "عنوان الملف مطلوب ولا يمكن تركه فارغاً.",
      successUpload: "تم رفع الملف وإرفاقه بنجاح.",
      successEdit: "تم تحديث بيانات الملف بنجاح.",
      successDelete: "تم حذف الملف بنجاح.",
    },
    en: {
      sectionTitle: "Attached Lesson Resources & Files",
      sectionSubtitle: "Manage downloadable lecture slides, PDF notes, and worksheets for this lesson.",
      createModeNotice: "Please save this lesson first before attaching resource files.",
      readOnlyBanner: "This course is locked. Resource modifications and uploads are disabled.",
      noResources: "No resources attached to this lesson yet.",
      noResourcesHint: "Upload PDF lecture slides, reference guides, or homework documents.",
      addBtn: "Attach New File",
      cancelBtn: "Cancel",
      saveChangesBtn: "Save Changes",
      uploadBtn: "Upload File",
      uploading: "Uploading...",
      saving: "Saving...",
      deleting: "Deleting...",
      fileSelectTitle: "Choose a file or drag & drop here",
      fileSelectHint: "PDF, Word, Excel, PowerPoint, ZIP, Images (Maximum 50 MB)",
      selectedFileLabel: "Selected File",
      resourceTitleLabel: "Resource Title / Label",
      resourceTitlePlaceholder: "e.g. Week 1 Lecture Slides (PDF)",
      protectedToggleLabel: "Protected File (Requires active enrolled student access)",
      protectedToggleHint: "If unchecked, visitors on free preview lessons can also download this file.",
      statusProtected: "Protected",
      statusPublic: "Public",
      downloadsCount: "downloads",
      actionEdit: "Edit",
      actionDelete: "Delete",
      editModalTitle: "Edit Resource Metadata",
      deleteConfirmTitle: "Permanently Delete File?",
      deleteConfirmBody: (title: string) =>
        `Are you sure you want to permanently delete '${title}'? The file will be removed from storage.`,
      deleteYesBtn: "Yes, Delete File",
      deleteCancelBtn: "Cancel",
      // Validation & Messages
      errNoFile: "Please select a file to upload.",
      errOversized: "File size exceeds maximum allowed limit of 50 MB.",
      errBlockedExt: "This file type (.exe, .sh, .bat, etc.) is blocked for security reasons.",
      errEmptyTitle: "Resource title cannot be empty.",
      successUpload: "Resource file uploaded and attached successfully.",
      successEdit: "Resource metadata updated successfully.",
      successDelete: "Resource file deleted successfully.",
    },
  }[locale];

  // File Icon Selector
  const renderFileIcon = (fileType: string) => {
    const badge = getFileTypeBadge(fileType);
    switch (badge) {
      case "PDF":
        return <FileText className="w-5 h-5 text-red-600 shrink-0" />;
      case "ZIP":
        return <FileArchive className="w-5 h-5 text-amber-600 shrink-0" />;
      case "XLSX":
        return <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />;
      case "PNG":
      case "JPG":
      case "SVG":
        return <FileImage className="w-5 h-5 text-blue-600 shrink-0" />;
      case "DOCX":
      case "TXT":
        return <FileCode className="w-5 h-5 text-indigo-600 shrink-0" />;
      default:
        return <File className="w-5 h-5 text-[#0A5F42] shrink-0" />;
    }
  };

  // Handle local file selection
  const handleFileChange = (file: File | null) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const val = validateFileSelection(file);
    if (!val.valid) {
      if (val.errorKey === "oversized") setUploadError(t.errOversized);
      else if (val.errorKey === "blockedExt") setUploadError(t.errBlockedExt);
      else setUploadError(t.errNoFile);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    // Auto-populate title if empty
    if (!uploadTitle.trim()) {
      const stem = file.name.substring(0, file.name.lastIndexOf(".")) || file.name;
      setUploadTitle(stem.replace(/[_-]/g, " "));
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (isEditable && !isUploading) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isEditable || isUploading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  // Upload handler
  const handleUploadSubmit = async (e?: React.FormEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!lessonId || !isEditable || isUploading) return;

    setUploadError(null);
    setUploadSuccess(null);

    const val = validateFileSelection(selectedFile);
    if (!val.valid) {
      if (val.errorKey === "oversized") setUploadError(t.errOversized);
      else if (val.errorKey === "blockedExt") setUploadError(t.errBlockedExt);
      else setUploadError(t.errNoFile);
      return;
    }

    const cleanTitle = uploadTitle.trim();
    if (!cleanTitle) {
      setUploadError(t.errEmptyTitle);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile!);

      const queryParams = new URLSearchParams({
        title: cleanTitle,
        is_protected: String(isProtectedUpload),
      });

      const newResource = await apiFetch<AttachedResource>(
        `/api/v1/lms/admin/lessons/${lessonId}/resources?${queryParams.toString()}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const updated = [...resources, newResource];
      setResources(updated);
      onResourcesChanged?.(updated);

      setUploadSuccess(t.successUpload);
      setSelectedFile(null);
      setUploadTitle("");
      setIsProtectedUpload(true);
      setIsUploadOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: any) {
      setUploadError(err?.detail || err?.message || "Failed to upload resource.");
    } finally {
      setIsUploading(false);
    }
  };

  // Open Edit Dialog
  const handleOpenEdit = (resItem: AttachedResource) => {
    setEditingResource(resItem);
    setEditTitle(resItem.title);
    setEditIsProtected(resItem.is_protected);
    setEditError(null);
  };

  // Save Edit Handler
  const handleSaveEdit = async (e?: React.FormEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!editingResource || !isEditable || isSavingEdit) return;

    setEditError(null);
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setEditError(t.errEmptyTitle);
      return;
    }

    setIsSavingEdit(true);
    try {
      const updatedItem = await apiFetch<AttachedResource>(
        `/api/v1/lms/admin/resources/${editingResource.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: cleanTitle,
            is_protected: editIsProtected,
          }),
        }
      );

      const updatedList = resources.map((r) =>
        r.id === editingResource.id ? { ...r, ...updatedItem } : r
      );
      setResources(updatedList);
      onResourcesChanged?.(updatedList);
      setEditingResource(null);
    } catch (err: any) {
      setEditError(err?.detail || err?.message || "Failed to update resource.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Handler
  const handleConfirmDelete = async () => {
    if (!deletingResource || !isEditable || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);
    try {
      await apiFetch(`/api/v1/lms/admin/resources/${deletingResource.id}`, {
        method: "DELETE",
      });

      const updatedList = resources.filter((r) => r.id !== deletingResource.id);
      setResources(updatedList);
      onResourcesChanged?.(updatedList);
      setDeletingResource(null);
    } catch (err: any) {
      setDeleteError(err?.detail || err?.message || "Failed to delete resource.");
    } finally {
      setIsDeleting(false);
    }
  };

  // In create mode or when lessonId is null: show notice that parent lesson must exist first
  if (mode === "create" || !lessonId) {
    return (
      <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF2E7] border border-[#DCE6D8] text-[#0A5F42] flex items-start gap-3">
        <Paperclip className="w-5 h-5 shrink-0 mt-0.5 text-[#0A5F42]" />
        <div className="space-y-1 text-xs">
          <span className="font-bold">{t.sectionTitle}</span>
          <p className="text-[#4A5E52] leading-relaxed">{t.createModeNotice}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE6D8] space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#DCE6D8] pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42]">
            <Paperclip className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[#1C2921]">
                {t.sectionTitle}
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-[10px] font-bold">
                {resources.length}
              </span>
            </div>
            <p className="text-[11px] text-[#4A5E52]">{t.sectionSubtitle}</p>
          </div>
        </div>

        {/* Action Toggle (Add New Resource) */}
        {isEditable ? (
          <button
            type="button"
            onClick={() => {
              setIsUploadOpen(!isUploadOpen);
              setUploadError(null);
              setUploadSuccess(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold transition-colors shadow-xs"
          >
            {isUploadOpen ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>{t.cancelBtn}</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addBtn}</span>
              </>
            )}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-500 text-[11px] font-semibold">
            <Lock className="w-3 h-3" />
            <span>{t.readOnlyBanner}</span>
          </span>
        )}
      </div>

      {/* Global Success / Delete Error Feedback */}
      {uploadSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{uploadSuccess}</span>
        </div>
      )}
      {deleteError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Upload Form / Dropzone Section */}
      {isUploadOpen && isEditable && (
        <div
          className="p-4 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] space-y-4"
        >
          {uploadError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl p-5 text-center transition-all ${
              isDragging
                ? "border-[#0A5F42] bg-[#EAF2E7]"
                : selectedFile
                ? "border-emerald-300 bg-emerald-50/50"
                : "border-[#DCE6D8] hover:border-[#0A5F42] bg-white"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFileChange(e.target.files[0]);
                }
              }}
              className="hidden"
            />
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42]">
                <UploadCloud className="w-5 h-5" />
              </div>
              {selectedFile ? (
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1C2921]">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-[#4A5E52]">
                    {formatBytes(selectedFile.size)}
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1C2921]">
                    {t.fileSelectTitle}
                  </p>
                  <p className="text-[11px] text-[#4A5E52]">{t.fileSelectHint}</p>
                </div>
              )}
            </div>
          </div>

          {/* Title and Protection Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1C2921]">
                {t.resourceTitleLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleUploadSubmit();
                  }
                }}
                placeholder={t.resourceTitlePlaceholder}
                disabled={isUploading}
                maxLength={255}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#DCE6D8] bg-white text-[#1C2921] focus:outline-hidden focus:border-[#0A5F42] disabled:bg-gray-100"
              />
            </div>

            <div className="flex flex-col justify-center space-y-1">
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isProtectedUpload}
                  onChange={(e) => setIsProtectedUpload(e.target.checked)}
                  disabled={isUploading}
                  className="rounded border-[#DCE6D8] text-[#0A5F42] focus:ring-[#0A5F42]"
                />
                <span className="text-xs font-semibold text-[#1C2921]">
                  {t.protectedToggleLabel}
                </span>
              </label>
              <p className="text-[10px] text-[#4A5E52] leading-tight">
                {t.protectedToggleHint}
              </p>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsUploadOpen(false);
                setSelectedFile(null);
                setUploadTitle("");
                setUploadError(null);
              }}
              disabled={isUploading}
              className="px-3 py-1.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={handleUploadSubmit}
              disabled={isUploading || !selectedFile || !uploadTitle.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.uploading}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{t.uploadBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Resource List */}
      {resources.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-center space-y-1">
          <p className="text-xs font-bold text-[#1C2921]">{t.noResources}</p>
          <p className="text-[11px] text-[#4A5E52]">{t.noResourcesHint}</p>
        </div>
      ) : (
        <div className="divide-y divide-[#DCE6D8] border border-[#DCE6D8] rounded-xl overflow-hidden bg-white">
          {resources.map((item) => {
            const badgeType = getFileTypeBadge(item.file_type);
            return (
              <div
                key={item.id}
                className="p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-[#F6F9F5]/70 transition-colors"
              >
                {/* Resource Info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#F6F9F5] border border-[#DCE6D8] flex items-center justify-center shrink-0">
                    {renderFileIcon(item.file_type)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C2921] truncate">
                      {item.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#4A5E52]">
                      <span className="font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-gray-100 text-gray-700">
                        {badgeType}
                      </span>
                      <span>•</span>
                      <span>{formatBytes(item.file_size_bytes)}</span>
                      {typeof item.download_count === "number" && (
                        <>
                          <span>•</span>
                          <span>
                            {item.download_count} {t.downloadsCount}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Badges & Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {/* Protection Badge */}
                  {item.is_protected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                      <Lock className="w-2.5 h-2.5" />
                      <span>{t.statusProtected}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                      <Globe className="w-2.5 h-2.5" />
                      <span>{t.statusPublic}</span>
                    </span>
                  )}

                  {/* Edit Button */}
                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      title={t.actionEdit}
                      className="p-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Delete Button */}
                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => setDeletingResource(item)}
                      title={t.actionDelete}
                      className="p-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#4A5E52] hover:text-red-600 hover:bg-red-50 transition-colors"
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

      {/* Edit Resource Modal */}
      {editingResource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-resource-modal-title"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isSavingEdit) {
              setEditingResource(null);
            }
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-[#DCE6D8] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="p-4 bg-[#F6F9F5] border-b border-[#DCE6D8] flex items-center justify-between">
              <h4 id="edit-resource-modal-title" className="text-xs sm:text-sm font-bold text-[#1C2921]">
                {t.editModalTitle}
              </h4>
              <button
                type="button"
                onClick={() => setEditingResource(null)}
                className="p-1 text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1C2921]">
                  {t.resourceTitleLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSaveEdit();
                    }
                  }}
                  disabled={isSavingEdit}
                  maxLength={255}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#DCE6D8] bg-white text-[#1C2921] focus:outline-hidden focus:border-[#0A5F42]"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsProtected}
                    onChange={(e) => setEditIsProtected(e.target.checked)}
                    disabled={isSavingEdit}
                    className="rounded border-[#DCE6D8] text-[#0A5F42] focus:ring-[#0A5F42]"
                  />
                  <span className="text-xs font-semibold text-[#1C2921]">
                    {t.protectedToggleLabel}
                  </span>
                </label>
                <p className="text-[10px] text-[#4A5E52] leading-tight">
                  {t.protectedToggleHint}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCE6D8]">
                <button
                  type="button"
                  onClick={() => setEditingResource(null)}
                  disabled={isSavingEdit}
                  className="px-4 py-2 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={isSavingEdit || !editTitle.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSavingEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.saving}</span>
                    </>
                  ) : (
                    <span>{t.saveChangesBtn}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Resource Confirmation Dialog */}
      {deletingResource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-resource-modal-title"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isDeleting) {
              setDeletingResource(null);
            }
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-red-200 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-5 space-y-4"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 id="delete-resource-modal-title" className="text-sm font-bold text-[#1C2921]">
                  {t.deleteConfirmTitle}
                </h4>
                <p className="text-xs text-[#4A5E52] leading-relaxed">
                  {t.deleteConfirmBody(deletingResource.title)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCE6D8]">
              <button
                type="button"
                onClick={() => setDeletingResource(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50"
              >
                {t.deleteCancelBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.deleting}</span>
                  </>
                ) : (
                  <span>{t.deleteYesBtn}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
