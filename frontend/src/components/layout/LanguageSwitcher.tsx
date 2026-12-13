"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Locale } from "../../lib/types";

interface LanguageSwitcherProps {
  currentLocale: Locale;
}

const languages: { code: Locale; shortLabel: string; nativeName: string }[] = [
  { code: "ur", shortLabel: "اردو", nativeName: "اردو" },
  { code: "ar", shortLabel: "عربي", nativeName: "العربية" },
  { code: "en", shortLabel: "EN", nativeName: "English" },
];

const LanguageSwitcherInner: React.FC<LanguageSwitcherProps> = ({ currentLocale }) => {
  const pathname = usePathname();
  const router = useRouter();

  const switchLanguage = (targetLocale: Locale) => {
    if (targetLocale === currentLocale) return;

    const segments = pathname.split("/");
    if (segments[1] && (segments[1] === "ur" || segments[1] === "ar" || segments[1] === "en")) {
      segments[1] = targetLocale;
    } else {
      segments.splice(1, 0, targetLocale);
    }
    const newPath = segments.join("/") || `/${targetLocale}`;
    router.push(newPath);
  };

  return (
    <div
      role="group"
      aria-label="Select language"
      className="inline-flex items-center p-0.5 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] shadow-2xs shrink-0"
    >
      {languages.map((lang) => {
        const isSelected = lang.code === currentLocale;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => switchLanguage(lang.code)}
            title={lang.nativeName}
            aria-pressed={isSelected}
            className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all duration-200 whitespace-nowrap ${
              isSelected
                ? "bg-[#0A5F42] text-white shadow-xs ring-1 ring-[#C9A227]/40"
                : "text-[#4A5E52] hover:text-[#0A5F42]"
            }`}
          >
            {lang.shortLabel}
          </button>
        );
      })}
    </div>
  );
};

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = (props) => {
  return (
    <React.Suspense fallback={<div className="w-28 h-8 rounded-full bg-[#EAF2E7]" />}>
      <LanguageSwitcherInner {...props} />
    </React.Suspense>
  );
};
