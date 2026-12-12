"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Dictionary,
  Locale,
  LmsCourseDetailPublic,
  LmsModuleOutlinePublic,
  LmsLessonOutlinePublic,
} from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { apiFetch } from "../../lib/api-client";
import { Breadcrumbs } from "../ui/Breadcrumbs";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { CourseEnrollmentCTA } from "./CourseEnrollmentCTA";
import {
  Clock,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Send,
  ArrowRight,
  ArrowLeft,
  Video,
  FileText,
  Layers,
  Paperclip,
  Lock,
  Sparkles,
  ChevronDown,
  RotateCcw,
  User,
  PlayCircle,
} from "lucide-react";

interface CourseDetailViewProps {
  slug: string;
  locale: Locale;
  dict: Dictionary;
}

export const CourseDetailView: React.FC<CourseDetailViewProps> = ({
  slug,
  locale,
  dict,
}) => {
  const t = dict.courseDetailPage;
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const [course, setCourse] = useState<LmsCourseDetailPublic | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState<boolean>(false);
  const [openModuleIds, setOpenModuleIds] = useState<string[]>([]);

  const requestIdRef = useRef(0);

  const fetchCourse = useCallback(async () => {
    const currentReqId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    setIsNotFound(false);

    try {
      const data = await apiFetch<LmsCourseDetailPublic>(
        `/api/v1/lms/courses/${encodeURIComponent(slug)}?locale=${locale}`
      );

      if (currentReqId !== requestIdRef.current) return;

      setCourse(data);
      if (typeof document !== "undefined") {
        const dynamicTitle =
          (locale === "ur" && data.title_ur) ||
          (locale === "ar" && data.title_ar) ||
          (locale === "en" && data.title_en) ||
          data.title ||
          data.title_ur ||
          data.title_en ||
          data.title_ar ||
          data.slug;
        document.title = `${dynamicTitle} | ${dict.site.academyName}`;
      }
      // Open first module by default if available
      if (data.modules && data.modules.length > 0) {
        setOpenModuleIds([data.modules[0].id]);
      }
    } catch (err: any) {
      if (currentReqId !== requestIdRef.current) return;
      if (err.status === 404) {
        const staticCourse = dict.coursesSection?.courses?.find((c) => c.slug === slug);
        if (staticCourse) {
          const fallbackModules = (staticCourse.syllabusModules || []).map((mod, mIdx) => ({
            id: `${staticCourse.id}-mod-${mod.moduleNumber || mIdx + 1}`,
            order_index: mIdx + 1,
            title: mod.title,
            lessons: (mod.topics || []).map((topic, lIdx) => ({
              id: `${staticCourse.id}-mod-${mIdx + 1}-les-${lIdx + 1}`,
              order_index: lIdx + 1,
              title: topic,
              lesson_type: "VIDEO" as const,
              duration_seconds: 1800,
              is_free_preview: mIdx === 0 && lIdx === 0,
            })),
          }));
          const totalLessons = fallbackModules.reduce((acc, m) => acc + m.lessons.length, 0);
          const fallbackCourse: LmsCourseDetailPublic = {
            id: staticCourse.id,
            slug: staticCourse.slug,
            title: staticCourse.title,
            title_ur: staticCourse.title,
            title_ar: staticCourse.title,
            title_en: staticCourse.title,
            short_description: staticCourse.description,
            full_description: staticCourse.description,
            highlights: staticCourse.highlights || staticCourse.learningOutcomes || [],
            category: {
              id: staticCourse.id,
              slug: staticCourse.id,
              title: staticCourse.category,
              title_ur: staticCourse.category,
              title_ar: staticCourse.category,
              title_en: staticCourse.category,
            },
            level: "Foundational",
            duration_weeks: 12,
            price_pkr: 0,
            currency: "PKR",
            instructor_name:
              locale === "ur"
                ? "استاذ جھاد نعیم ھادی و اساتذہ نور الہدیٰ"
                : locale === "ar"
                ? "الأستاذ جهاد نعيم هادي وهيئة التدريس"
                : "Ustadh Jihad Naeem Hadi & Faculty",
            unlock_mode: "FREE",
            total_modules: fallbackModules.length,
            total_lessons: totalLessons,
            has_free_preview: true,
            available_locales: ["ur", "ar", "en"],
            modules: fallbackModules,
          };
          setCourse(fallbackCourse);
          if (fallbackModules.length > 0) {
            setOpenModuleIds([fallbackModules[0].id]);
          }
          if (typeof document !== "undefined") {
            document.title = `${staticCourse.title} | ${dict.site.academyName}`;
          }
        } else {
          setIsNotFound(true);
        }
      } else {
        setError(
          err.detail ||
            t.errorDesc ||
            (locale === "ur"
              ? "سرور سے رابطہ قائم نہیں ہو سکا۔ برائے مہربانی دوبارہ کوشش کریں۔"
              : locale === "ar"
              ? "تعذر الاتصال بالخادم. يرجى إعادة المحاولة."
              : "Unable to load course. Please try again.")
        );
      }
    } finally {
      if (currentReqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [slug, locale, t.errorDesc]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const toggleModule = (modId: string) => {
    setOpenModuleIds((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
    );
  };

  const handleExpandAll = () => {
    if (course && course.modules) {
      setOpenModuleIds(course.modules.map((m) => m.id));
    }
  };

  const handleCollapseAll = () => {
    setOpenModuleIds([]);
  };

  // Duration formatter helper (seconds -> formatted string)
  const formatLessonDuration = (seconds: number): string => {
    if (!seconds || seconds <= 0) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) {
      return `${secs}s`;
    }
    return secs > 0 ? `${mins}m ${secs}s` : `${mins} min`;
  };

  // Lesson type icon selector
  const getLessonTypeIcon = (type: string) => {
    switch (type?.toUpperCase()) {
      case "VIDEO":
        return <Video className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "TEXT":
        return <FileText className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "HYBRID":
        return <Layers className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      case "RESOURCE_ONLY":
        return <Paperclip className="w-4 h-4 text-[#0A5F42] shrink-0" />;
      default:
        return <PlayCircle className="w-4 h-4 text-[#0A5F42] shrink-0" />;
    }
  };

  // Localized Course Title resolver
  const getCourseTitle = (c: LmsCourseDetailPublic): string => {
    if (locale === "ur" && c.title_ur) return c.title_ur;
    if (locale === "ar" && c.title_ar) return c.title_ar;
    if (locale === "en" && c.title_en) return c.title_en;
    if (c.title) return c.title;
    return c.title_ur || c.title_en || c.title_ar || c.slug;
  };

  // Localized Module Title resolver
  const getModuleTitle = (m: LmsModuleOutlinePublic): string => {
    if (locale === "ur" && m.title_ur) return m.title_ur;
    if (locale === "ar" && m.title_ar) return m.title_ar;
    if (locale === "en" && m.title_en) return m.title_en;
    if (m.title) return m.title;
    return m.title_ur || m.title_en || m.title_ar || `Module ${m.order_index}`;
  };

  // Localized Lesson Title resolver
  const getLessonTitle = (l: LmsLessonOutlinePublic): string => {
    if (locale === "ur" && l.title_ur) return l.title_ur;
    if (locale === "ar" && l.title_ar) return l.title_ar;
    if (locale === "en" && l.title_en) return l.title_en;
    if (l.title) return l.title;
    return l.title_ur || l.title_en || l.title_ar || `Lesson ${l.order_index}`;
  };

  // Localized Category Title resolver
  const getCategoryTitle = (c: LmsCourseDetailPublic): string => {
    if (!c.category) return "";
    if (locale === "ur") return c.category.title_ur || c.category.title || c.category.slug;
    if (locale === "ar") return c.category.title_ar || c.category.title || c.category.slug;
    return c.category.title_en || c.category.title || c.category.slug;
  };

  // Localized Level label resolver
  const getLevelLabel = (lvl: string): string => {
    const l = lvl?.toLowerCase();
    if (l === "foundational" || l === "beginner") {
      return locale === "ur" ? "ابتدائی (Foundational)" : locale === "ar" ? "تأسيسي" : "Foundational";
    }
    if (l === "intermediate") {
      return locale === "ur" ? "متوسط (Intermediate)" : locale === "ar" ? "متوسط" : "Intermediate";
    }
    if (l === "advanced") {
      return locale === "ur" ? "اعلیٰ (Advanced)" : locale === "ar" ? "متقدم" : "Advanced";
    }
    return lvl;
  };

  // =========================================================================
  // Loading State Skeleton
  // =========================================================================
  if (isLoading) {
    return (
      <div className="py-8 sm:py-12 bg-[#F7FAF5]" data-testid="course-detail-loading">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-pulse">
          {/* Breadcrumb Skeleton */}
          <div className="h-4 w-48 bg-[#EAF2E7] rounded-sm" />

          {/* Header Skeleton */}
          <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-10 shadow-xs space-y-4">
            <div className="flex gap-2">
              <div className="h-6 w-24 bg-[#EAF2E7] rounded-md" />
              <div className="h-6 w-20 bg-[#EAF2E7] rounded-md" />
            </div>
            <div className="h-10 w-2/3 bg-[#EAF2E7] rounded-md" />
            <div className="h-5 w-full bg-[#F7FAF5] rounded-sm" />
            <div className="h-5 w-4/5 bg-[#F7FAF5] rounded-sm" />
            <div className="h-12 w-full bg-[#EAF2E7]/50 rounded-xl" />
          </div>

          {/* Columns Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 h-48" />
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 h-72" />
            </div>
            <div className="lg:col-span-1">
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 h-80" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // Course Not Found (404) State
  // =========================================================================
  if (isNotFound) {
    return (
      <div className="py-16 sm:py-24 bg-[#F7FAF5]" data-testid="course-detail-not-found">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto mb-5 shadow-xs">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0A5F42] mb-3">
            {t.courseNotFoundTitle ||
              (locale === "ur"
                ? "کورس دستیاب نہیں ہے"
                : locale === "ar"
                ? "الدورة غير متوفرة"
                : "Course Not Found")}
          </h1>
          <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed mb-8">
            {t.courseNotFoundDesc ||
              (locale === "ur"
                ? "مطلوبہ کورس موجود نہیں ہے یا ابھی شائع نہیں ہوا ہے۔"
                : locale === "ar"
                ? "الدورة المطلوبة غير موجودة أو لم يتم نشرها بعد."
                : "The requested course does not exist or has not been published yet.")}
          </p>
          <Link
            href={`/${locale}/courses`}
            data-testid="not-found-back-link"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0A5F42] text-white font-bold text-sm hover:bg-[#008102] transition-colors shadow-xs"
          >
            <ArrowIcon className="w-4 h-4" />
            <span>{t.backToCourses}</span>
          </Link>
        </div>
      </div>
    );
  }

  // =========================================================================
  // API Error State with Retry
  // =========================================================================
  if (error || !course) {
    return (
      <div className="py-16 sm:py-24 bg-[#F7FAF5]" data-testid="course-detail-error">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-5 shadow-xs">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-red-900 mb-3">
            {t.errorTitle ||
              (locale === "ur"
                ? "کورس لوڈ کرنے میں خرابی"
                : locale === "ar"
                ? "خطأ في تحميل تفاصيل الدورة"
                : "Unable to Load Course")}
          </h2>
          <p className="text-sm text-[#4A5E52] leading-relaxed mb-6">
            {error || t.errorDesc}
          </p>
          <div className="flex items-center justify-center gap-4">
            <Button
              variant="primary"
              size="md"
              onClick={fetchCourse}
              data-testid="error-retry-btn"
              className="bg-[#0A5F42] text-white"
            >
              <RotateCcw className="w-4 h-4 me-2" />
              <span>{t.retryBtn || "Retry"}</span>
            </Button>
            <Link
              href={`/${locale}/courses`}
              className="text-sm font-semibold text-[#0A5F42] hover:underline"
            >
              {t.backToCourses}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // Loaded Dynamic Course Data
  // =========================================================================
  const courseTitle = getCourseTitle(course);
  const categoryTitle = getCategoryTitle(course);
  const isFree = course.price_pkr === 0 || course.price_pkr == null;
  const hasDiscount =
    course.discount_price_pkr != null &&
    course.price_pkr != null &&
    course.discount_price_pkr < course.price_pkr;

  const sortedModules = [...(course.modules || [])].sort(
    (a, b) => a.order_index - b.order_index
  );

  const whatsappHref = siteConfig.whatsappNumber
    ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%20Inquiry%20about%20${encodeURIComponent(
        courseTitle
      )}`
    : `/${locale}/contact?course=${course.id}&type=PRE_REGISTRATION`;

  // Schema.org Course JSON-LD
  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: courseTitle,
    description: course.short_description || course.full_description || "",
    provider: {
      "@type": "EducationalOrganization",
      name: dict.site.academyName,
      sameAs: "https://noorulhuda.academy",
    },
    educationalCredentialAwarded: "Certificate of Completion",
    inLanguage: locale === "ur" ? "ur" : locale === "ar" ? "ar" : "en",
  };

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]" data-testid="course-detail-view">
      {/* Schema.org Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={locale}
          homeLabel={dict.nav.home}
          items={[
            { label: dict.nav.courses, href: `/${locale}/courses` },
            { label: courseTitle },
          ]}
        />

        {/* Course Header Banner */}
        <div className="mt-4 rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-10 mb-10 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {categoryTitle && (
              <Badge variant="olive" size="md" data-testid="course-category-badge">
                {categoryTitle}
              </Badge>
            )}
            <Badge variant="brand" size="md" data-testid="course-level-badge">
              {getLevelLabel(course.level)}
            </Badge>
            {course.has_free_preview && (
              <span
                data-testid="course-free-preview-badge"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/40"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#68912B]" />
                <span>{t.freePreviewBadge || "Free Preview Available"}</span>
              </span>
            )}
          </div>

          <h1
            data-testid="course-title"
            className="text-2xl sm:text-4xl font-bold text-[#0A5F42] tracking-tight mb-4 leading-snug"
          >
            {courseTitle}
          </h1>

          {course.short_description && (
            <p
              data-testid="course-short-description"
              className="text-base sm:text-lg text-[#4A5E52] leading-relaxed max-w-3xl mb-6"
            >
              {course.short_description}
            </p>
          )}

          {/* Metadata Highlights Bar */}
          <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-[#DCE6D8] text-xs sm:text-sm text-[#4A5E52]">
            {course.instructor_name && (
              <div className="flex items-center gap-2" data-testid="course-instructor">
                <User className="w-4 h-4 text-[#68912B]" />
                <span className="font-semibold text-[#1C2921]">
                  {course.instructor_name}
                </span>
              </div>
            )}
            {course.duration_weeks != null && course.duration_weeks > 0 && (
              <div className="flex items-center gap-1.5" data-testid="course-duration">
                <Clock className="w-4 h-4 text-[#68912B]" />
                <span>
                  {course.duration_weeks} {t.durationWeeks || "weeks"}
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5" data-testid="course-modules-count">
              <BookOpen className="w-4 h-4 text-[#68912B]" />
              <span>
                {course.total_modules} {t.modulesCount || "modules"}
              </span>
            </div>
            <div className="flex items-center gap-1.5" data-testid="course-lessons-count">
              <PlayCircle className="w-4 h-4 text-[#68912B]" />
              <span>
                {course.total_lessons} {t.lessonsCount || "lessons"}
              </span>
            </div>
          </div>

          {/* Draft Notice Banner */}
          <div className="mt-6 p-3.5 rounded-xl bg-[#EAF2E7] border border-[#68912B]/30 flex items-start sm:items-center gap-3 text-xs sm:text-sm text-[#0A5F42] max-w-3xl">
            <AlertCircle className="w-5 h-5 text-[#68912B] shrink-0 mt-0.5 sm:mt-0" />
            <p className="font-medium leading-relaxed">{t.draftNotice}</p>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Column (2 Cols) */}
          <div className="lg:col-span-2 space-y-10">
            {/* Full Course Description / Overview */}
            {(course.full_description || course.short_description) && (
              <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
                <h2 className="text-xl font-bold text-[#0A5F42] mb-4">
                  {t.overviewTitle ||
                    (locale === "ur"
                      ? "کورس کا تفصیلی تعارف"
                      : locale === "ar"
                      ? "نظرة عامة على الدورة"
                      : "Course Overview")}
                </h2>
                <div
                  data-testid="course-full-description"
                  className="text-sm sm:text-base text-[#4A5E52] leading-relaxed whitespace-pre-line space-y-4"
                >
                  {course.full_description || course.short_description}
                </div>
              </div>
            )}

            {/* Course Highlights (if provided by API) */}
            {course.highlights && course.highlights.length > 0 && (
              <div
                data-testid="course-highlights-section"
                className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs"
              >
                <h2 className="text-xl font-bold text-[#0A5F42] mb-4">
                  {t.highlightsTitle ||
                    (locale === "ur"
                      ? "اہم خصوصیات و امتیازات"
                      : locale === "ar"
                      ? "أبرز مميزات الدورة"
                      : "Key Highlights")}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {course.highlights.map((hl, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-sm text-[#1C2921]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#008102] shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Dynamic Curriculum / Course Outline */}
            <div
              data-testid="course-curriculum-section"
              className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-[#0A5F42] mb-1">
                    {t.curriculumTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4A5E52]">
                    {t.curriculumNotice}
                  </p>
                </div>

                {sortedModules.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExpandAll}
                      data-testid="expand-all-btn"
                      className="text-xs font-semibold text-[#0A5F42] hover:underline px-2.5 py-1 rounded-md bg-[#F7FAF5] border border-[#DCE6D8]"
                    >
                      {t.expandAll || "Expand All"}
                    </button>
                    <button
                      type="button"
                      onClick={handleCollapseAll}
                      data-testid="collapse-all-btn"
                      className="text-xs font-semibold text-[#4A5E52] hover:underline px-2.5 py-1 rounded-md bg-[#F7FAF5] border border-[#DCE6D8]"
                    >
                      {t.collapseAll || "Collapse All"}
                    </button>
                  </div>
                )}
              </div>

              {/* Empty Curriculum Notice */}
              {sortedModules.length === 0 ? (
                <div
                  data-testid="empty-curriculum-notice"
                  className="p-8 text-center rounded-xl bg-[#F7FAF5] border border-[#DCE6D8]"
                >
                  <BookOpen className="w-8 h-8 text-[#68912B] mx-auto mb-2 opacity-80" />
                  <h3 className="font-bold text-[#0A5F42] text-sm mb-1">
                    {t.emptyCurriculumTitle || "Curriculum Outline Coming Soon"}
                  </h3>
                  <p className="text-xs text-[#4A5E52]">
                    {t.emptyCurriculumDesc ||
                      "Modules and lessons for this course are currently being finalized by academic staff."}
                  </p>
                </div>
              ) : (
                /* Accordion Modules */
                <div className="space-y-4" data-testid="curriculum-accordion">
                  {sortedModules.map((module) => {
                    const isOpen = openModuleIds.includes(module.id);
                    const moduleTitle = getModuleTitle(module);
                    const sortedLessons = [...(module.lessons || [])].sort(
                      (a, b) => a.order_index - b.order_index
                    );

                    return (
                      <div
                        key={module.id}
                        data-testid={`module-${module.order_index}`}
                        className="rounded-xl border border-[#DCE6D8] bg-white shadow-xs overflow-hidden transition-all duration-200"
                      >
                        <button
                          type="button"
                          onClick={() => toggleModule(module.id)}
                          aria-expanded={isOpen}
                          data-testid={`module-toggle-${module.order_index}`}
                          className="w-full flex items-center justify-between p-4 sm:p-5 text-start hover:bg-[#F7FAF5] transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-9 h-9 rounded-lg bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center font-bold text-sm shrink-0">
                              {module.order_index}
                            </div>
                            <div>
                              <span className="text-xs font-semibold text-[#68912B] uppercase tracking-wider block mb-0.5">
                                {t.moduleBadge || "Module"} {module.order_index}
                              </span>
                              <h3 className="font-bold text-base text-[#1C2921]">
                                {moduleTitle}
                              </h3>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs font-medium text-[#4A5E52] hidden sm:inline">
                              {sortedLessons.length} {t.lessonsCount || "lessons"}
                            </span>
                            <ChevronDown
                              className={`w-5 h-5 text-[#4A5E52] transition-transform duration-200 shrink-0 ${
                                isOpen ? "rotate-180 text-[#0A5F42]" : ""
                              }`}
                            />
                          </div>
                        </button>

                        {/* Lesson Items in Module */}
                        {isOpen && (
                          <div
                            data-testid={`module-lessons-${module.order_index}`}
                            className="px-4 sm:px-6 pb-4 pt-1 border-t border-[#DCE6D8]/60 bg-[#F7FAF5]/40"
                          >
                            {sortedLessons.length === 0 ? (
                              <p className="py-3 text-xs text-[#738A7C] italic">
                                {locale === "ur"
                                  ? "اس ماڈیول میں اسباق جلد شامل کیے جائیں گے۔"
                                  : "Lessons will be added to this module soon."}
                              </p>
                            ) : (
                              <div className="divide-y divide-[#DCE6D8]/50">
                                {sortedLessons.map((lesson) => {
                                  const lessonTitle = getLessonTitle(lesson);
                                  const durationStr = formatLessonDuration(
                                    lesson.duration_seconds
                                  );

                                  return (
                                    <div
                                      key={lesson.id}
                                      data-testid={`lesson-${lesson.order_index}`}
                                      className="py-3 flex items-center justify-between gap-3 text-sm"
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-6 text-center text-xs font-semibold text-[#738A7C] shrink-0">
                                          {module.order_index}.{lesson.order_index}
                                        </div>
                                        <div className="p-1.5 rounded-md bg-[#EAF2E7]/80 shrink-0">
                                          {getLessonTypeIcon(lesson.lesson_type)}
                                        </div>
                                        <span className="font-medium text-[#1C2921] truncate">
                                          {lessonTitle}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        {durationStr && (
                                          <span className="text-xs text-[#738A7C] flex items-center gap-1">
                                            <Clock className="w-3 h-3 text-[#738A7C]" />
                                            <span>{durationStr}</span>
                                          </span>
                                        )}

                                        {lesson.is_free_preview ? (
                                          <span
                                            data-testid="lesson-free-preview-badge"
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/40"
                                          >
                                            <Sparkles className="w-3 h-3 text-[#68912B]" />
                                            <span>{t.freePreviewBadge || "Free Preview"}</span>
                                          </span>
                                        ) : (
                                          <span
                                            title="Enrolled access only"
                                            className="p-1 text-[#738A7C]"
                                          >
                                            <Lock className="w-3.5 h-3.5" />
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Prerequisites */}
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-[#0A5F42] mb-2">
                {t.prerequisitesTitle}
              </h2>
              <p className="text-sm text-[#4A5E52] leading-relaxed">
                {t.prerequisitesPending}
              </p>
            </div>
          </div>

          {/* Sidebar CTA Column */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-xs sticky top-28 space-y-6">
              {/* Pricing Box */}
              <div
                data-testid="course-pricing-box"
                className="p-4 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] space-y-1"
              >
                <span className="text-xs font-semibold text-[#4A5E52] block">
                  {t.tuition || (locale === "ur" ? "ٹیوشن فیس" : locale === "ar" ? "الرسوم" : "Tuition Fee")}
                </span>
                {isFree ? (
                  <span
                    data-testid="detail-price-free"
                    className="inline-block px-3 py-1 rounded-md bg-[#0A5F42] text-white text-sm font-bold uppercase tracking-wider"
                  >
                    {t.freeBadge || "Free"}
                  </span>
                ) : hasDiscount ? (
                  <div className="flex items-baseline gap-2" data-testid="detail-price-discount">
                    <span className="line-through text-xs text-gray-400">
                      PKR {course.price_pkr?.toLocaleString()}
                    </span>
                    <span className="text-2xl font-black text-[#0A5F42]">
                      PKR {course.discount_price_pkr?.toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <span
                    data-testid="detail-price-regular"
                    className="text-2xl font-black text-[#0A5F42]"
                  >
                    PKR {course.price_pkr?.toLocaleString()}
                  </span>
                )}
              </div>

              <h3 className="text-lg font-bold text-[#0A5F42]">
                {t.admissionsNotice}
              </h3>

              <div className="space-y-3">
                <CourseEnrollmentCTA
                  course={course}
                  locale={locale}
                  dict={dict}
                />

                <Button
                  variant="whatsapp"
                  size="lg"
                  href={whatsappHref}
                  data-testid="whatsapp-inquire-btn"
                  external={Boolean(siteConfig.whatsappNumber)}
                  icon={<MessageCircle className="w-4 h-4" />}
                  className="w-full justify-center"
                >
                  {t.whatsappBtn}
                </Button>
              </div>

              <div className="pt-4 border-t border-[#DCE6D8] text-xs text-[#4A5E52] space-y-2">
                <p>
                  <strong>{locale === "ur" ? "نوٹ:" : locale === "ar" ? "ملاحظة:" : "Notice:"}</strong>{" "}
                  {locale === "ur"
                    ? "پیشگی اندراج سے آپ کی نشست محفوظ کرنے میں ترجیح دی جائے گی۔ حتمی فیس کی تفصیلات کے بعد ہی باضابطہ داخلہ مکمل ہوگا۔"
                    : locale === "ar"
                    ? "التسجيل المسبق يمنحك الأولوية لحجز مقعدك عند انطلاق الدفعة الدراسية."
                    : "Pre-registering expresses your interest and secures priority placement upon cohort confirmation."}
                </p>
              </div>

              <div className="pt-2">
                <Link
                  href={`/${locale}/courses`}
                  data-testid="back-to-courses-link"
                  className="text-xs font-semibold text-[#0A5F42] hover:underline flex items-center gap-1"
                >
                  <ArrowIcon className="w-3.5 h-3.5" />
                  <span>{t.backToCourses}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
