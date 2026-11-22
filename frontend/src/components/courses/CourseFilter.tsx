"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { Dictionary, Locale, LmsCourseListItem, LmsCourseListResponse } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { apiFetch } from "../../lib/api-client";
import {
  Search,
  BookOpen,
  Clock,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  AlertCircle,
  PlayCircle,
  User,
  Sparkles,
  Layers,
} from "lucide-react";

interface CourseFilterProps {
  dict: Dictionary;
  locale: Locale;
}

export const CourseFilter: React.FC<CourseFilterProps> = ({ dict, locale }) => {
  const t = dict.coursesPage;
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Filter & Search states
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");
  const [page, setPage] = useState<number>(1);
  const pageSize = 12;

  // Data states
  const [courses, setCourses] = useState<LmsCourseListItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Dynamic categories collected from API items or predefined known categories
  const [discoveredCategories, setDiscoveredCategories] = useState<
    { slug: string; title: string }[]
  >([]);

  // Stale request race condition guard
  const requestIdRef = useRef(0);

  // Debounce search input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset page to 1 when filters or search change
  const handleCategoryChange = (val: string) => {
    setSelectedCategory(val);
    setPage(1);
  };

  const handleLevelChange = (val: string) => {
    setSelectedLevel(val);
    setPage(1);
  };

  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCategory("ALL");
    setSelectedLevel("ALL");
    setPage(1);
  };

  // Fetch courses from public API
  const fetchCourses = useCallback(async () => {
    const currentReqId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const queryParams = new URLSearchParams();
      queryParams.set("page", page.toString());
      queryParams.set("page_size", pageSize.toString());
      queryParams.set("locale", locale);

      if (debouncedSearch) {
        queryParams.set("search", debouncedSearch);
      }
      if (selectedCategory !== "ALL") {
        queryParams.set("category_slug", selectedCategory);
      }
      if (selectedLevel !== "ALL") {
        queryParams.set("level", selectedLevel);
      }

      const res = await apiFetch<LmsCourseListResponse>(
        `/api/v1/lms/courses?${queryParams.toString()}`
      );

      // Discard stale responses if user triggered a newer request
      if (currentReqId !== requestIdRef.current) return;

      let fetchedCourses = res.items || [];
      if (
        fetchedCourses.length === 0 &&
        !debouncedSearch &&
        selectedCategory === "ALL" &&
        selectedLevel === "ALL"
      ) {
        // Fallback to official catalog from dict if LMS backend database courses are not published yet
        const staticList: LmsCourseListItem[] = (dict.coursesSection?.courses || []).map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          short_description: c.description,
          level: "Foundational",
          duration_weeks: 12,
          price_pkr: 0,
          currency: "PKR",
          modules_count: 4,
          lessons_count: 24,
          has_free_preview: true,
          unlock_mode: "FREE",
          available_locales: ["ur", "ar", "en"],
          instructor_name:
            locale === "ur"
              ? "استاذ جھاد نعیم ھادی و اساتذہ نور الہدیٰ"
              : locale === "ar"
              ? "الأستاذ جهاد نعيم هادي وهيئة التدريس"
              : "Ustadh Jihad Naeem Hadi & Faculty",
          category: {
            id: c.id,
            slug: c.id,
            title_ur: c.category,
            title_ar: c.category,
            title_en: c.category,
            title: c.category,
          },
        }));
        fetchedCourses = staticList;
      }

      setCourses(fetchedCourses);
      setTotal(fetchedCourses.length);
      setTotalPages(Math.max(1, Math.ceil(fetchedCourses.length / pageSize)));

      // Dynamically extract categories from returned course items
      if (fetchedCourses && fetchedCourses.length > 0) {
        setDiscoveredCategories((prev) => {
          const catMap = new Map<string, string>();
          prev.forEach((c) => catMap.set(c.slug, c.title));
          fetchedCourses.forEach((item) => {
            if (item.category && item.category.slug) {
              const catTitle =
                locale === "ur"
                  ? item.category.title_ur || item.category.title || item.category.slug
                  : locale === "ar"
                  ? item.category.title_ar || item.category.title || item.category.slug
                  : item.category.title_en || item.category.title || item.category.slug;
              catMap.set(item.category.slug, catTitle);
            }
          });
          return Array.from(catMap.entries()).map(([slug, title]) => ({ slug, title }));
        });
      }
    } catch (err: any) {
      if (currentReqId !== requestIdRef.current) return;
      setError(
        t.errorLoading ||
          (locale === "ur"
            ? "کورسز لوڈ کرنے میں دشواری پیش آئی ہے۔ برائے مہربانی دوبارہ کوشش کریں۔"
            : locale === "ar"
            ? "حدث خطأ أثناء تحميل الدورات. يرجى المحاولة مرة أخرى."
            : "Failed to load courses. Please try again.")
      );
    } finally {
      if (currentReqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, pageSize, locale, debouncedSearch, selectedCategory, selectedLevel, t.errorLoading]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  // Combine discovered categories with known default categories
  const categories = useMemo(() => {
    const catMap = new Map<string, string>();
    // Pre-populate with standard academy categories
    const defaults = [
      {
        slug: "arabic-language",
        title: locale === "ur" ? "عربی زبان" : locale === "ar" ? "اللغة العربية" : "Arabic Language",
      },
      {
        slug: "nahw",
        title: locale === "ur" ? "علم النحو" : locale === "ar" ? "علم النحو" : "Syntax (Nahw)",
      },
      {
        slug: "sarf",
        title: locale === "ur" ? "علم الصرف" : locale === "ar" ? "علم الصرف" : "Morphology (Sarf)",
      },
      {
        slug: "spoken-arabic",
        title: locale === "ur" ? "عربی بول چال" : locale === "ar" ? "المحادثة العربية" : "Spoken Arabic",
      },
    ];
    defaults.forEach((d) => catMap.set(d.slug, d.title));
    discoveredCategories.forEach((d) => catMap.set(d.slug, d.title));

    return Array.from(catMap.entries()).map(([slug, title]) => ({ slug, title }));
  }, [discoveredCategories, locale]);

  // Levels list
  const levels = useMemo(() => {
    return [
      {
        value: "Foundational",
        label: locale === "ur" ? "ابتدائی (Foundational)" : locale === "ar" ? "تأسيسي" : "Foundational",
      },
      {
        value: "Intermediate",
        label: locale === "ur" ? "متوسط (Intermediate)" : locale === "ar" ? "متوسط" : "Intermediate",
      },
      {
        value: "Advanced",
        label: locale === "ur" ? "اعلیٰ (Advanced)" : locale === "ar" ? "متقدم" : "Advanced",
      },
    ];
  }, [locale]);

  // Helper for localized level badge display
  const getLevelLabel = (lvl: string) => {
    const match = levels.find((l) => l.value.toLowerCase() === lvl.toLowerCase());
    return match ? match.label : lvl;
  };

  // Helper to resolve localized course title
  const getCourseTitle = (course: LmsCourseListItem): string => {
    if (locale === "ur" && course.title_ur) return course.title_ur;
    if (locale === "ar" && course.title_ar) return course.title_ar;
    if (locale === "en" && course.title_en) return course.title_en;
    if (course.title) return course.title;
    return course.title_ur || course.title_en || course.title_ar || course.slug;
  };

  // Helper to resolve category title
  const getCategoryTitle = (course: LmsCourseListItem): string => {
    if (!course.category) return "";
    if (locale === "ur") return course.category.title_ur || course.category.title || course.category.slug;
    if (locale === "ar") return course.category.title_ar || course.category.title || course.category.slug;
    return course.category.title_en || course.category.title || course.category.slug;
  };

  return (
    <div className="space-y-8" data-testid="course-catalog">
      {/* Search and Filters Bar */}
      <div className="p-4 sm:p-6 rounded-2xl border border-[#DCE6D8] bg-white shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#4A5E52] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              data-testid="search-input"
              className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              data-testid="category-filter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            >
              <option value="ALL">{t.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          {/* Level Filter */}
          <div>
            <select
              value={selectedLevel}
              onChange={(e) => handleLevelChange(e.target.value)}
              data-testid="level-filter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            >
              <option value="ALL">{t.allLevels}</option>
              {levels.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && !isLoading && (
        <div
          data-testid="catalog-error"
          className="p-5 rounded-2xl bg-red-50 border border-red-200 text-red-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCourses}
            data-testid="retry-btn"
            className="border-red-300 text-red-700 hover:bg-red-100 shrink-0"
          >
            <RotateCcw className="w-4 h-4 me-1.5" />
            <span>{t.retryBtn || "Retry"}</span>
          </Button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {isLoading && (
        <div
          data-testid="catalog-skeleton"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
        >
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="flex flex-col rounded-2xl border border-[#DCE6D8] bg-white p-6 shadow-xs animate-pulse"
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="h-6 w-24 bg-[#EAF2E7] rounded-md" />
                <div className="h-6 w-20 bg-[#EAF2E7] rounded-md" />
              </div>
              <div className="h-7 w-3/4 bg-[#EAF2E7] rounded-md mb-3" />
              <div className="space-y-2 mb-5 grow">
                <div className="h-4 w-full bg-[#F7FAF5] rounded-sm" />
                <div className="h-4 w-5/6 bg-[#F7FAF5] rounded-sm" />
                <div className="h-4 w-2/3 bg-[#F7FAF5] rounded-sm" />
              </div>
              <div className="h-10 w-full bg-[#EAF2E7]/60 rounded-xl mb-4" />
              <div className="pt-3 border-t border-[#DCE6D8] flex items-center justify-between">
                <div className="h-5 w-24 bg-[#EAF2E7] rounded-sm" />
                <div className="h-7 w-24 bg-[#EAF2E7] rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && courses.length === 0 && (
        <div
          data-testid="catalog-empty"
          className="p-12 text-center rounded-2xl border border-[#DCE6D8] bg-white shadow-xs max-w-xl mx-auto"
        >
          <div className="w-16 h-16 rounded-full bg-[#EAF2E7] flex items-center justify-center mx-auto mb-4 text-[#0A5F42]">
            <BookOpen className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-[#0A5F42] mb-2">
            {t.noCoursesFound || (locale === "ur" ? "کوئی کورس دستیاب نہیں ہے" : "No courses found")}
          </h3>
          <p className="text-sm text-[#4A5E52] leading-relaxed mb-6">
            {t.noCoursesDesc ||
              (locale === "ur"
                ? "اپنی تلاش کے الفاظ یا فلٹرز تبدیل کر کے دوبارہ کوشش کریں۔"
                : "Try adjusting your search terms or filter selections.")}
          </p>
          {(searchInput || selectedCategory !== "ALL" || selectedLevel !== "ALL") && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              data-testid="reset-filters-btn"
              className="border-[#0A5F42] text-[#0A5F42] hover:bg-[#EAF2E7]"
            >
              <RotateCcw className="w-4 h-4 me-1.5" />
              <span>{locale === "ur" ? "تمام فلٹرز ختم کریں" : locale === "ar" ? "إعادة ضبط التصفية" : "Clear Filters"}</span>
            </Button>
          )}
        </div>
      )}

      {/* Courses Grid */}
      {!isLoading && !error && courses.length > 0 && (
        <div
          data-testid="catalog-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
        >
          {courses.map((course) => {
            const courseTitle = getCourseTitle(course);
            const categoryTitle = getCategoryTitle(course);
            const hasDiscount =
              course.discount_price_pkr != null &&
              course.price_pkr != null &&
              course.discount_price_pkr < course.price_pkr;
            const isFree = course.price_pkr === 0 || course.price_pkr == null;

            return (
              <div
                key={course.id}
                data-testid={`course-card-${course.slug}`}
                className="card-zoom flex flex-col rounded-2xl border border-[#DCE6D8] bg-white p-6 shadow-xs relative overflow-hidden group"
              >
                {/* Top Bar with Category, Level & Free Preview Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {categoryTitle && (
                      <Badge variant="olive" size="sm">
                        {categoryTitle}
                      </Badge>
                    )}
                    <Badge variant="brand" size="sm">
                      {getLevelLabel(course.level)}
                    </Badge>
                  </div>
                  {course.has_free_preview && (
                    <span
                      data-testid="free-preview-badge"
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/40"
                    >
                      <Sparkles className="w-3 h-3 text-[#68912B]" />
                      <span>{t.freePreviewBadge || "Free Preview Available"}</span>
                    </span>
                  )}
                </div>

                {/* Course Title */}
                <h3 className="text-xl font-bold text-[#0A5F42] mb-2 group-hover:text-[#008102] transition-colors leading-snug">
                  <Link
                    href={`/${locale}/courses/${course.slug}`}
                    className="focus:outline-hidden focus:underline"
                  >
                    {courseTitle}
                  </Link>
                </h3>

                {/* Short Description */}
                <p className="text-sm text-[#4A5E52] leading-relaxed mb-4 grow line-clamp-3">
                  {course.short_description || ""}
                </p>

                {/* Course Metadata: Instructor, Duration, Modules & Lessons */}
                <div className="space-y-2 mb-4 pt-3 border-t border-[#DCE6D8]/60 text-xs text-[#1C2921]">
                  {course.instructor_name && (
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-[#68912B] shrink-0" />
                      <span className="font-medium text-[#4A5E52]">{t.instructor || "Instructor"}:</span>
                      <span className="font-semibold text-[#1C2921]">{course.instructor_name}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-4 flex-wrap text-[#4A5E52]">
                    {course.duration_weeks != null && course.duration_weeks > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#68912B] shrink-0" />
                        <span>
                          {course.duration_weeks} {t.durationWeeks || "weeks"}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#68912B] shrink-0" />
                      <span>
                        {course.modules_count} {t.modulesCount || "modules"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <PlayCircle className="w-3.5 h-3.5 text-[#68912B] shrink-0" />
                      <span>
                        {course.lessons_count} {t.lessonsCount || "lessons"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pricing Block */}
                <div className="mb-4 p-3 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A5E52]">
                    {locale === "ur" ? "فیس / ٹیوشن" : locale === "ar" ? "الرسوم" : "Tuition"}
                  </span>
                  <div>
                    {isFree ? (
                      <span
                        data-testid="price-free"
                        className="px-2.5 py-1 rounded-md bg-[#0A5F42] text-white text-xs font-bold uppercase tracking-wider"
                      >
                        {t.freeBadge || "Free"}
                      </span>
                    ) : hasDiscount ? (
                      <div className="flex items-baseline gap-2" data-testid="price-discount">
                        <span className="line-through text-xs text-gray-400">
                          PKR {course.price_pkr?.toLocaleString()}
                        </span>
                        <span className="text-base sm:text-lg font-black text-[#0A5F42]">
                          PKR {course.discount_price_pkr?.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <span
                        data-testid="price-regular"
                        className="text-base sm:text-lg font-black text-[#0A5F42]"
                      >
                        PKR {course.price_pkr?.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-3 flex items-center justify-between gap-3 border-t border-[#DCE6D8]">
                  <Link
                    href={`/${locale}/courses/${course.slug}`}
                    data-testid={`view-course-link-${course.slug}`}
                    className="text-sm font-bold text-[#0A5F42] hover:text-[#008102] flex items-center gap-1.5 transition-colors focus:outline-hidden focus:ring-1 focus:ring-[#0A5F42] rounded-sm py-1"
                  >
                    <span>{t.viewCourseBtn}</span>
                    <ArrowIcon className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href={`/${locale}/contact?course=${course.id}&type=PRE_REGISTRATION`}
                    data-testid={`preregister-link-${course.slug}`}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#EAF2E7] text-[#0A5F42] hover:bg-[#0A5F42] hover:text-white transition-colors"
                  >
                    {t.preRegisterBtn}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {!isLoading && !error && totalPages > 1 && (
        <div
          data-testid="catalog-pagination"
          className="pt-6 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4"
        >
          <div className="text-xs sm:text-sm text-[#4A5E52]">
            {(t.showingCourses || "Showing {total} courses").replace("{total}", total.toString())}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              data-testid="pagination-prev"
              className="border-[#DCE6D8] text-[#0A5F42] disabled:opacity-50"
            >
              {isRtl ? <ArrowRight className="w-4 h-4 me-1" /> : <ArrowLeft className="w-4 h-4 me-1" />}
              <span>{t.previousPage || "Previous"}</span>
            </Button>

            <span className="px-3 py-1 text-xs sm:text-sm font-medium text-[#1C2921]">
              {(t.pageOf || "Page {page} of {totalPages}")
                .replace("{page}", page.toString())
                .replace("{totalPages}", totalPages.toString())}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              data-testid="pagination-next"
              className="border-[#DCE6D8] text-[#0A5F42] disabled:opacity-50"
            >
              <span>{t.nextPage || "Next"}</span>
              {isRtl ? <ArrowLeft className="w-4 h-4 ms-1" /> : <ArrowRight className="w-4 h-4 ms-1" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
