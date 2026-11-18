"use client";

import React, { useState } from "react";
import { Locale } from "../../lib/types";
import { BookOpen, Globe } from "lucide-react";

interface TextContentRendererProps {
  locale: Locale;
  contentUr?: string | null;
  contentAr?: string | null;
  contentEn?: string | null;
}

export function TextContentRenderer({
  locale,
  contentUr,
  contentAr,
  contentEn,
}: TextContentRendererProps) {
  // Available language tabs
  const availableTabs: { code: Locale; label: string; content: string }[] = [];
  if (contentUr) availableTabs.push({ code: "ur", label: "اردو", content: contentUr });
  if (contentAr) availableTabs.push({ code: "ar", label: "العربية", content: contentAr });
  if (contentEn) availableTabs.push({ code: "en", label: "English", content: contentEn });

  // Default active tab to current locale if available, else first available
  const defaultTab = availableTabs.find((t) => t.code === locale)?.code || availableTabs[0]?.code || locale;
  const [activeTab, setActiveTab] = useState<Locale>(defaultTab);

  if (availableTabs.length === 0) {
    return null;
  }

  const activeContent = availableTabs.find((t) => t.code === activeTab) || availableTabs[0];
  const isRtl = activeContent.code === "ur" || activeContent.code === "ar";
  const fontClass =
    activeContent.code === "ur"
      ? "font-urdu text-base sm:text-lg leading-[2.2]"
      : activeContent.code === "ar"
      ? "font-arabic text-base sm:text-lg leading-[1.85]"
      : "font-english text-sm sm:text-base leading-relaxed";

  return (
    <div className="rounded-3xl bg-white border border-[#DCE6D8] shadow-xs overflow-hidden">
      {/* Header with language switcher if multiple languages present */}
      <div className="p-4 bg-[#F7FAF5] border-b border-[#DCE6D8] flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0A5F42]">
          <BookOpen className="w-4 h-4 text-[#0A5F42]" />
          <span>
            {locale === "ur" ? "سبق کا متن و علمی مواد" : locale === "ar" ? "نص الدرس والمحتوى العلمي" : "Lesson Study Material"}
          </span>
        </div>

        {availableTabs.length > 1 && (
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#DCE6D8]">
            <Globe className="w-3.5 h-3.5 text-[#4A5E52] mx-1" />
            {availableTabs.map((tab) => (
              <button
                key={tab.code}
                type="button"
                onClick={() => setActiveTab(tab.code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === tab.code
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "text-[#4A5E52] hover:bg-[#EAF2E7]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content Body */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className={`p-6 sm:p-8 text-[#1C2921] whitespace-pre-line ${fontClass}`}
      >
        {activeContent.content}
      </div>
    </div>
  );
}
