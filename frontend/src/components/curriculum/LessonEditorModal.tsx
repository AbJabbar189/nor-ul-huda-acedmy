"use client";

import React, { useState, useEffect } from "react";
import { apiFetch, ApiError } from "../../lib/api-client";
import { Locale } from "../../lib/types";
import {
  X,
  Video,
  FileText,
  Layers,
  Download,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
  Info,
  Clock,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";

export type LessonType = "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY";
export type VideoProvider = "bunny" | "cloudflare" | "youtube" | "mock" | "independent";

export interface LessonDetail {
  id: string;
  module_id: string;
  course_id: string;
  order_index: number;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lesson_type: LessonType;
  is_published: boolean;
  is_free_preview: boolean;
  duration_seconds: number;
  video_provider: string;
  video_id: string | null;
  content_ur: string | null;
  content_ar: string | null;
  content_en: string | null;
  prerequisite_lesson_id: string | null;
  is_editable: boolean;
  created_at: string | null;
  updated_at: string | null;
  resources: Array<{
    id: string;
    title: string;
    file_type: string;
    file_size_bytes: number;
    is_protected: boolean;
  }>;
}

export interface LessonEditorModalProps {
  isOpen: boolean;
  mode: "create" | "edit";
  moduleId: string;
  lessonId?: string | null;
  courseId: string;
  isEditable: boolean;
  locale: Locale;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export default function LessonEditorModal({
  isOpen,
  mode,
  moduleId,
  lessonId,
  courseId,
  isEditable,
  locale,
  onClose,
  onSaved,
}: LessonEditorModalProps) {
  const isRtl = locale === "ur" || locale === "ar";

  // Form State
  const [lessonType, setLessonType] = useState<LessonType>("VIDEO");
  const [titleUr, setTitleUr] = useState<string>("");
  const [titleAr, setTitleAr] = useState<string>("");
  const [titleEn, setTitleEn] = useState<string>("");
  const [isFreePreview, setIsFreePreview] = useState<boolean>(false);
  const [isPublished, setIsPublished] = useState<boolean>(true);

  // Video Fields
  const [videoProvider, setVideoProvider] = useState<VideoProvider>("mock");
  const [videoId, setVideoId] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<string>("");
  const [durationSeconds, setDurationSeconds] = useState<string>("");

  // Content Fields
  const [contentUr, setContentUr] = useState<string>("");
  const [contentAr, setContentAr] = useState<string>("");
  const [contentEn, setContentEn] = useState<string>("");

  // UI tabs & states
  const [activeLangTab, setActiveLangTab] = useState<"ur" | "ar" | "en">(
    locale === "en" ? "en" : locale === "ar" ? "ar" : "ur"
  );
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);

  // Translations dictionary
  const t = {
    ur: {
      modalTitleCreate: "نیا سبق شامل کریں",
      modalTitleEdit: "سبق کی تدوین و معلومات",
      closeBtn: "بند کریں",
      discardConfirmTitle: "غیر محفوظ تبدیلیاں ضائع کریں؟",
      discardConfirmBody: "آپ نے فارم میں ترامیم کی ہیں جو ابھی محفوظ نہیں ہوئیں۔ کیا آپ واقعی بغیر محفوظ کیے بند کرنا چاہتے ہیں؟",
      discardYes: "ہاں، تبدیلیاں ضائع کریں",
      discardCancel: "واپس ترمیم جاری رکھیں",
      loadingLesson: "سبق کی تفصیلات لوڈ ہو رہی ہیں...",
      loadError: "سبق کی معلومات حاصل کرنے میں ناکامی۔ براہ کرم دوبارہ کوشش فرمائیں۔",
      saveBtn: "سبق محفوظ کریں",
      savingBtn: "محفوظ کیا جا رہا ہے...",
      saveSuccess: "سبق کی ترتیبات اور مواد کامیابی سے محفوظ ہو گئے۔",
      readOnlyAlert: "یہ کورس مقفل حالت میں ہے۔ سبق کی ترتیبات میں ترمیم کی اجازت نہیں ہے۔",
      // Tabs
      tabGeneral: "بنیادی معلومات",
      tabVideo: "ویڈیو ترتیبات",
      tabContent: "تحریری مواد و نوٹس",
      tabUrdu: "اردو مواد",
      tabArabic: "عربی مواد",
      tabEnglish: "انگریزی مواد",
      // Lesson Types
      typeLabel: "سبق کی قسم (Lesson Type)",
      typeVideo: "ویڈیو لیکچر",
      typeVideoDesc: "ویڈیو اسٹریمنگ پر مبنی تدریسی سبق",
      typeText: "مطالعہ و تحریر",
      typeTextDesc: "کثیر لسانی وضاحتی متن و مقالہ",
      typeHybrid: "مشترکہ (ویڈیو + متن)",
      typeHybridDesc: "ویڈیو لیکچر کے ساتھ تفصیلی تحریری نوٹس",
      typeResource: "وسائل و فائلز",
      typeResourceDesc: "ڈاؤن لوڈ کے لیے تعلیمی مواد و کتب",
      // Common Fields
      titlesSection: "سبق کے عنوانات (کثیر لسانی)",
      titleUrLabel: "اردو عنوان",
      titleUrPlaceholder: "مثلاً: تجوید القرآن کا تعارف",
      titleArLabel: "عربی عنوان",
      titleArPlaceholder: "مثال: مدخل إلى علم التجويد",
      titleEnLabel: "انگریزی عنوان",
      titleEnPlaceholder: "e.g. Introduction to Tajweed",
      flagsSection: "اشاعت و رسائی کی ترتیبات",
      isFreePreviewLabel: "مفت پیش نظارہ (Free Preview)",
      isFreePreviewDesc: "کیا یہ سبق غیر رجسٹرڈ اور بغیر فیس طلبہ کے لیے کھلا پیش نظارہ ہے؟",
      isPublishedLabel: "شائع شدہ (Published)",
      isPublishedDesc: "غیر فعال کرنے پر یہ سبق طلبہ سے اوجھل (مسودہ) رہے گا۔",
      // Video Fields
      videoProviderLabel: "ویڈیو اسٹریمنگ سروس (Video Provider)",
      providerBunny: "Bunny.net Stream (محفوظ اسٹریمنگ - ٹوکن دستخط شدہ)",
      providerCloudflare: "Cloudflare Stream (محفوظ RS256 اسٹریمنگ)",
      providerYoutube: "YouTube (صرف مفت پیش نظارہ اسباق کے لیے)",
      providerMock: "لوکل ٹیسٹنگ / ڈویلپمنٹ (Local Mock)",
      videoIdLabel: "ویڈیو شناختی کوڈ (Video ID / Direct ID)",
      videoIdPlaceholder: "مثلاً: 63b2a... یا YouTube ID",
      durationLabel: "ویڈیو کی مدت",
      durationMinutes: "منٹ",
      durationSeconds: "سیکنڈ",
      youtubeRestrictionNotice: "یوٹیوب صرف ان اسباق کے لیے استعمال کیا جا سکتا ہے جن پر 'مفت پیش نظارہ' فعال ہو۔ انکرپٹڈ یا ادائیگی والی ویڈیوز کے لیے بنی یا کلاؤڈ فلیر استعمال کریں۔",
      youtubeValidationError: "یوٹیوب کو محفوظ مواد کے لیے منتخب نہیں کیا جا سکتا۔ براہ کرم 'مفت پیش نظارہ' منتخب کریں یا کوئی دوسرا پرووائیڈر چنیں۔",
      // Text / Content Fields
      contentSection: "سبق کا تفصیلی متن و وضاحتی نوٹس",
      contentUrLabel: "اردو متن و تشریح",
      contentArLabel: "عربی متن و تشریح",
      contentEnLabel: "انگریزی متن و تشریح",
      contentPlaceholder: "یہاں سبق کا مکمل تدریسی مواد، حوالہ جات، اور تدریسی نوٹس درج کریں...",
      // Resource-only notice
      resourceNoticeTitle: "تعلیمی فائلز و ملحقات کا انتظام (مرحلہ 6.4.3.4)",
      resourceNoticeBody: "وسائل کی اپ لوڈ اور حفاظتی قواعد اگلے مرحلے میں شامل ہوں گے۔ فی الوقت آپ اس سبق کے عنوانات، رسائی اور تعارفی نوٹس محفوظ کر سکتے ہیں۔",
      // Validation
      validationTitleRequired: "سبق کا عنوان کم از کم ایک زبان میں درج کرنا لازمی ہے۔",
    },
    ar: {
      modalTitleCreate: "إضافة درس جديد",
      modalTitleEdit: "تعديل بيانات الدرس",
      closeBtn: "إغلاق",
      discardConfirmTitle: "تجاهل التغييرات غير المحفوظة؟",
      discardConfirmBody: "لديك تعديلات لم يتم حفظها بعد. هل أنت متأكد من رغبتك في الإغلاق وتجاهل التعديلات؟",
      discardYes: "نعم، تجاهل التغييرات",
      discardCancel: "العودة للتحرير",
      loadingLesson: "جاري تحميل تفاصيل الدرس...",
      loadError: "تعذر تحميل بيانات الدرس. يرجى إعادة المحاولة.",
      saveBtn: "حفظ الدرس",
      savingBtn: "جاري الحفظ...",
      saveSuccess: "تم حفظ بيانات ومحتوى الدرس بنجاح.",
      readOnlyAlert: "هذه الدورة في وضع القراءة فقط. التعديل مقفل حالياً.",
      // Tabs
      tabGeneral: "المعلومات الأساسية",
      tabVideo: "إعدادات الفيديو",
      tabContent: "المحتوى النصي والملاحظات",
      tabUrdu: "المحتوى بالأردية",
      tabArabic: "المحتوى بالعربية",
      tabEnglish: "المحتوى بالإنجليزية",
      // Lesson Types
      typeLabel: "نوع الدرس (Lesson Type)",
      typeVideo: "درس مرئي",
      typeVideoDesc: "بث مرئي ومحاضرة مصورة",
      typeText: "قراءة ومطالعة",
      typeTextDesc: "محتوى نصي ومقالات علمية",
      typeHybrid: "مدمج (مرئي + نصي)",
      typeHybridDesc: "محاضرة مرئية مع نصوص وشروحات تفصيلية",
      typeResource: "ملحقات وملفات",
      typeResourceDesc: "ملفات وكتب ومواد للتحميل",
      // Common Fields
      titlesSection: "عناوين الدرس (متعددة اللغات)",
      titleUrLabel: "العنوان بالأردية",
      titleUrPlaceholder: "مثلاً: تجوید القرآن کا تعارف",
      titleArLabel: "العنوان بالعربية",
      titleArPlaceholder: "مثال: مدخل إلى علم التجويد",
      titleEnLabel: "العنوان بالإنجليزية",
      titleEnPlaceholder: "e.g. Introduction to Tajweed",
      flagsSection: "إعدادات النشر والوصول",
      isFreePreviewLabel: "معاينة مجانية (Free Preview)",
      isFreePreviewDesc: "هل يتاح هذا الدرس مجاناً للطلاب قبل التسجيل الكامل؟",
      isPublishedLabel: "منشور (Published)",
      isPublishedDesc: "عند إلغاء التفعيل يبقى الدرس في وضع المسودة ومخفياً عن الطلاب.",
      // Video Fields
      videoProviderLabel: "خدمة البث المرئي (Video Provider)",
      providerBunny: "Bunny.net Stream (بث محمي وموقّع برمجياً)",
      providerCloudflare: "Cloudflare Stream (بث مشفر RS256)",
      providerYoutube: "YouTube (متاح فقط لدروس المعاينة المجانية)",
      providerMock: "بيئة الاختبار والتطوير (Local Mock)",
      videoIdLabel: "معرّف الفيديو (Video ID)",
      videoIdPlaceholder: "مثال: معرّف الفيديو أو رابط يوتيوب",
      durationLabel: "مدة الفيديو التقديرية",
      durationMinutes: "دقيقة",
      durationSeconds: "ثانية",
      youtubeRestrictionNotice: "يُسمح باستخدام يوتيوب فقط للدروس المحددة كـ 'معاينة مجانية'. للمحتوى المحمي استخدم Bunny أو Cloudflare.",
      youtubeValidationError: "لا يمكن اختيار YouTube للمحتوى المدفوع أو المحمي. يرجى تفعيل 'معاينة مجانية' أو اختيار مزود آخر.",
      // Text / Content Fields
      contentSection: "المحتوى والشروحات المكتوبة",
      contentUrLabel: "المحتوى بالأردية",
      contentArLabel: "المحتوى بالعربية",
      contentEnLabel: "المحتوى بالإنجليزية",
      contentPlaceholder: "أدخل محتوى الدرس والشروحات والمراجع هنا...",
      // Resource-only notice
      resourceNoticeTitle: "إدارة الملفات والمرفقات التعليمية (المرحلة 6.4.3.4)",
      resourceNoticeBody: "ستتاح رفع الملفات والمرفقات في المرحلة التالية. يمكنك حالياً إعداد عناوين الدرس والبيانات التوضيحية.",
      // Validation
      validationTitleRequired: "يجب إدخال عنوان الدرس بلغة واحدة على الأقل.",
    },
    en: {
      modalTitleCreate: "Create New Lesson",
      modalTitleEdit: "Edit Lesson Details",
      closeBtn: "Close",
      discardConfirmTitle: "Discard Unsaved Changes?",
      discardConfirmBody: "You have unsaved changes in this form. Are you sure you want to discard them and exit?",
      discardYes: "Yes, Discard Changes",
      discardCancel: "Continue Editing",
      loadingLesson: "Loading lesson metadata...",
      loadError: "Failed to load lesson details. Please try again.",
      saveBtn: "Save Lesson",
      savingBtn: "Saving...",
      saveSuccess: "Lesson configuration and content saved successfully.",
      readOnlyAlert: "This course is currently locked. Modifications are disabled.",
      // Tabs
      tabGeneral: "Basic Settings",
      tabVideo: "Video Configuration",
      tabContent: "Written Content & Notes",
      tabUrdu: "Urdu Content",
      tabArabic: "Arabic Content",
      tabEnglish: "English Content",
      // Lesson Types
      typeLabel: "Lesson Type",
      typeVideo: "Video Lecture",
      typeVideoDesc: "Streaming video presentation",
      typeText: "Text Reading",
      typeTextDesc: "Multi-language reading and articles",
      typeHybrid: "Hybrid (Video + Text)",
      typeHybridDesc: "Video stream combined with comprehensive notes",
      typeResource: "Resource Download",
      typeResourceDesc: "Downloadable syllabus files and documents",
      // Common Fields
      titlesSection: "Lesson Titles (Trilingual)",
      titleUrLabel: "Urdu Title",
      titleUrPlaceholder: "e.g. تجوید القرآن کا تعارف",
      titleArLabel: "Arabic Title",
      titleArPlaceholder: "e.g. مدخل إلى علم التجويد",
      titleEnLabel: "English Title",
      titleEnPlaceholder: "e.g. Introduction to Tajweed",
      flagsSection: "Access & Publication Settings",
      isFreePreviewLabel: "Free Preview",
      isFreePreviewDesc: "Allow un-enrolled students to access this lesson as a teaser?",
      isPublishedLabel: "Published",
      isPublishedDesc: "Unchecking keeps this lesson hidden as a draft.",
      // Video Fields
      videoProviderLabel: "Video Provider",
      providerBunny: "Bunny.net Stream (Token-signed HMAC-SHA256)",
      providerCloudflare: "Cloudflare Stream (Signed RS256/HS256 JWT)",
      providerYoutube: "YouTube (Public Free-Preview Lessons Only)",
      providerMock: "Local / Development Mock Provider",
      videoIdLabel: "Video ID / Direct Reference",
      videoIdPlaceholder: "e.g. video UUID or YouTube video ID",
      durationLabel: "Estimated Video Duration",
      durationMinutes: "Minutes",
      durationSeconds: "Seconds",
      youtubeRestrictionNotice: "YouTube is strictly restricted to lessons with 'Free Preview' enabled. For protected content, use Bunny or Cloudflare.",
      youtubeValidationError: "YouTube cannot be used for protected course content. Please enable 'Free Preview' or select a secure provider.",
      // Text / Content Fields
      contentSection: "Written Lesson Content & Study Notes",
      contentUrLabel: "Urdu Content",
      contentArLabel: "Arabic Content",
      contentEnLabel: "English Content",
      contentPlaceholder: "Enter comprehensive lecture notes, references, and lesson text...",
      // Resource-only notice
      resourceNoticeTitle: "Attached Resource Management (Stage 6.4.3.4)",
      resourceNoticeBody: "File attachments and uploads belong to Stage 6.4.3.4. You can manage metadata, titles, and preview flags here.",
      // Validation
      validationTitleRequired: "Please provide a lesson title in at least one language.",
    },
  }[locale];

  // Load lesson detail in edit mode
  useEffect(() => {
    if (!isOpen) return;

    if (mode === "edit" && lessonId) {
      setIsLoadingDetail(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      apiFetch<LessonDetail>(`/api/v1/lms/admin/lessons/${lessonId}`)
        .then((detail) => {
          setLessonType(detail.lesson_type || "VIDEO");
          setTitleUr(detail.title_ur || "");
          setTitleAr(detail.title_ar || "");
          setTitleEn(detail.title_en || "");
          setIsFreePreview(detail.is_free_preview || false);
          setIsPublished(detail.is_published ?? true);

          // Video settings
          setVideoProvider((detail.video_provider as VideoProvider) || "mock");
          setVideoId(detail.video_id || "");

          const totalSecs = detail.duration_seconds || 0;
          setDurationMinutes(totalSecs > 0 ? String(Math.floor(totalSecs / 60)) : "");
          setDurationSeconds(totalSecs > 0 ? String(totalSecs % 60) : "");

          // Content
          setContentUr(detail.content_ur || "");
          setContentAr(detail.content_ar || "");
          setContentEn(detail.content_en || "");

          setIsDirty(false);
        })
        .catch((err: any) => {
          setErrorMessage(err?.detail || err?.message || t.loadError);
        })
        .finally(() => {
          setIsLoadingDetail(false);
        });
    } else {
      // Create mode reset
      setLessonType("VIDEO");
      setTitleUr("");
      setTitleAr("");
      setTitleEn("");
      setIsFreePreview(false);
      setIsPublished(true);
      setVideoProvider("mock");
      setVideoId("");
      setDurationMinutes("");
      setDurationSeconds("");
      setContentUr("");
      setContentAr("");
      setContentEn("");
      setErrorMessage(null);
      setSuccessMessage(null);
      setIsDirty(false);
    }
  }, [isOpen, mode, lessonId]);

  if (!isOpen) return null;

  // Handle Form Change tracking
  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  // Safe Close Request
  const handleRequestClose = () => {
    if (isDirty && !showDiscardConfirm) {
      setShowDiscardConfirm(true);
    } else {
      setShowDiscardConfirm(false);
      onClose();
    }
  };

  // Form Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !isEditable) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    const ur = titleUr.trim();
    const ar = titleAr.trim();
    const en = titleEn.trim();

    if (!ur && !ar && !en) {
      setErrorMessage(t.validationTitleRequired);
      return;
    }

    // Backend schema requires min_length=1 for all 3 titles
    const finalUr = ur || en || ar;
    const finalAr = ar || ur || en;
    const finalEn = en || ur || ar;

    // YouTube validation restriction
    if (videoProvider === "youtube" && !isFreePreview && (lessonType === "VIDEO" || lessonType === "HYBRID")) {
      setErrorMessage(t.youtubeValidationError);
      return;
    }

    // Compute duration in seconds
    const mins = parseInt(durationMinutes, 10) || 0;
    const secs = parseInt(durationSeconds, 10) || 0;
    const totalDurationSeconds = Math.max(0, mins * 60 + secs);

    setIsSubmitting(true);

    try {
      if (mode === "create") {
        const payload = {
          order_index: 0,
          title_ur: finalUr,
          title_ar: finalAr,
          title_en: finalEn,
          lesson_type: lessonType,
          is_free_preview: isFreePreview,
          is_published: isPublished,
          duration_seconds: totalDurationSeconds,
          video_provider: videoProvider,
          video_id: videoId.trim() || null,
          content_ur: contentUr.trim() || null,
          content_ar: contentAr.trim() || null,
          content_en: contentEn.trim() || null,
        };

        await apiFetch(`/api/v1/lms/admin/modules/${moduleId}/lessons`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
      } else if (mode === "edit" && lessonId) {
        const payload = {
          title_ur: finalUr,
          title_ar: finalAr,
          title_en: finalEn,
          lesson_type: lessonType,
          is_free_preview: isFreePreview,
          is_published: isPublished,
          duration_seconds: totalDurationSeconds,
          video_provider: videoProvider,
          video_id: videoId.trim() || null,
          content_ur: contentUr.trim() || null,
          content_ar: contentAr.trim() || null,
          content_en: contentEn.trim() || null,
        };

        await apiFetch(`/api/v1/lms/admin/lessons/${lessonId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      }

      setSuccessMessage(t.saveSuccess);
      setIsDirty(false);
      await onSaved();

      // Close modal gracefully after brief feedback
      setTimeout(() => {
        onClose();
      }, 500);
    } catch (err: any) {
      // Preserve form state on error!
      setErrorMessage(err?.detail || err?.message || "Failed to save lesson.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showVideoConfig = lessonType === "VIDEO" || lessonType === "HYBRID";
  const showContentConfig = lessonType === "TEXT" || lessonType === "HYBRID" || lessonType === "RESOURCE_ONLY";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      {/* Discard Confirmation Modal Overlay */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/40">
          <div
            className={`w-full max-w-md p-6 bg-white rounded-3xl shadow-xl space-y-4 border border-[#DCE6D8] ${
              locale === "ur" ? "font-urdu" : locale === "ar" ? "font-arabic" : "font-english"
            }`}
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-center gap-3 text-amber-700">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-[#1C2921]">
                {t.discardConfirmTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#718779] leading-relaxed">
              {t.discardConfirmBody}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#4A5E52] hover:bg-[#EAF2E7] transition-colors"
              >
                {t.discardCancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  setIsDirty(false);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-xs"
              >
                {t.discardYes}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Lesson Editor Container */}
      <div
        className={`w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-[#DCE6D8] overflow-hidden ${
          locale === "ur" ? "font-urdu" : locale === "ar" ? "font-arabic" : "font-english"
        }`}
        dir={isRtl ? "rtl" : "ltr"}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-[#F6F9F5] border-b border-[#DCE6D8] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0 shadow-xs">
              {lessonType === "VIDEO" ? (
                <Video className="w-5 h-5" />
              ) : lessonType === "TEXT" ? (
                <FileText className="w-5 h-5" />
              ) : lessonType === "HYBRID" ? (
                <Layers className="w-5 h-5" />
              ) : (
                <Download className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C2921] truncate">
                {mode === "create" ? t.modalTitleCreate : t.modalTitleEdit}
              </h2>
              <p className="text-xs text-[#718779] flex items-center gap-2">
                <span>{lessonType}</span>
                <span>•</span>
                <span className="font-mono text-[11px]">
                  Module: {moduleId.slice(0, 8)}...
                </span>
                {lessonId && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[11px]">
                      ID: {lessonId.slice(0, 8)}...
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label={t.closeBtn}
            className="p-2 rounded-xl text-[#718779] hover:text-[#1C2921] hover:bg-[#EAF2E7] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Read-Only Alert */}
          {!isEditable && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-center gap-3">
              <Lock className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{t.readOnlyAlert}</span>
            </div>
          )}

          {/* Loading Indicator */}
          {isLoadingDetail && (
            <div className="p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin mx-auto" />
              <p className="text-xs text-[#718779]">{t.loadingLesson}</p>
            </div>
          )}

          {/* Messages */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-3 shadow-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 shadow-xs">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {!isLoadingDetail && (
            <form id="lesson-editor-form" onSubmit={handleSubmit} className="space-y-6">
              {/* 1. Lesson Type Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#1C2921]">
                  {t.typeLabel}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      type: "VIDEO" as LessonType,
                      label: t.typeVideo,
                      desc: t.typeVideoDesc,
                      icon: Video,
                    },
                    {
                      type: "TEXT" as LessonType,
                      label: t.typeText,
                      desc: t.typeTextDesc,
                      icon: FileText,
                    },
                    {
                      type: "HYBRID" as LessonType,
                      label: t.typeHybrid,
                      desc: t.typeHybridDesc,
                      icon: Layers,
                    },
                    {
                      type: "RESOURCE_ONLY" as LessonType,
                      label: t.typeResource,
                      desc: t.typeResourceDesc,
                      icon: Download,
                    },
                  ].map((item) => {
                    const isSelected = lessonType === item.type;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        disabled={!isEditable}
                        onClick={() => {
                          setLessonType(item.type);
                          markDirty();
                        }}
                        className={`p-3.5 rounded-2xl border text-start transition-all ${
                          isSelected
                            ? "border-[#0A5F42] bg-[#EAF2E7] ring-2 ring-[#0A5F42]/20 shadow-xs"
                            : "border-[#DCE6D8] bg-white hover:border-[#BFD1BA]"
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <Icon
                            className={`w-4 h-4 ${
                              isSelected ? "text-[#0A5F42]" : "text-[#718779]"
                            }`}
                          />
                          <span
                            className={`text-xs font-bold ${
                              isSelected ? "text-[#0A5F42]" : "text-[#1C2921]"
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#718779] line-clamp-2 leading-relaxed">
                          {item.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Access Flags: Free Preview & Published */}
              <div className="p-4 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFreePreview}
                    disabled={!isEditable}
                    onChange={(e) => {
                      setIsFreePreview(e.target.checked);
                      markDirty();
                    }}
                    className="mt-1 w-4 h-4 rounded text-[#0A5F42] focus:ring-[#0A5F42] border-[#DCE6D8]"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#1C2921] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      {t.isFreePreviewLabel}
                    </span>
                    <p className="text-[11px] text-[#718779] leading-tight">
                      {t.isFreePreviewDesc}
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    disabled={!isEditable}
                    onChange={(e) => {
                      setIsPublished(e.target.checked);
                      markDirty();
                    }}
                    className="mt-1 w-4 h-4 rounded text-[#0A5F42] focus:ring-[#0A5F42] border-[#DCE6D8]"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#1C2921] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {t.isPublishedLabel}
                    </span>
                    <p className="text-[11px] text-[#718779] leading-tight">
                      {t.isPublishedDesc}
                    </p>
                  </div>
                </label>
              </div>

              {/* 3. Trilingual Titles */}
              <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] space-y-4">
                <h3 className="text-xs sm:text-sm font-bold text-[#1C2921] border-b border-[#DCE6D8] pb-2">
                  {t.titlesSection}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Urdu Title */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#1C2921]">
                      {t.titleUrLabel}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={titleUr}
                      disabled={!isEditable}
                      placeholder={t.titleUrPlaceholder}
                      onChange={(e) => {
                        setTitleUr(e.target.value);
                        markDirty();
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] font-urdu text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                    />
                  </div>

                  {/* Arabic Title */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#1C2921]">
                      {t.titleArLabel}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={titleAr}
                      disabled={!isEditable}
                      placeholder={t.titleArPlaceholder}
                      onChange={(e) => {
                        setTitleAr(e.target.value);
                        markDirty();
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] font-arabic text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                    />
                  </div>

                  {/* English Title */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#1C2921]">
                      {t.titleEnLabel}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={titleEn}
                      disabled={!isEditable}
                      placeholder={t.titleEnPlaceholder}
                      onChange={(e) => {
                        setTitleEn(e.target.value);
                        markDirty();
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] font-english text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Video Configuration Section (for VIDEO and HYBRID) */}
              {showVideoConfig && (
                <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] space-y-4">
                  <div className="border-b border-[#DCE6D8] pb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#0A5F42]" />
                      <h3 className="text-xs sm:text-sm font-bold text-[#1C2921]">
                        {t.tabVideo}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {/* Video Provider */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.videoProviderLabel}
                      </label>
                      <select
                        value={videoProvider}
                        disabled={!isEditable}
                        onChange={(e) => {
                          const val = e.target.value as VideoProvider;
                          setVideoProvider(val);
                          markDirty();
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-xs sm:text-sm text-[#1C2921] bg-white focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                      >
                        <option value="bunny">{t.providerBunny}</option>
                        <option value="cloudflare">{t.providerCloudflare}</option>
                        <option value="youtube">{t.providerYoutube}</option>
                        <option value="mock">{t.providerMock}</option>
                      </select>
                    </div>

                    {/* Video ID */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.videoIdLabel}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={videoId}
                        disabled={!isEditable}
                        placeholder={t.videoIdPlaceholder}
                        onChange={(e) => {
                          setVideoId(e.target.value);
                          markDirty();
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] font-mono text-xs sm:text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                      />
                    </div>

                    {/* Duration Minutes & Seconds */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.durationLabel}
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            min="0"
                            value={durationMinutes}
                            disabled={!isEditable}
                            placeholder="0"
                            onChange={(e) => {
                              setDurationMinutes(e.target.value);
                              markDirty();
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-center text-xs font-mono text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                          />
                          <span className="absolute inset-y-0 end-2 flex items-center text-[10px] text-[#718779] pointer-events-none">
                            {t.durationMinutes}
                          </span>
                        </div>
                        <span className="text-[#718779] font-bold">:</span>
                        <div className="relative flex-1">
                          <input
                            type="number"
                            min="0"
                            max="59"
                            value={durationSeconds}
                            disabled={!isEditable}
                            placeholder="0"
                            onChange={(e) => {
                              setDurationSeconds(e.target.value);
                              markDirty();
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DCE6D8] text-center text-xs font-mono text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50"
                          />
                          <span className="absolute inset-y-0 end-2 flex items-center text-[10px] text-[#718779] pointer-events-none">
                            {t.durationSeconds}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* YouTube Free-Preview Warning Banner */}
                  {videoProvider === "youtube" && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                      <Info className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                      <div className="space-y-1">
                        <p className="leading-relaxed">{t.youtubeRestrictionNotice}</p>
                        {!isFreePreview && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsFreePreview(true);
                              markDirty();
                            }}
                            className="text-[11px] font-bold text-amber-800 underline hover:text-amber-950"
                          >
                            + {t.isFreePreviewLabel} فعال کریں
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. Written Content Section (for TEXT, HYBRID, RESOURCE_ONLY) */}
              {showContentConfig && (
                <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] space-y-4">
                  <div className="border-b border-[#DCE6D8] pb-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#0A5F42]" />
                      <h3 className="text-xs sm:text-sm font-bold text-[#1C2921]">
                        {t.contentSection}
                      </h3>
                    </div>

                    {/* Language Switcher Tabs */}
                    <div className="flex items-center gap-1 bg-[#F6F9F5] p-1 rounded-xl border border-[#DCE6D8]">
                      <button
                        type="button"
                        onClick={() => setActiveLangTab("ur")}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          activeLangTab === "ur"
                            ? "bg-white text-[#0A5F42] shadow-xs"
                            : "text-[#718779] hover:text-[#1C2921]"
                        }`}
                      >
                        {t.tabUrdu}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLangTab("ar")}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          activeLangTab === "ar"
                            ? "bg-white text-[#0A5F42] shadow-xs"
                            : "text-[#718779] hover:text-[#1C2921]"
                        }`}
                      >
                        {t.tabArabic}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLangTab("en")}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          activeLangTab === "en"
                            ? "bg-white text-[#0A5F42] shadow-xs"
                            : "text-[#718779] hover:text-[#1C2921]"
                        }`}
                      >
                        {t.tabEnglish}
                      </button>
                    </div>
                  </div>

                  {/* Urdu Content */}
                  {activeLangTab === "ur" && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.contentUrLabel}
                      </label>
                      <textarea
                        rows={7}
                        dir="rtl"
                        value={contentUr}
                        disabled={!isEditable}
                        placeholder={t.contentPlaceholder}
                        onChange={(e) => {
                          setContentUr(e.target.value);
                          markDirty();
                        }}
                        className="w-full p-4 rounded-xl border border-[#DCE6D8] font-urdu text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50 leading-relaxed"
                      />
                    </div>
                  )}

                  {/* Arabic Content */}
                  {activeLangTab === "ar" && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.contentArLabel}
                      </label>
                      <textarea
                        rows={7}
                        dir="rtl"
                        value={contentAr}
                        disabled={!isEditable}
                        placeholder={t.contentPlaceholder}
                        onChange={(e) => {
                          setContentAr(e.target.value);
                          markDirty();
                        }}
                        className="w-full p-4 rounded-xl border border-[#DCE6D8] font-arabic text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50 leading-relaxed"
                      />
                    </div>
                  )}

                  {/* English Content */}
                  {activeLangTab === "en" && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1C2921]">
                        {t.contentEnLabel}
                      </label>
                      <textarea
                        rows={7}
                        dir="ltr"
                        value={contentEn}
                        disabled={!isEditable}
                        placeholder={t.contentPlaceholder}
                        onChange={(e) => {
                          setContentEn(e.target.value);
                          markDirty();
                        }}
                        className="w-full p-4 rounded-xl border border-[#DCE6D8] font-english text-sm text-[#1C2921] focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] disabled:bg-gray-50 leading-relaxed"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 6. Informational Notice for RESOURCE_ONLY Lessons */}
              {lessonType === "RESOURCE_ONLY" && (
                <div className="p-4 rounded-2xl bg-[#EAF2E7] border border-[#DCE6D8] text-[#0A5F42] text-xs flex items-start gap-3">
                  <Download className="w-5 h-5 shrink-0 mt-0.5 text-[#0A5F42]" />
                  <div className="space-y-1">
                    <span className="font-bold">{t.resourceNoticeTitle}</span>
                    <p className="text-[#4A5E52] leading-relaxed">
                      {t.resourceNoticeBody}
                    </p>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Modal Footer / Action Bar */}
        <div className="p-4 sm:p-5 bg-[#F6F9F5] border-t border-[#DCE6D8] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleRequestClose}
            className="px-5 py-2.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:text-[#1C2921] hover:bg-gray-50 transition-colors"
          >
            {t.closeBtn}
          </button>

          {isEditable && (
            <button
              type="submit"
              form="lesson-editor-form"
              disabled={isSubmitting || isLoadingDetail}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.savingBtn}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.saveBtn}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
