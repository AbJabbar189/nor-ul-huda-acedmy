"use client";

import React, { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { FaqItem } from "../../lib/types";

interface FaqAccordionProps {
  faqs: FaqItem[];
}

export const FaqAccordion: React.FC<FaqAccordionProps> = ({ faqs }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <div className="space-y-4">
      {faqs.map((faq, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={idx}
            className="rounded-xl border border-[#DCE6D8] bg-white shadow-xs overflow-hidden transition-all duration-200"
          >
            <button
              type="button"
              onClick={() => toggle(idx)}
              className="w-full flex items-center justify-between p-5 text-start hover:bg-[#F7FAF5] transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
              aria-expanded={isOpen}
            >
              <div className="flex items-center gap-3">
                <HelpCircle className="w-5 h-5 text-[#0A5F42] shrink-0" />
                <div>
                  <span className="text-xs font-semibold text-[#68912B] uppercase tracking-wider block mb-0.5">
                    {faq.category}
                  </span>
                  <h3 className="font-bold text-base text-[#1C2921]">
                    {faq.question}
                  </h3>
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#4A5E52] transition-transform duration-200 shrink-0 ${
                  isOpen ? "rotate-180 text-[#0A5F42]" : ""
                }`}
              />
            </button>

            {isOpen && (
              <div className="px-5 pb-5 pt-2 border-t border-[#DCE6D8]/60 bg-[#F7FAF5]/50 animate-in fade-in-50 duration-200">
                <p className="text-sm text-[#4A5E52] leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
