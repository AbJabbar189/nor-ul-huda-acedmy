"use client";

import React, { useState } from "react";
import { ChevronDown, BookOpen, CheckCircle2 } from "lucide-react";

interface SyllabusModule {
  moduleNumber: number;
  title: string;
  description: string;
  topics: string[];
}

interface SyllabusAccordionProps {
  modules: SyllabusModule[];
  badgeLabel?: string;
}

export const SyllabusAccordion: React.FC<SyllabusAccordionProps> = ({
  modules,
  badgeLabel = "Module",
}) => {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const toggleModule = (index: number) => {
    setOpenIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  return (
    <div className="space-y-4">
      {modules.map((mod, index) => {
        const isOpen = openIndices.includes(index);
        return (
          <div
            key={mod.moduleNumber}
            className="rounded-xl border border-[#DCE6D8] bg-white shadow-xs overflow-hidden transition-all duration-200"
          >
            <button
              type="button"
              onClick={() => toggleModule(index)}
              className="w-full flex items-center justify-between p-5 text-start hover:bg-[#F7FAF5] transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
              aria-expanded={isOpen}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center font-bold text-sm shrink-0">
                  {mod.moduleNumber}
                </div>
                <div>
                  <span className="text-xs font-semibold text-[#68912B] uppercase tracking-wider block mb-0.5">
                    {badgeLabel} {mod.moduleNumber}
                  </span>
                  <h4 className="font-bold text-base text-[#1C2921]">
                    {mod.title}
                  </h4>
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#4A5E52] transition-transform duration-200 shrink-0 ${
                  isOpen ? "rotate-180 text-[#0A5F42]" : ""
                }`}
              />
            </button>

            {isOpen && (
              <div className="px-5 pb-5 pt-1 border-t border-[#DCE6D8]/60 bg-[#F7FAF5]/50 animate-in fade-in-50 duration-200">
                <p className="text-sm text-[#4A5E52] mb-3 leading-relaxed">
                  {mod.description}
                </p>
                <div className="space-y-2">
                  <h5 className="text-xs font-bold text-[#0A5F42] uppercase tracking-wider">
                    Core Topics / اہم عناوین:
                  </h5>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {mod.topics.map((topic, tIdx) => (
                      <li key={tIdx} className="flex items-center gap-2 text-[#1C2921]">
                        <CheckCircle2 className="w-4 h-4 text-[#008102] shrink-0" />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
