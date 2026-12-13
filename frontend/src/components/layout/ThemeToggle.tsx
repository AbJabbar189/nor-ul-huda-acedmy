"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export const ThemeToggle: React.FC = () => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("theme") : null;
    const prefersDark =
      saved === "dark" ||
      (!saved &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light Mode" : "Dark Mode"}
      className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#DCE6D8] bg-[#F7FAF5] text-[#0A5F42] hover:bg-[#EAF2E7] hover:border-[#C9A227]/60 transition-all shadow-2xs shrink-0"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#E3C878]" />
      ) : (
        <Moon className="w-4 h-4 text-[#0A5F42]" />
      )}
    </button>
  );
};
