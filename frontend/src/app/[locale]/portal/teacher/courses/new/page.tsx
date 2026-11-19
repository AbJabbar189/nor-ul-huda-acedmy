"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "../../../../../../lib/api-client";
import { Locale } from "../../../../../../lib/types";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  Info,
  Wand2,
} from "lucide-react";

export default function CreateCoursePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const router = useRouter();
  const isRtl = locale === "ur" || locale === "ar";

  // Form State
  const [slug, setSlug] = useState("");
  const [level, setLevel] = useState<string>("Foundational");
  const [unlockMode, setUnlockMode] = useState<string>("FLEXIBLE");
  const [durationWeeks, setDurationWeeks] = useState<string>("8");
  const [titleUr, setTitleUr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);

  const t = {
    ur: {
      backToDashboard: "واپس پورٹل ڈیش بورڈ",
      pageTitle: "نیا تدریسی کورس مسودہ تشکیل دیں",
      pageSubtitle: "کورس کی بنیادی ترتیبات اور عنوانات درج کریں۔ کورس مسودہ تشکیل پانے کے بعد مزید تفصیلات مرتب کی جا سکتی ہیں۔",
      badge: "استاد کی کورس تصنیف",
      sectionBasic: "بنیادی ترتیبات",
      sectionTitles: "ابتدائی عنوانات (کثیر لسانی)",
      slugLabel: "کورس یو آر ایل سلیگ (Slug)",
      slugHelp: "صرف چھوٹے انگریزی حروف، اعداد، اور ہائفن (-) استعمال کریں۔ جیسے: tajweed-rules-1",
      slugGenerate: "انگریزی عنوان سے خودکار بنائیں",
      slugInvalid: "سلیگ درست نہیں ہے۔ صرف چھوٹے انگریزی حروف، اعداد اور ہائفن استعمال کریں۔",
      levelLabel: "تدریسی سطح (Level)",
      levelFoundational: "بنیادی (Foundational)",
      levelIntermediate: "متوسط (Intermediate)",
      levelAdvanced: "اعلیٰ (Advanced)",
      unlockModeLabel: "تدریسی تسلسل کا نظام (Unlock Mode)",
      unlockFlexible: "لچکدار رسائی (طالب علم آزادانہ اسباق دیکھ سکتا ہے)",
      unlockSequential: "مرحلہ وار رسائی (طالب علم پر ترتیب وار مکمل کرنا لازم ہے)",
      durationLabel: "تخمینی مدت (ہفتوں میں)",
      titleUrLabel: "کورس کا اردو عنوان",
      titleUrPlaceholder: "مثال: تجوید القرآن برائے مبتدئین",
      titleEnLabel: "کورس کا انگریزی عنوان",
      titleEnPlaceholder: "مثال: Tajweed Fundamentals for Beginners",
      titleArLabel: "کورس کا عربی عنوان (اختیاری)",
      titleArPlaceholder: "مثال: أساسيات التجويد للمبتدئين",
      submitButton: "کورس مسودہ تشکیل دیں اور جاری رکھیں",
      submitting: "کورس مسودہ محفوظ کیا جا رہا ہے...",
      noticeBox: "کورس ابتدائی طور پر 'مسودہ' (Draft) حالت میں بنے گا جس پر آپ نصاب و اسباق شامل کر سکیں گے۔ انتظامی منظوری کے بعد ہی کورس طلبہ کے لیے شائع کیا جا سکے گا۔",
      slugRequired: "کورس سلیگ درج کرنا لازمی ہے۔",
      durationMinError: "کورس کی مدت کم از کم 1 ہفتہ ہونی چاہیے۔",
      networkError: "نیٹ ورک کنکشن میں خرابی۔ براہ کرم دوبارہ کوشش فرمائیں۔",
      createError: "کورس مسودہ تشکیل دینے میں ناکامی۔",
    },
    ar: {
      backToDashboard: "العودة إلى لوحة المدرس",
      pageTitle: "إنشاء مسودة دورة جديدة",
      pageSubtitle: "حدد الإعدادات الأساسية والعناوين الأولية للدورة. يمكنك إضافة المزيد من التفاصيل لاحقاً.",
      badge: "تأليف الدورة",
      sectionBasic: "الإعدادات الأساسية",
      sectionTitles: "العناوين المبدئية (متعدد اللغات)",
      slugLabel: "معرف الرابط (Slug)",
      slugHelp: "استخدم أحرفاً إنجليزية صغيرة وأرقاماً وشرطات فقط (-). مثال: tajweed-rules-1",
      slugGenerate: "توليد من العنوان الإنجليزي",
      slugInvalid: "المعرف غير صحيح. استخدم أحرفاً إنجليزية صغيرة وأرقاماً وشرطات فقط.",
      levelLabel: "المستوى الأكاديمي",
      levelFoundational: "تأسيسي (Foundational)",
      levelIntermediate: "متوسط (Intermediate)",
      levelAdvanced: "متقدم (Advanced)",
      unlockModeLabel: "نظام فتح الدروس (Unlock Mode)",
      unlockFlexible: "وصول مرن (يمكن للطالب فتح أي درس)",
      unlockSequential: "تسلسلي (يجب إكمال الدروس بالترتيب)",
      durationLabel: "المدة التقديرية (بالأسابيع)",
      titleUrLabel: "عنوان الدورة بالأردية",
      titleUrPlaceholder: "مثال: تجوید القرآن برائے مبتدئین",
      titleEnLabel: "عنوان الدورة بالإنجليزية",
      titleEnPlaceholder: "Example: Tajweed Fundamentals for Beginners",
      titleArLabel: "عنوان الدورة بالعربية (اختياري)",
      titleArPlaceholder: "مثال: أساسيات التجويد للمبتدئين",
      submitButton: "إنشاء مسودة الدورة والمتابعة",
      submitting: "جارٍ إنشاء مسودة الدورة...",
      noticeBox: "سيتم إنشاء الدورة بحالة 'مسودة' (Draft) لتتمكن من إضافة المنهج والدروس. لا يتم النشر للطلاب إلا بعد المراجعة والاعتماد الأكاديمي.",
      slugRequired: "معرف الرابط (Slug) مطلوب.",
      durationMinError: "يجب أن تكون مدة الدورة أسبوعاً واحداً على الأقل.",
      networkError: "خطأ في اتصال الشبكة. يرجى المحاولة مرة أخرى.",
      createError: "فشل إنشاء مسودة الدورة.",
    },
    en: {
      backToDashboard: "Back to Teacher Portal",
      pageTitle: "Create New Course Draft",
      pageSubtitle: "Configure basic settings and initial localized titles. You can edit full details after creation.",
      badge: "Teacher Course Authoring",
      sectionBasic: "Basic Settings",
      sectionTitles: "Initial Localized Titles",
      slugLabel: "Course URL Slug",
      slugHelp: "Use lowercase letters, numbers, and hyphens (-) only. E.g., tajweed-rules-1",
      slugGenerate: "Generate from English Title",
      slugInvalid: "Invalid slug format. Use lowercase letters, numbers, and hyphens only.",
      levelLabel: "Course Level",
      levelFoundational: "Foundational",
      levelIntermediate: "Intermediate",
      levelAdvanced: "Advanced",
      unlockModeLabel: "Lesson Unlocking Mode",
      unlockFlexible: "Flexible (Learners can access lessons freely)",
      unlockSequential: "Sequential (Learners must complete lessons in order)",
      durationLabel: "Estimated Duration (weeks)",
      titleUrLabel: "Urdu Course Title",
      titleUrPlaceholder: "e.g. تجوید القرآن برائے مبتدئین",
      titleEnLabel: "English Course Title",
      titleEnPlaceholder: "e.g. Tajweed Fundamentals for Beginners",
      titleArLabel: "Arabic Course Title (optional)",
      titleArPlaceholder: "e.g. أساسيات التجويد للمبتدئين",
      submitButton: "Create Course Draft & Continue",
      submitting: "Creating Course Draft...",
      noticeBox: "The course will be created in 'Draft' status so you can author modules and lessons. It requires academic review approval before publication.",
      slugRequired: "Course slug is required.",
      durationMinError: "Duration must be at least 1 week.",
      networkError: "Network connection error. Please try again.",
      createError: "Failed to create course.",
    },
  }[locale];

  // Helper to validate slug
  const validateSlug = (val: string): boolean => {
    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    return slugRegex.test(val);
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setSlug(raw);
    if (raw && !validateSlug(raw)) {
      setSlugError(t.slugInvalid);
    } else {
      setSlugError(null);
    }
  };

  const generateSlugFromTitle = () => {
    if (!titleEn) return;
    const generated = titleEn
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(generated);
    if (generated && !validateSlug(generated)) {
      setSlugError(t.slugInvalid);
    } else {
      setSlugError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) {
      setError(t.slugRequired);
      return;
    }

    if (!validateSlug(cleanSlug)) {
      setError(t.slugInvalid);
      return;
    }

    const durationInt = parseInt(durationWeeks, 10);
    if (durationWeeks && (isNaN(durationInt) || durationInt < 1)) {
      setError(t.durationMinError);
      return;
    }

    setIsSubmitting(true);

    try {
      // Step 1: Create Course via POST /api/v1/lms/admin/courses
      const coursePayload: Record<string, any> = {
        slug: cleanSlug,
        level,
        unlock_mode: unlockMode,
        duration_weeks: durationInt || 8,
      };

      const newCourse = await apiFetch<{ id: string; slug: string }>("/api/v1/lms/admin/courses", {
        method: "POST",
        body: JSON.stringify(coursePayload),
      });

      const courseId = newCourse.id;

      // Step 2: Save initial translations if provided
      const translationPromises = [];

      if (titleUr.trim()) {
        translationPromises.push(
          apiFetch(`/api/v1/lms/admin/courses/${courseId}/translations`, {
            method: "POST",
            body: JSON.stringify({
              language_code: "ur",
              title: titleUr.trim(),
            }),
          }).catch((err) => {
            console.error("Failed to save Urdu title:", err);
          })
        );
      }

      if (titleEn.trim()) {
        translationPromises.push(
          apiFetch(`/api/v1/lms/admin/courses/${courseId}/translations`, {
            method: "POST",
            body: JSON.stringify({
              language_code: "en",
              title: titleEn.trim(),
            }),
          }).catch((err) => {
            console.error("Failed to save English title:", err);
          })
        );
      }

      if (titleAr.trim()) {
        translationPromises.push(
          apiFetch(`/api/v1/lms/admin/courses/${courseId}/translations`, {
            method: "POST",
            body: JSON.stringify({
              language_code: "ar",
              title: titleAr.trim(),
            }),
          }).catch((err) => {
            console.error("Failed to save Arabic title:", err);
          })
        );
      }

      if (translationPromises.length > 0) {
        await Promise.all(translationPromises);
      }

      // Step 3: Redirect to course editor
      router.push(`/${locale}/portal/teacher/courses/${courseId}`);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setError(err.message || t.createError);
      } else {
        setError(t.networkError);
      }
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Top Breadcrumb & Navigation */}
      <div>
        <Link
          href={`/${locale}/portal/teacher`}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.backToDashboard}</span>
        </Link>
      </div>

      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-[#074631] to-[#0A5F42] text-white shadow-md space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
          <span>{t.badge}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {t.pageTitle}
        </h1>
        <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
          {t.pageSubtitle}
        </p>
      </div>

      {/* Info Notice Box */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF2E7] border border-[#DCE6D8] text-[#0A5F42] text-xs sm:text-sm flex items-start gap-3">
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{t.noticeBox}</p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Course Creation Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Basic Settings */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
          <div className="border-b border-[#DCE6D8] pb-4">
            <h2 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.sectionBasic}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Slug */}
            <div className="md:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#1C2921]">
                  {t.slugLabel} <span className="text-red-500">*</span>
                </label>
                {titleEn && (
                  <button
                    type="button"
                    onClick={generateSlugFromTitle}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A5F42] hover:underline"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>{t.slugGenerate}</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                value={slug}
                onChange={handleSlugChange}
                placeholder="tajweed-rules-1"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] font-mono focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
              <p className="text-[11px] text-[#718779]">{t.slugHelp}</p>
              {slugError && <p className="text-xs text-red-600 font-semibold">{slugError}</p>}
            </div>

            {/* Level */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.levelLabel} <span className="text-red-500">*</span>
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
              >
                <option value="Foundational">{t.levelFoundational}</option>
                <option value="Intermediate">{t.levelIntermediate}</option>
                <option value="Advanced">{t.levelAdvanced}</option>
              </select>
            </div>

            {/* Unlock Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.unlockModeLabel} <span className="text-red-500">*</span>
              </label>
              <select
                value={unlockMode}
                onChange={(e) => setUnlockMode(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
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
                type="number"
                min="1"
                max="52"
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Initial Titles */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#DCE6D8] shadow-xs space-y-6">
          <div className="border-b border-[#DCE6D8] pb-4">
            <h2 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.sectionTitles}
            </h2>
          </div>

          <div className="space-y-4">
            {/* Urdu Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.titleUrLabel}
              </label>
              <input
                type="text"
                value={titleUr}
                onChange={(e) => setTitleUr(e.target.value)}
                placeholder={t.titleUrPlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="rtl"
              />
            </div>

            {/* English Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.titleEnLabel}
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder={t.titleEnPlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="ltr"
              />
            </div>

            {/* Arabic Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C2921]">
                {t.titleArLabel}
              </label>
              <input
                type="text"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder={t.titleArPlaceholder}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                dir="rtl"
              />
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-4 pt-2">
          <Link
            href={`/${locale}/portal/teacher`}
            className="px-5 py-2.5 rounded-xl border border-[#DCE6D8] text-xs sm:text-sm font-semibold text-[#4A5E52] hover:bg-[#F6F9F5] transition-colors"
          >
            {locale === "ur" ? "منسوخ کریں" : locale === "ar" ? "إلغاء" : "Cancel"}
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || !!slugError}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.submitting}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.submitButton}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
