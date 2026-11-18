"use client";

import React, { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { siteConfig } from "../../../../lib/config";
import { Locale } from "../../../../lib/types";
import {
  ClassroomHeader,
} from "../../../../components/classroom/ClassroomHeader";
import {
  ClassroomSidebar,
  CurriculumModule,
  CurriculumLesson,
} from "../../../../components/classroom/ClassroomSidebar";
import { VideoPlayer } from "../../../../components/classroom/VideoPlayer";
import { TextContentRenderer } from "../../../../components/classroom/TextContentRenderer";
import {
  ResourceList,
  LessonResourceItem,
} from "../../../../components/classroom/ResourceList";
import { LessonNavigationFooter } from "../../../../components/classroom/LessonNavigationFooter";
import { LockedNoticeModal } from "../../../../components/classroom/LockedNoticeModal";
import {
  Loader2,
  AlertCircle,
  Sparkles,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Lock,
  Layers,
  FileText,
  PlayCircle,
  Download,
} from "lucide-react";

interface CourseCurriculumResponse {
  course_id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  unlock_mode: "FLEXIBLE" | "SEQUENTIAL";
  is_enrolled: boolean;
  modules: CurriculumModule[];
}

interface LessonDetailResponse {
  id: string;
  module_id: string;
  course_id: string;
  course_slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY";
  duration_seconds: number | null;
  overview: string | null;
  content_ur: string | null;
  content_ar: string | null;
  content_en: string | null;
  is_free_preview: boolean;
  is_completed: boolean;
  watched_seconds: number;
  last_second: number;
  resources: LessonResourceItem[];
}

function ClassroomInner({
  params,
}: {
  params: Promise<{ locale: string; courseId: string }>;
}) {
  const { locale: localeStr, courseId } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedLessonId = searchParams.get("lesson");

  // Curriculum State
  const [curriculum, setCurriculum] = useState<CourseCurriculumResponse | null>(null);
  const [isLoadingCurriculum, setIsLoadingCurriculum] = useState<boolean>(true);
  const [curriculumError, setCurriculumError] = useState<string | null>(null);

  // Active Lesson State
  const [activeLesson, setActiveLesson] = useState<CurriculumLesson | null>(null);
  const [lessonDetail, setLessonDetail] = useState<LessonDetailResponse | null>(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState<boolean>(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  // Interaction & Modal State
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState<boolean>(false);
  const [lockedModalLesson, setLockedModalLesson] = useState<CurriculumLesson | null>(null);
  const [canCompleteCurrent, setCanCompleteCurrent] = useState<boolean>(false);
  const [isCompleting, setIsCompleting] = useState<boolean>(false);

  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = {
    ur: {
      loadingClassroom: "کلاس روم لوڈ کیا جا رہا ہے...",
      errorLoadingCurriculum: "نصاب حاصل کرنے میں خرابی۔ براہ کرم صفحہ دوبارہ لوڈ کریں۔",
      lessonNotFound: "سبق دستیاب نہیں ہے یا رسائی کی اجازت نہیں ہے۔",
      freePreviewBanner: "آپ مفت نمائش کا سبق دیکھ رہے ہیں۔ باقاعدہ پیش رفت اور تمام اسباق کے لیے داخلہ ضروری ہے۔",
      enrollNow: "کورس میں داخلہ لیں",
      loginRequired: "لاگ ان کریں",
      overviewTitle: "خلاصہ و تعارف",
    },
    ar: {
      loadingClassroom: "جاري تحميل قاعة الدرس...",
      errorLoadingCurriculum: "تعذر تحميل المنهج الدراسي. يرجى إعادة المحاولة.",
      lessonNotFound: "الدرس غير متاح أو لا تملك صلاحية الوصول إليه.",
      freePreviewBanner: "أنت تشاهد درساً ضمن المعاينة المجانية. للتسجيل ومتابعة كامل الدورة يرجى الانضمام.",
      enrollNow: "التسجيل في الدورة",
      loginRequired: "تسجيل الدخول",
      overviewTitle: "نظرة عامة على الدرس",
    },
    en: {
      loadingClassroom: "Loading classroom...",
      errorLoadingCurriculum: "Failed to load curriculum. Please refresh the page.",
      lessonNotFound: "Lesson is unavailable or access is restricted.",
      freePreviewBanner: "You are viewing a Free Preview lesson. Enroll to unlock the complete syllabus, track progress, and earn certification.",
      enrollNow: "Enroll in Course",
      loginRequired: "Sign In",
      overviewTitle: "Lesson Overview",
    },
  }[locale];

  // 1. Fetch Curriculum Tree
  const fetchCurriculum = useCallback(async () => {
    setIsLoadingCurriculum(true);
    setCurriculumError(null);
    try {
      const res = await fetch(
        `${siteConfig.apiBaseUrl}/api/v1/lms/student/courses/${courseId}/curriculum`,
        { credentials: "include" }
      );
      if (!res.ok) {
        throw new Error(`Curriculum error: ${res.status}`);
      }
      const data: CourseCurriculumResponse = await res.json();
      setCurriculum(data);
    } catch {
      setCurriculumError(t.errorLoadingCurriculum);
    } finally {
      setIsLoadingCurriculum(false);
    }
  }, [courseId, t.errorLoadingCurriculum]);

  useEffect(() => {
    fetchCurriculum();
  }, [fetchCurriculum]);

  // 2. Determine and select initial active lesson once curriculum loads
  useEffect(() => {
    if (!curriculum || curriculum.modules.length === 0) return;

    const allLessons: CurriculumLesson[] = [];
    curriculum.modules.forEach((m) => m.lessons.forEach((l) => allLessons.push(l)));

    if (allLessons.length === 0) return;

    if (requestedLessonId) {
      const found = allLessons.find((l) => l.id === requestedLessonId);
      if (found && found.is_unlocked) {
        setActiveLesson(found);
        return;
      }
    }

    // Default to first unlocked & uncompleted lesson, or first unlocked
    const firstEligible =
      allLessons.find((l) => l.is_unlocked && !l.is_completed) ||
      allLessons.find((l) => l.is_unlocked) ||
      allLessons[0];

    setActiveLesson(firstEligible);
  }, [curriculum, requestedLessonId]);

  // 3. Fetch Lesson Detail whenever activeLesson changes
  useEffect(() => {
    if (!activeLesson) return;

    async function loadLessonDetail() {
      setIsLoadingLesson(true);
      setLessonError(null);
      // For non-video lessons (TEXT, RESOURCE_ONLY), enable completion immediately
      if (activeLesson?.lesson_type === "TEXT" || activeLesson?.lesson_type === "RESOURCE_ONLY") {
        setCanCompleteCurrent(true);
      } else {
        setCanCompleteCurrent(activeLesson?.is_completed || false);
      }

      try {
        const res = await fetch(
          `${siteConfig.apiBaseUrl}/api/v1/lms/student/lessons/${activeLesson?.id}`,
          { credentials: "include" }
        );
        if (!res.ok) {
          throw new Error(`Lesson load error: ${res.status}`);
        }
        const data: LessonDetailResponse = await res.json();
        setLessonDetail(data);

        // If backend already marked it completed, reflect it
        if (data.is_completed) {
          setCanCompleteCurrent(true);
        }
      } catch {
        setLessonError(t.lessonNotFound);
      } finally {
        setIsLoadingLesson(false);
      }
    }

    loadLessonDetail();
  }, [activeLesson, t.lessonNotFound]);

  // Helper: flatten all lessons
  const allOrderedLessons: CurriculumLesson[] = [];
  if (curriculum) {
    curriculum.modules.forEach((m) => {
      m.lessons.forEach((l) => allOrderedLessons.push(l));
    });
  }

  // Derive active index, previous and next lessons
  const activeIdx = activeLesson
    ? allOrderedLessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const previousLesson = activeIdx > 0 ? allOrderedLessons[activeIdx - 1] : null;
  const nextLesson =
    activeIdx >= 0 && activeIdx < allOrderedLessons.length - 1
      ? allOrderedLessons[activeIdx + 1]
      : null;

  // Stats calculation (zero fabrication)
  const totalLessons = allOrderedLessons.length;
  const completedLessons = allOrderedLessons.filter((l) => l.is_completed).length;
  const completionPercentage =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  // Course localized title
  const courseTitle = curriculum
    ? locale === "ur"
      ? curriculum.title_ur
      : locale === "ar"
      ? curriculum.title_ar
      : curriculum.title_en
    : "";

  // Lesson localized title
  const lessonTitle = activeLesson
    ? locale === "ur"
      ? activeLesson.title_ur || activeLesson.title_en || activeLesson.title_ar
      : locale === "ar"
      ? activeLesson.title_ar || activeLesson.title_en || activeLesson.title_ur
      : activeLesson.title_en || activeLesson.title_ur || activeLesson.title_ar
    : "";

  // Navigation Handler
  const handleSelectLesson = (lesson: CurriculumLesson) => {
    setActiveLesson(lesson);
    router.push(`/${locale}/classroom/${courseId}?lesson=${lesson.id}`, {
      scroll: false,
    });
  };

  // Mark Completed Handler (Strict Decision 2 Manual Advance)
  const handleMarkComplete = async () => {
    if (!activeLesson || isCompleting) return;

    setIsCompleting(true);
    try {
      const res = await fetch(
        `${siteConfig.apiBaseUrl}/api/v1/lms/student/lessons/${activeLesson.id}/progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            is_completed: true,
            last_second: lessonDetail?.duration_seconds || 0,
          }),
        }
      );

      if (!res.ok) {
        throw new Error("Failed to mark lesson complete");
      }

      // 1. Mark current lesson completed in local curriculum tree
      setCurriculum((prev) => {
        if (!prev) return prev;
        const newModules = prev.modules.map((mod) => ({
          ...mod,
          lessons: mod.lessons.map((les) =>
            les.id === activeLesson.id ? { ...les, is_completed: true } : les
          ),
        }));

        // In SEQUENTIAL mode: unlock the immediate next lesson in the curriculum
        if (prev.unlock_mode === "SEQUENTIAL" && nextLesson) {
          for (let m = 0; m < newModules.length; m++) {
            for (let l = 0; l < newModules[m].lessons.length; l++) {
              if (newModules[m].lessons[l].id === nextLesson.id) {
                newModules[m].lessons[l].is_unlocked = true;
              }
            }
          }
        }

        return { ...prev, modules: newModules };
      });

      // Update active lesson state
      setActiveLesson((prev) => (prev ? { ...prev, is_completed: true } : prev));
      if (lessonDetail) {
        setLessonDetail((prev) => (prev ? { ...prev, is_completed: true } : prev));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoadingCurriculum) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7FAF5] p-6 text-center">
        <Loader2 className="w-10 h-10 animate-spin text-[#0A5F42] mb-4" />
        <p className="text-sm font-semibold text-[#1C2921]">{t.loadingClassroom}</p>
      </div>
    );
  }

  if (curriculumError || !curriculum) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7FAF5] p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-lg font-bold text-[#1C2921] mb-2">{t.errorLoadingCurriculum}</h2>
        <Link
          href={`/${locale}/portal/student`}
          className="mt-4 px-4 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs font-semibold hover:bg-[#074631] transition-colors"
        >
          {t.errorLoadingCurriculum}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAF5] flex flex-col">
      {/* 1. Classroom Top Header Bar */}
      <ClassroomHeader
        locale={locale}
        courseTitle={courseTitle}
        courseSlug={curriculum.slug}
        completedLessons={completedLessons}
        totalLessons={totalLessons}
        completionPercentage={completionPercentage}
        onToggleSidebar={() => setIsSidebarOpenMobile(!isSidebarOpenMobile)}
        isSidebarOpen={isSidebarOpenMobile}
      />

      {/* 2. Free Preview Visitor Banner (when viewing unauthenticated / without active enrollment) */}
      {!curriculum.is_enrolled && (
        <div className="bg-[#EAF2E7] border-b border-[#DCE6D8] px-4 py-3">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#0A5F42]">
            <div className="flex items-center gap-2 text-center sm:text-start">
              <Sparkles className="w-4 h-4 shrink-0 text-[#0A5F42]" />
              <span className="font-medium">{t.freePreviewBanner}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/${locale}/courses/${curriculum.slug}`}
                className="px-3.5 py-1.5 rounded-lg bg-[#0A5F42] text-white font-semibold hover:bg-[#074631] transition-colors shadow-2xs"
              >
                {t.enrollNow}
              </Link>
              <Link
                href={`/${locale}/portal/student`}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE6D8] text-[#0A5F42] font-semibold hover:bg-gray-50 transition-colors"
              >
                {t.loginRequired}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 3. Main Workspace: Sidebar (Curriculum Tree) + Lesson Viewer */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex items-start">
        {/* Curriculum Sidebar */}
        <ClassroomSidebar
          locale={locale}
          modules={curriculum.modules}
          currentLessonId={activeLesson?.id || null}
          onSelectLesson={handleSelectLesson}
          onLockedLessonClicked={(les) => setLockedModalLesson(les)}
          isOpenMobile={isSidebarOpenMobile}
          onCloseMobile={() => setIsSidebarOpenMobile(false)}
          isEnrolled={curriculum.is_enrolled}
        />

        {/* Lesson Learning Pane */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          {isLoadingLesson ? (
            <div className="aspect-video w-full rounded-3xl bg-white border border-[#DCE6D8] flex flex-col items-center justify-center p-8 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#0A5F42] mb-3" />
              <p className="text-xs text-[#4A5E52] font-medium">{t.loadingClassroom}</p>
            </div>
          ) : lessonError ? (
            <div className="aspect-video w-full rounded-3xl bg-white border border-red-200 flex flex-col items-center justify-center p-8 text-center gap-3">
              <Lock className="w-10 h-10 text-red-500" />
              <h3 className="text-sm font-bold text-[#1C2921]">{lessonError}</h3>
            </div>
          ) : activeLesson && lessonDetail ? (
            <div className="space-y-6">
              {/* Lesson Title & Type Badges */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8]">
                    {activeLesson.lesson_type}
                  </span>
                  {activeLesson.is_free_preview && (
                    <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                      Free Preview
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-[#1C2921] leading-tight">
                  {lessonTitle}
                </h2>
              </div>

              {/* Lesson Media / Video Player */}
              {(activeLesson.lesson_type === "VIDEO" || activeLesson.lesson_type === "HYBRID") && (
                <VideoPlayer
                  locale={locale}
                  lessonId={activeLesson.id}
                  durationSeconds={lessonDetail.duration_seconds || 0}
                  initialWatchedSeconds={lessonDetail.watched_seconds || 0}
                  isCompleted={activeLesson.is_completed}
                  onThresholdReached={() => setCanCompleteCurrent(true)}
                  onSessionTerminated={(msg) => console.warn(msg)}
                />
              )}

              {/* Lesson Overview / Abstract */}
              {lessonDetail.overview && (
                <div className="p-5 rounded-2xl bg-white border border-[#DCE6D8] space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A5F42]">
                    {t.overviewTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                    {lessonDetail.overview}
                  </p>
                </div>
              )}

              {/* Lesson Text Study Material (TEXT / HYBRID) */}
              {(activeLesson.lesson_type === "TEXT" || activeLesson.lesson_type === "HYBRID") && (
                <TextContentRenderer
                  locale={locale}
                  contentUr={lessonDetail.content_ur}
                  contentAr={lessonDetail.content_ar}
                  contentEn={lessonDetail.content_en}
                />
              )}

              {/* Lesson Downloadable Resources */}
              {lessonDetail.resources && lessonDetail.resources.length > 0 && (
                <ResourceList locale={locale} resources={lessonDetail.resources} />
              )}

              {/* Footer: Previous, Verified Completion, Next Lesson */}
              <LessonNavigationFooter
                locale={locale}
                currentLesson={activeLesson}
                previousLesson={previousLesson}
                nextLesson={nextLesson}
                canComplete={canCompleteCurrent}
                isCompleted={activeLesson.is_completed}
                isCompleting={isCompleting}
                onMarkComplete={handleMarkComplete}
                onNavigateLesson={handleSelectLesson}
                onLockedNextClicked={(les) => setLockedModalLesson(les)}
              />
            </div>
          ) : null}
        </main>
      </div>

      {/* 4. Locked Lesson Explanation Modal */}
      {lockedModalLesson && (
        <LockedNoticeModal
          locale={locale}
          lesson={lockedModalLesson}
          courseSlug={curriculum.slug}
          isEnrolled={curriculum.is_enrolled}
          isExpired={false}
          onClose={() => setLockedModalLesson(null)}
        />
      )}
    </div>
  );
}

export default function StudentClassroomPage(props: {
  params: Promise<{ locale: string; courseId: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7FAF5] p-6 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-[#0A5F42] mb-4" />
          <p className="text-sm font-semibold text-[#1C2921]">Loading classroom...</p>
        </div>
      }
    >
      <ClassroomInner params={props.params} />
    </React.Suspense>
  );
}
