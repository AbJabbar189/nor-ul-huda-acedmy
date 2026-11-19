"use client";

import React, { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { apiFetch, ApiError } from "../../../../../../lib/api-client";
import { useAuth } from "../../../../../../lib/auth-context";
import { Locale } from "../../../../../../lib/types";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Lock,
  Unlock,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Globe,
  Layers,
  MessageSquare,
  ExternalLink,
  ShieldAlert,
  Info,
  Send,
} from "lucide-react";
import CurriculumBuilder, {
  ModuleSummary,
} from "../../../../../../components/curriculum/CurriculumBuilder";

interface TranslationData {
  language_code: string;
  title: string;
  short_description?: string | null;
  full_description?: string | null;
}

interface CourseDetail {
  id: string;
  slug: string;
  status: string;
  is_published: boolean;
  is_draft: boolean;
  review_status: string;
  review_feedback: string | null;
  reviewed_by_id: string | null;
  reviewed_at: string | null;
  unlock_mode: string;
  level: string;
  price_pkr: number | null;
  discount_price_pkr: number | null;
  duration_weeks: number | null;
  category_id: string | null;
  instructor_id: string | null;
  translations: TranslationData[];
  modules: ModuleSummary[];
}

export default function CourseInformationEditorPage({
  params,
}: {
  params: Promise<{ locale: string; courseId: string }>;
}) {
  const { locale: localeStr, courseId } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const isRtl = locale === "ur" || locale === "ar";

  // Data State
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Active section tab: curriculum vs info
  const [activeSection, setActiveSection] = useState<"curriculum" | "info">("curriculum");

  // Form Fields State
  const [level, setLevel] = useState<string>("Foundational");
  const [unlockMode, setUnlockMode] = useState<string>("FLEXIBLE");
  const [durationWeeks, setDurationWeeks] = useState<string>("8");
  const [pricePkr, setPricePkr] = useState<string>("");
  const [discountPricePkr, setDiscountPricePkr] = useState<string>("");

  // Translations State by language
  const [activeTab, setActiveTab] = useState<"ur" | "ar" | "en">(
    locale === "en" ? "en" : locale === "ar" ? "ar" : "ur"
  );
  const [translations, setTranslations] = useState<{
    ur: { title: string; short_description: string; full_description: string };
    ar: { title: string; short_description: string; full_description: string };
    en: { title: string; short_description: string; full_description: string };
  }>({
    ur: { title: "", short_description: "", full_description: "" },
    ar: { title: "", short_description: "", full_description: "" },
    en: { title: "", short_description: "", full_description: "" },
  });

  // Saving & Feedback State
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // User Auth & Submit for Review State
  const { user } = useAuth();
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);
  const [submitReviewError, setSubmitReviewError] = useState<string | null>(null);
  const [submitReviewSuccess, setSubmitReviewSuccess] = useState<string | null>(null);

  const t = {
    ur: {
      backToDashboard: "واپس پورٹل ڈیش بورڈ",
      pageTitle: "کورس معلومات اور تدوین",
      pageSubtitle: "کورس کی بنیادی ترتیبات اور کثیر لسانی عنوانات و وضاحتی مواد کو مرتب کریں۔",
      badgeDraft: "مسودہ تدوین",
      badgeLocked: "ترمیم مقفل ہے",
      lockedPendingMsg: "یہ کورس فی الوقت انتظامی جائزہ کے لیے جمع کروایا جا چکا ہے۔ جائزے کے دوران معلومات میں ترمیم مقفل رہے گی۔ اگر مزید ترمیم درکار ہو تو جائزہ مکمل ہونے کا انتظار فرمائیں۔",
      lockedPublishedMsg: "یہ کورس منظور شدہ یا شائع شدہ حالت میں ہے۔ شائع شدہ کورس کے عنوان و ترتیبات میں براہ راست تبدیلی ممکن نہیں ہے۔",
      lockedGeneralMsg: "کورس کی موجودہ حالت میں استاد کے لیے تدوین مقفل ہے۔",
      feedbackTitle: "انتظامی جائزے کے نوٹس (تبدیلیاں درکار ہیں):",
      feedbackNotice: "برائے مہربانی جائزہ کار کی ہدایات کے مطابق کورس کی معلومات میں ضروری ترامیم کر کے محفوظ فرمائیں۔",
      sectionMetadata: "کورس ترتیبات و فیس",
      sectionTranslations: "کثیر لسانی وضاحتی مواد",
      levelLabel: "تدریسی سطح",
      levelFoundational: "بنیادی (Foundational)",
      levelIntermediate: "متوسط (Intermediate)",
      levelAdvanced: "اعلیٰ (Advanced)",
      unlockModeLabel: "تدریسی تسلسل کا نظام (Unlock Mode)",
      unlockFlexible: "لچکدار رسائی (طالب علم کسی بھی سبق کا مطالعہ کر سکتا ہے)",
      unlockSequential: "مرحلہ وار رسائی (اسباق بالترتیب مکمل کرنا لازمی ہیں)",
      durationLabel: "تخمینی مدت (ہفتوں میں)",
      priceLabel: "فیس (پاکستانی روپے PKR)",
      discountPriceLabel: "رعایتی فیس (پاکستانی روپے PKR)",
      freeNotice: "اگر کورس بلا معاوضہ ہے تو قیمت خالی یا صفر چھوڑ دیں۔",
      tabUrdu: "اردو (Urdu)",
      tabArabic: "العربية (Arabic)",
      tabEnglish: "English",
      titleLabel: "کورس کا عنوان",
      shortDescLabel: "مختصر تعارف (خلاصہ)",
      fullDescLabel: "مکمل نصابی تفصیلات و وضاحت",
      saveBtn: "تبدیلیاں محفوظ کریں",
      savingBtn: "محفوظ کیا جا رہا ہے...",
      saveSuccessMsg: "کورس کی معلومات اور کثیر لسانی ترتیبات کامیابی سے محفوظ ہو گئیں۔",
      tabCurriculum: "نصاب ساز (ماڈیولز اور اسباق)",
      tabCourseInfo: "کورس معلومات و ترتیبات",
      curriculumNoticeTitle: "نصاب و اسباق کی تعمیر (Curriculum Builder):",
      curriculumNoticeBody: "ماڈیولز، اسباق، ویڈیوز اور تدریسی مواد کی تفصیلی تدوین مرحلہ 6.4.3 میں فعال ہوگی۔ فی الوقت آپ کورس کی عمومی معلومات اور تعارف مرتب کر سکتے ہیں۔",
      publicPreview: "عوامی پیش نظارہ",
      loading: "کورس کی معلومات لوڈ ہو رہی ہیں...",
      fetchErrorDefault: "کورس کی تفصیلات حاصل نہ ہو سکیں یا رسائی کی اجازت نہیں ہے۔",
      networkError: "نیٹ ورک کنکشن میں خرابی۔ براہ کرم دوبارہ کوشش فرمائیں۔",
      saveErrorDefault: "کورس کی تبدیلیاں محفوظ کرنے میں ناکامی۔",
      statusPrefix: "حیثیت:",
      reviewPrefix: "جائزہ:",
      idPrefix: "شناختی نمبر:",
      submitForReviewBtn: "جائزہ کے لیے جمع کروائیں",
      submitModalTitle: "کورس کو تعلیمی و انتظامی جائزے کے لیے جمع کروائیں؟",
      submitModalBody: "جائزہ کے لیے جمع کروانے کے بعد کورس اکیڈمک انتظامیہ کے جائزے کے سپرد کر دیا جائے گا اور جب تک جائزہ کار ترامیم تجویز نہ کرے، کورس اور نصاب میں مزید ترمیم مقفل رہے گی۔ کیا آپ جمع کروانا چاہتے ہیں؟",
      submitModalConfirmBtn: "ہاں، جائزہ کے لیے جمع کروائیں",
      submitModalCancelBtn: "منسوخ کریں",
      submittingReview: "جائزہ کے لیے جمع ہو رہا ہے...",
      submitSuccessMsg: "کورس کامیابی کے ساتھ انتظامی جائزے کے لیے جمع کروا دیا گیا۔ اب کورس مقفل ہے۔",
      submitErrorDefault: "کورس جائزے کے لیے جمع کروانے میں ناکامی۔",
    },
    ar: {
      backToDashboard: "العودة إلى لوحة المدرس",
      pageTitle: "بيانات ومعلومات الدورة",
      pageSubtitle: "إدارة الإعدادات الأساسية والمحتوى التعريفي متعدد اللغات للدورة.",
      badgeDraft: "تعديل المسودة",
      badgeLocked: "التعديل مقفل",
      lockedPendingMsg: "هذه الدورة قيد المراجعة الأكاديمية حالياً. التعديل مقفل مؤقتاً أثناء فترة المراجعة.",
      lockedPublishedMsg: "هذه الدورة معتمدة أو منشورة. لا يمكن تعديل بيانات الدورة المنشورة مباشرة.",
      lockedGeneralMsg: "التعديل مقفل في الحالة الحالية للدورة.",
      feedbackTitle: "ملاحظات المراجعة الأكاديمية (مطلوب تعديلات):",
      feedbackNotice: "يرجى مراجعة ملاحظات المراجع أدناه وتعديل البيانات وحفظها.",
      sectionMetadata: "إعدادات الدورة والرسوم",
      sectionTranslations: "المحتوى التعريفي متعدد اللغات",
      levelLabel: "المستوى الأكاديمي",
      levelFoundational: "تأسيسي (Foundational)",
      levelIntermediate: "متوسط (Intermediate)",
      levelAdvanced: "متقدم (Advanced)",
      unlockModeLabel: "نظام فتح الدروس (Unlock Mode)",
      unlockFlexible: "وصول مرن (حرية التنقل بين الدروس)",
      unlockSequential: "تسلسلي (إكمال الدروس بالترتيب)",
      durationLabel: "المدة التقديرية (بالأسابيع)",
      priceLabel: "الرسوم (بالروبية الباكستانية PKR)",
      discountPriceLabel: "الرسوم المخفضة (PKR)",
      freeNotice: "اترك الحقل فارغاً أو صفراً إذا كانت الدورة مجانية.",
      tabUrdu: "الأردية (Urdu)",
      tabArabic: "العربية (Arabic)",
      tabEnglish: "الإنجليزية (English)",
      titleLabel: "عنوان الدورة",
      shortDescLabel: "نبذة مختصرة",
      fullDescLabel: "الوصف التفصيلي والمنهج",
      saveBtn: "حفظ التغييرات",
      savingBtn: "جارٍ الحفظ...",
      saveSuccessMsg: "تم حفظ بيانات الدورة والترجمات بنجاح.",
      tabCurriculum: "بناء المنهج (الوحدات والدروس)",
      tabCourseInfo: "بيانات وإعدادات الدورة",
      curriculumNoticeTitle: "بناء المنهج والدروس (Curriculum Builder):",
      curriculumNoticeBody: "ستتاح إضافة الوحدات والدروس والمواد المرئية في المرحلة 6.4.3. يمكنك حالياً إدارة البيانات العامة.",
      publicPreview: "المعاينة العامة",
      loading: "جارٍ تحميل بيانات الدورة...",
      fetchErrorDefault: "تعذر تحميل بيانات الدورة أو تم رفض الوصول.",
      networkError: "خطأ في اتصال الشبكة. يرجى المحاولة مرة أخرى.",
      saveErrorDefault: "فشل حفظ تغييرات الدورة.",
      statusPrefix: "الحالة:",
      reviewPrefix: "المراجعة:",
      idPrefix: "المعرّف:",
      submitForReviewBtn: "إرسال للمراجعة الأكاديمية",
      submitModalTitle: "تأكيد إرسال الدورة للمراجعة الأكاديمية؟",
      submitModalBody: "عند إرسال الدورة، سيتم تحويلها إلى الإدارة الأكاديمية للمراجعة والاعتماد، وسيتم قفل التعديل مؤقتاً حتى يطلب المراجع أي تعديلات. هل ترغب في المتابعة؟",
      submitModalConfirmBtn: "نعم، إرسال للمراجعة",
      submitModalCancelBtn: "إلغاء",
      submittingReview: "جارٍ الإرسال للمراجعة...",
      submitSuccessMsg: "تم إرسال الدورة بنجاح للمراجعة الأكاديمية. التعديل مقفل حالياً.",
      submitErrorDefault: "فشل إرسال الدورة للمراجعة الأكاديمية.",
    },
    en: {
      backToDashboard: "Back to Teacher Portal",
      pageTitle: "Course Information & Settings",
      pageSubtitle: "Manage course settings, pricing, and multi-language syllabus content.",
      badgeDraft: "Draft Editing",
      badgeLocked: "Editing Locked",
      lockedPendingMsg: "This course has been submitted for administrative review. Editing is locked while under review.",
      lockedPublishedMsg: "This course is approved or published. Direct modifications to published courses are locked.",
      lockedGeneralMsg: "Editing is locked in the course's current state.",
      feedbackTitle: "Reviewer Feedback (Changes Requested):",
      feedbackNotice: "Please address the academic reviewer's feedback below, update the course details, and save your changes.",
      sectionMetadata: "Course Settings & Pricing",
      sectionTranslations: "Multi-language Content",
      levelLabel: "Course Level",
      levelFoundational: "Foundational",
      levelIntermediate: "Intermediate",
      levelAdvanced: "Advanced",
      unlockModeLabel: "Lesson Unlocking Mode",
      unlockFlexible: "Flexible Access (Free progression)",
      unlockSequential: "Sequential Access (Must complete in order)",
      durationLabel: "Estimated Duration (weeks)",
      priceLabel: "Price (PKR)",
      discountPriceLabel: "Discount Price (PKR)",
      freeNotice: "Leave empty or 0 if course is free.",
      tabUrdu: "Urdu (اردو)",
      tabArabic: "Arabic (العربية)",
      tabEnglish: "English",
      titleLabel: "Course Title",
      shortDescLabel: "Short Overview / Teaser",
      fullDescLabel: "Full Syllabus Description",
      saveBtn: "Save Changes",
      savingBtn: "Saving Changes...",
      saveSuccessMsg: "Course settings and translations successfully saved.",
      tabCurriculum: "Curriculum & Lessons",
      tabCourseInfo: "Course Info & Settings",
      curriculumNoticeTitle: "Curriculum & Lesson Builder:",
      curriculumNoticeBody: "Authoring modules, lessons, and multimedia belongs to Stage 6.4.3. You can manage core metadata and descriptions here.",
      publicPreview: "Public Preview",
      loading: "Loading course information...",
      fetchErrorDefault: "Course not found or access denied.",
      networkError: "Network connection error. Please try again.",
      saveErrorDefault: "Failed to save course changes.",
      statusPrefix: "Status:",
      reviewPrefix: "Review:",
      idPrefix: "ID:",
      submitForReviewBtn: "Submit for Review",
      submitModalTitle: "Submit Course for Academic Review?",
      submitModalBody: "Submitting this course sends it to the Academic Administration for formal review and locks course and curriculum modifications until changes are requested. Do you want to proceed?",
      submitModalConfirmBtn: "Yes, Submit for Review",
      submitModalCancelBtn: "Cancel",
      submittingReview: "Submitting for review...",
      submitSuccessMsg: "Course successfully submitted for academic review. Editing is now locked.",
      submitErrorDefault: "Failed to submit course for review.",
    },
  }[locale];

  // Fetch Course Details
  const fetchCourse = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = await apiFetch<CourseDetail>(`/api/v1/lms/admin/courses/${courseId}`);
      setCourse(data);

      // Populate metadata state
      setLevel(data.level || "Foundational");
      setUnlockMode(data.unlock_mode || "FLEXIBLE");
      setDurationWeeks(data.duration_weeks ? String(data.duration_weeks) : "");
      setPricePkr(data.price_pkr !== null && data.price_pkr !== undefined ? String(data.price_pkr) : "");
      setDiscountPricePkr(
        data.discount_price_pkr !== null && data.discount_price_pkr !== undefined
          ? String(data.discount_price_pkr)
          : ""
      );

      // Populate translations
      const trState = {
        ur: { title: "", short_description: "", full_description: "" },
        ar: { title: "", short_description: "", full_description: "" },
        en: { title: "", short_description: "", full_description: "" },
      };

      for (const t of data.translations || []) {
        if (t.language_code === "ur" || t.language_code === "ar" || t.language_code === "en") {
          trState[t.language_code] = {
            title: t.title || "",
            short_description: t.short_description || "",
            full_description: t.full_description || "",
          };
        }
      }
      setTranslations(trState);
    } catch (err: any) {
      setFetchError(err?.message || t.fetchErrorDefault);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, t.fetchErrorDefault]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  // Strict Teacher Editing Rule:
  // Teachers may edit only courses satisfying BOTH conditions:
  // 1. course.status == "DRAFT"
  // 2. course.review_status in ("DRAFT", "CHANGES_REQUESTED")
  const isEditable = Boolean(
    course &&
      course.status === "DRAFT" &&
      (course.review_status === "DRAFT" || course.review_status === "CHANGES_REQUESTED")
  );

  // Ownership Guard: Only the assigned teacher (or administrative staff) can submit for review
  const isOwner = Boolean(
    course &&
      (!course.instructor_id ||
        (user && user.id === course.instructor_id) ||
        user?.roles?.includes("ADMIN") ||
        user?.roles?.includes("SUPER_ADMIN") ||
        user?.roles?.includes("ACADEMIC_MANAGER"))
  );

  const canSubmitForReview = isEditable && isOwner;

  // Submit for Review Handler
  const handleSubmitForReview = async () => {
    if (isSubmittingReview || !canSubmitForReview) return;

    setIsSubmittingReview(true);
    setSubmitReviewError(null);
    try {
      await apiFetch(`/api/v1/lms/admin/courses/${courseId}/submit-review`, {
        method: "POST",
      });
      setSubmitReviewSuccess(t.submitSuccessMsg);
      setShowSubmitModal(false);
      await fetchCourse();
    } catch (err: any) {
      setSubmitReviewError(err?.detail || err?.message || t.submitErrorDefault);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleTranslationChange = (
    lang: "ur" | "ar" | "en",
    field: "title" | "short_description" | "full_description",
    val: string
  ) => {
    setTranslations((prev) => ({
      ...prev,
      [lang]: {
        ...prev[lang],
        [field]: val,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable || !course) return;

    setSaveSuccess(null);
    setSaveError(null);
    setIsSaving(true);

    try {
      // Step 1: Update metadata via PUT /api/v1/lms/admin/courses/{id}
      const durInt = durationWeeks ? parseInt(durationWeeks, 10) : null;
      const priceNum = pricePkr ? parseFloat(pricePkr) : null;
      const discNum = discountPricePkr ? parseFloat(discountPricePkr) : null;

      const metadataPayload: Record<string, any> = {
        level,
        unlock_mode: unlockMode,
        duration_weeks: durInt,
        price_pkr: priceNum,
        discount_price_pkr: discNum,
      };

      await apiFetch(`/api/v1/lms/admin/courses/${course.id}`, {
        method: "PUT",
        body: JSON.stringify(metadataPayload),
      });

      // Step 2: Update translations for languages that have a title
      const langs: ("ur" | "ar" | "en")[] = ["ur", "ar", "en"];
      const translationUpdates = langs
        .filter((l) => translations[l].title.trim().length > 0)
        .map((l) =>
          apiFetch(`/api/v1/lms/admin/courses/${course.id}/translations`, {
            method: "POST",
            body: JSON.stringify({
              language_code: l,
              title: translations[l].title.trim(),
              short_description: translations[l].short_description.trim() || null,
              full_description: translations[l].full_description.trim() || null,
            }),
          })
        );

      if (translationUpdates.length > 0) {
        await Promise.all(translationUpdates);
      }

      setSaveSuccess(t.saveSuccessMsg);
      // Re-fetch to reflect saved state
      await fetchCourse();
    } catch (err: any) {
      if (err instanceof ApiError) {
        setSaveError(err.message || t.saveErrorDefault);
      } else {
        setSaveError(t.networkError);
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-16 rounded-3xl bg-white border border-[#DCE6D8] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin" />
        <p className="text-xs text-[#4A5E52]">{t.loading}</p>
      </div>
    );
  }

  if (fetchError || !course) {
    return (
      <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
        <Link
          href={`/${locale}/portal/teacher`}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.backToDashboard}</span>
        </Link>
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{fetchError || t.fetchErrorDefault}</span>
        </div>
      </div>
    );
  }

  // Active translation display
  const activeTitle = translations[activeTab].title;
  const activeShortDesc = translations[activeTab].short_description;
  const activeFullDesc = translations[activeTab].full_description;

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={`/${locale}/portal/teacher`}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.backToDashboard}</span>
        </Link>
        <Link
          href={`/${locale}/courses/${course.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-xs font-semibold text-[#0A5F42] hover:bg-[#F6F9F5] transition-colors"
        >
          <span>{t.publicPreview}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#074631] to-[#0A5F42] text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold backdrop-blur-xs ${
                isEditable ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"
              }`}
            >
              {isEditable ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              <span>{isEditable ? t.badgeDraft : t.badgeLocked}</span>
            </span>
            <span className="text-xs text-white/70 font-mono" dir="ltr">
              /{course.slug}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {translations[locale]?.title || translations.en?.title || course.slug}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
            {t.pageSubtitle}
          </p>
        </div>

        {/* Submit for Review Action Button */}
        {canSubmitForReview && (
          <button
            type="button"
            onClick={() => {
              setSubmitReviewError(null);
              setShowSubmitModal(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white text-[#0A5F42] hover:bg-[#F6F9F5] text-xs sm:text-sm font-bold shadow-md transition-all hover:scale-102 active:scale-98 shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{t.submitForReviewBtn}</span>
          </button>
        )}
      </div>

      {/* Submit for Review Success Alert */}
      {submitReviewSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 shadow-xs">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{submitReviewSuccess}</span>
        </div>
      )}

      {/* Locked Alert Banner (if editing disabled) */}
      {!isEditable && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-3.5 shadow-xs">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-amber-950">
              {course.review_status === "PENDING_REVIEW"
                ? t.lockedPendingMsg
                : course.status === "PUBLISHED" || course.review_status === "APPROVED"
                ? t.lockedPublishedMsg
                : t.lockedGeneralMsg}
            </div>
            <p className="text-[11px] text-amber-800">
              {t.statusPrefix} <span className="font-semibold">{course.status}</span> | {t.reviewPrefix}{" "}
              <span className="font-semibold">{course.review_status}</span>
            </p>
          </div>
        </div>
      )}

      {/* Reviewer Feedback Box (if changes requested) */}
      {course.review_status === "CHANGES_REQUESTED" && course.review_feedback && (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm space-y-2 shadow-xs">
          <div className="flex items-center gap-2 font-bold text-rose-950 text-sm">
            <MessageSquare className="w-4 h-4 text-rose-700" />
            <span>{t.feedbackTitle}</span>
          </div>
          <p className="bg-white/80 p-3.5 rounded-xl border border-rose-200 whitespace-pre-wrap font-sans text-rose-900 leading-relaxed">
            {course.review_feedback}
          </p>
          <p className="text-[11px] text-rose-800 font-medium">
            {t.feedbackNotice}
          </p>
        </div>
      )}

      {/* Section Tabs: Curriculum Builder vs Course Info */}
      <div className="flex items-center gap-2 border-b border-[#DCE6D8] pb-2">
        <button
          type="button"
          onClick={() => setActiveSection("curriculum")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSection === "curriculum"
              ? "bg-[#0A5F42] text-white shadow-xs"
              : "text-[#718779] hover:text-[#1C2921] hover:bg-[#EAF2E7]"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t.tabCurriculum}</span>
          {course.modules && course.modules.length > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                activeSection === "curriculum"
                  ? "bg-white/20 text-white"
                  : "bg-[#EAF2E7] text-[#0A5F42]"
              }`}
            >
              {course.modules.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSection("info")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSection === "info"
              ? "bg-[#0A5F42] text-white shadow-xs"
              : "text-[#718779] hover:text-[#1C2921] hover:bg-[#EAF2E7]"
          }`}
        >
          <Info className="w-4 h-4" />
          <span>{t.tabCourseInfo}</span>
        </button>
      </div>

      {activeSection === "curriculum" ? (
        <CurriculumBuilder
          courseId={course.id}
          modules={course.modules || []}
          isEditable={isEditable}
          locale={locale}
          onRefresh={fetchCourse}
          courseStatus={course.status}
          courseReviewStatus={course.review_status}
        />
      ) : (
        <>
          {/* Save Notifications */}
          {saveSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span>{saveSuccess}</span>
            </div>
          )}
          {saveError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Main Editor Form */}
          <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Course Settings & Pricing */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
          <div className="border-b border-[#DCE6D8] pb-4 flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.sectionMetadata}
            </h2>
            <span className="text-xs text-[#718779] font-mono" dir="ltr">
              {t.idPrefix} {course.id.slice(0, 8)}...
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {/* Level */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.levelLabel}
              </label>
              <select
                disabled={!isEditable}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] bg-white disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              >
                <option value="Foundational">{t.levelFoundational}</option>
                <option value="Intermediate">{t.levelIntermediate}</option>
                <option value="Advanced">{t.levelAdvanced}</option>
              </select>
            </div>

            {/* Unlock Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.unlockModeLabel}
              </label>
              <select
                disabled={!isEditable}
                value={unlockMode}
                onChange={(e) => setUnlockMode(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] bg-white disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              >
                <option value="FLEXIBLE">{t.unlockFlexible}</option>
                <option value="SEQUENTIAL">{t.unlockSequential}</option>
              </select>
            </div>

            {/* Duration Weeks */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.durationLabel}
              </label>
              <input
                disabled={!isEditable}
                type="number"
                min="1"
                max="52"
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
            </div>

            {/* Regular Price PKR */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.priceLabel}
              </label>
              <input
                disabled={!isEditable}
                type="number"
                min="0"
                step="50"
                value={pricePkr}
                onChange={(e) => setPricePkr(e.target.value)}
                placeholder="0"
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
              <p className="text-[10px] text-[#718779]">{t.freeNotice}</p>
            </div>

            {/* Discount Price PKR */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.discountPriceLabel}
              </label>
              <input
                disabled={!isEditable}
                type="number"
                min="0"
                step="50"
                value={discountPricePkr}
                onChange={(e) => setDiscountPricePkr(e.target.value)}
                placeholder="0"
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Multi-language Translations Tabs */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
          <div className="border-b border-[#DCE6D8] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.sectionTranslations}
            </h2>

            {/* Language Switcher Tabs */}
            <div className="inline-flex rounded-xl bg-[#F6F9F5] p-1 border border-[#DCE6D8]">
              <button
                type="button"
                onClick={() => setActiveTab("ur")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "ur"
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "text-[#4A5E52] hover:text-[#0A5F42]"
                }`}
              >
                {t.tabUrdu}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("ar")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "ar"
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "text-[#4A5E52] hover:text-[#0A5F42]"
                }`}
              >
                {t.tabArabic}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("en")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "en"
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "text-[#4A5E52] hover:text-[#0A5F42]"
                }`}
              >
                {t.tabEnglish}
              </button>
            </div>
          </div>

          {/* Active Tab Form Content */}
          <div className="space-y-4" dir={activeTab === "en" ? "ltr" : "rtl"}>
            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#0A5F42]" />
                <span>{t.titleLabel} ({activeTab.toUpperCase()})</span>
              </label>
              <input
                disabled={!isEditable}
                type="text"
                value={activeTitle}
                onChange={(e) => handleTranslationChange(activeTab, "title", e.target.value)}
                placeholder={
                  activeTab === "ur"
                    ? "مثال: تجوید القرآن برائے مبتدئین"
                    : activeTab === "ar"
                    ? "مثال: أساسيات التجويد للمبتدئين"
                    : "e.g. Tajweed Fundamentals for Beginners"
                }
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              />
            </div>

            {/* Short Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.shortDescLabel} ({activeTab.toUpperCase()})
              </label>
              <textarea
                disabled={!isEditable}
                rows={2}
                value={activeShortDesc}
                onChange={(e) => handleTranslationChange(activeTab, "short_description", e.target.value)}
                placeholder={
                  activeTab === "ur"
                    ? "مختصر دو یا تین سطری تعارف جو کورس کارڈز پر ظاہر ہوگا۔"
                    : activeTab === "ar"
                    ? "نبذة موجزة تظهر على بطاقات الدورات الدراسية."
                    : "A short 2-3 line summary displayed on course cards."
                }
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              />
            </div>

            {/* Full Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.fullDescLabel} ({activeTab.toUpperCase()})
              </label>
              <textarea
                disabled={!isEditable}
                rows={6}
                value={activeFullDesc}
                onChange={(e) => handleTranslationChange(activeTab, "full_description", e.target.value)}
                placeholder={
                  activeTab === "ur"
                    ? "کورس کے تدریسی مقاصد، اہداف، اور نصابی جائزہ کی مفصل وضاحت۔"
                    : activeTab === "ar"
                    ? "الوصف التفصيلي لأهداف الدورة والمنهج الدراسي والنتائج المرجوة."
                    : "Comprehensive syllabus description, objectives, and prerequisites."
                }
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              />
            </div>
          </div>
        </div>

        {/* Save Bar */}
        {isEditable && (
          <div className="flex items-center justify-end gap-4 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.savingBtn}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{t.saveBtn}</span>
                </>
              )}
            </button>
          </div>
        )}
      </form>
    </>
  )}

  {/* Submit for Review Confirmation Modal */}
  {showSubmitModal && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-review-modal-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !isSubmittingReview) {
          setShowSubmitModal(false);
        }
      }}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-6 space-y-5"
        dir={isRtl ? "rtl" : "ltr"}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42] shrink-0">
            <Send className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 id="submit-review-modal-title" className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.submitModalTitle}
            </h3>
            <p className="text-xs text-[#4A5E52] leading-relaxed">
              {t.submitModalBody}
            </p>
          </div>
        </div>

        {/* Course summary badge box */}
        <div className="p-3.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] space-y-1 text-xs">
          <div className="flex items-center justify-between text-[#1C2921] font-semibold">
            <span>{translations[locale]?.title || translations.en?.title || course.slug}</span>
            <span className="font-mono text-[11px] text-gray-500">/{course.slug}</span>
          </div>
          <div className="text-[11px] text-[#4A5E52] flex items-center gap-3">
            <span>{t.statusPrefix} {course.status}</span>
            <span>•</span>
            <span>{t.reviewPrefix} {course.review_status}</span>
          </div>
        </div>

        {/* Validation Error Feedback */}
        {submitReviewError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
            <span className="leading-relaxed">{submitReviewError}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DCE6D8]">
          <button
            type="button"
            onClick={() => setShowSubmitModal(false)}
            disabled={isSubmittingReview}
            className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {t.submitModalCancelBtn}
          </button>
          <button
            type="button"
            onClick={handleSubmitForReview}
            disabled={isSubmittingReview}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSubmittingReview ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.submittingReview}</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>{t.submitModalConfirmBtn}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )}
</div>
  );
}
