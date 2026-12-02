"use client";

import React, { useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Locale } from "../../lib/types";
import { Globe, Check, ChevronDown } from "lucide-react";

interface LanguageSwitcherProps {
  currentLocale: Locale;
}

const languages: { code: Locale; label: string; nativeName: string; dir: "rtl" | "ltr" }[] = [
  { code: "ur", label: "Urdu", nativeName: "اردو", dir: "rtl" },
  { code: "ar", label: "Arabic", nativeName: "العربية", dir: "rtl" },
  { code: "en", label: "English", nativeName: "English", dir: "ltr" },
];

const LanguageSwitcherInner: React.FC<LanguageSwitcherProps> = ({ currentLocale }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const currentLang = languages.find((l) => l.code === currentLocale) || languages[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const switchLanguage = (targetLocale: Locale) => {
    if (targetLocale === currentLocale) {
      setIsOpen(false);
      return;
    }

    // Replace the current locale prefix with the target locale
    const segments = pathname.split("/");
    if (segments[1] && (segments[1] === "ur" || segments[1] === "ar" || segments[1] === "en")) {
      segments[1] = targetLocale;
    } else {
      segments.splice(1, 0, targetLocale);
    }
    const newPath = segments.join("/") || `/${targetLocale}`;

    setIsOpen(false);
    router.push(newPath);
  };

  return (
    <div className="relative inline-block text-start" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#1C2921] hover:bg-[#EAF2E7] transition-colors text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0A5F42] shrink-0"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Select language"
      >
        <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A5F42] shrink-0" />
        <span className="font-semibold">{currentLang.nativeName}</span>
        <ChevronDown className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#4A5E52] transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute z-50 mt-1.5 w-36 rounded-lg bg-white shadow-lg border border-[#DCE6D8] py-1 text-sm focus:outline-none end-0"
        >
          {languages.map((lang) => {
            const isSelected = lang.code === currentLocale;
            return (
              <button
                key={lang.code}
                role="option"
                aria-selected={isSelected}
                onClick={() => switchLanguage(lang.code)}
                className={`w-full flex items-center justify-between px-3 py-2 text-start transition-colors ${
                  isSelected
                    ? "bg-[#EAF2E7] text-[#0A5F42] font-semibold"
                    : "text-[#1C2921] hover:bg-[#F7FAF5]"
                }`}
              >
                <span>{lang.nativeName}</span>
                {isSelected && <Check className="w-4 h-4 text-[#0A5F42]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = (props) => {
  return (
    <React.Suspense fallback={<div className="w-20 h-9" />}>
      <LanguageSwitcherInner {...props} />
    </React.Suspense>
  );
};
