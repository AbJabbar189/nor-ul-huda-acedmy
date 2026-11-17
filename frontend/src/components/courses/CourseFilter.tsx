"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { CourseData, Dictionary, Locale } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Search, BookOpen, Clock, ArrowRight, ArrowLeft } from "lucide-react";

interface CourseFilterProps {
  dict: Dictionary;
  locale: Locale;
}

export const CourseFilter: React.FC<CourseFilterProps> = ({ dict, locale }) => {
  const t = dict.coursesPage;
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");

  const courses = dict.coursesSection.courses;

  const categories = useMemo(() => {
    const set = new Set(courses.map((c) => c.category));
    return Array.from(set);
  }, [courses]);

  const levels = useMemo(() => {
    const set = new Set(courses.map((c) => c.level));
    return Array.from(set);
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      const matchesSearch =
        course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "ALL" || course.category === selectedCategory;
      const matchesLevel =
        selectedLevel === "ALL" || course.level === selectedLevel;
      return matchesSearch && matchesCategory && matchesLevel;
    });
  }, [courses, searchQuery, selectedCategory, selectedLevel]);

  return (
    <div className="space-y-8">
      {/* Search and Filters Bar */}
      <div className="p-4 sm:p-6 rounded-2xl border border-[#DCE6D8] bg-white shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#4A5E52] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            >
              <option value="ALL">{t.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Level Filter */}
          <div>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            >
              <option value="ALL">{t.allLevels}</option>
              {levels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {filteredCourses.map((course) => (
          <div
            key={course.id}
            className="flex flex-col rounded-2xl border border-[#DCE6D8] bg-white p-6 shadow-xs hover:shadow-md hover:border-[#0A5F42]/40 transition-all duration-300 relative overflow-hidden group"
          >
            {/* Top Bar with Badge & Category */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <Badge variant="olive" size="sm">
                {course.category}
              </Badge>
              <Badge variant="brand" size="sm">
                {course.level}
              </Badge>
            </div>

            {/* Course Title */}
            <h3 className="text-xl font-bold text-[#0A5F42] mb-3 group-hover:text-[#008102] transition-colors leading-snug">
              {course.title}
            </h3>

            {/* Description */}
            <p className="text-sm text-[#4A5E52] leading-relaxed mb-5 grow">
              {course.description}
            </p>

            {/* Highlights */}
            <div className="space-y-2 mb-5 pt-4 border-t border-[#DCE6D8]/60">
              {course.highlights.slice(0, 3).map((hl, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-[#1C2921]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#68912B] shrink-0" />
                  <span>{hl}</span>
                </div>
              ))}
            </div>

            {/* Status Notice (Honest Draft indicator) */}
            <div className="mb-5 p-2.5 rounded-lg bg-[#F7FAF5] border border-[#DCE6D8] text-xs text-[#4A5E52] flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#68912B] shrink-0" />
              <span>{course.statusNotice}</span>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#DCE6D8]">
              <Link
                href={`/${locale}/courses/${course.slug}`}
                className="text-sm font-bold text-[#0A5F42] hover:text-[#008102] flex items-center gap-1.5 transition-colors focus:outline-hidden focus:ring-1 focus:ring-[#0A5F42] rounded-sm py-1"
              >
                <span>{t.viewCourseBtn}</span>
                <ArrowIcon className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`/${locale}/contact?course=${course.id}&type=PRE_REGISTRATION`}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#EAF2E7] text-[#0A5F42] hover:bg-[#0A5F42] hover:text-white transition-colors"
              >
                {t.preRegisterBtn}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
