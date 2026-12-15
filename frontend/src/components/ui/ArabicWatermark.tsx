import React from "react";

interface ArabicWatermarkProps {
  variant?: "hero" | "cta" | "light";
}

export const ArabicWatermark: React.FC<ArabicWatermarkProps> = ({ variant = "light" }) => {
  const isDarkSurface = variant === "cta";
  const colorClass = isDarkSurface
    ? "text-[#E3C878]/[0.07]"
    : "text-[#0A5F42]/[0.045] dark:text-[#E3C878]/[0.055]";

  if (variant === "hero") {
    return (
      <div
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden pointer-events-none select-none font-arabic ${colorClass}`}
      >
        <span className="absolute -top-6 end-[4%] text-[140px] sm:text-[220px] leading-none rotate-12">
          ن
        </span>
        <span className="absolute top-[22%] start-[2%] text-[110px] sm:text-[180px] leading-none -rotate-12">
          ع
        </span>
        <span className="absolute bottom-[-18px] start-[28%] text-[120px] sm:text-[190px] leading-none rotate-6">
          ق
        </span>
        <span className="absolute bottom-[8%] end-[22%] text-[90px] sm:text-[150px] leading-none -rotate-6">
          م
        </span>
        <span className="absolute top-[10%] start-[42%] text-[75px] sm:text-[120px] leading-none rotate-12">
          هـ
        </span>
      </div>
    );
  }

  if (variant === "cta") {
    return (
      <div
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden pointer-events-none select-none font-arabic ${colorClass}`}
      >
        <span className="absolute -top-8 -start-2 text-[140px] sm:text-[200px] leading-none -rotate-12">
          و
        </span>
        <span className="absolute -bottom-10 -end-2 text-[160px] sm:text-[220px] leading-none rotate-12">
          ن
        </span>
        <span className="absolute top-[25%] end-[18%] text-[90px] sm:text-[130px] leading-none -rotate-6">
          ر
        </span>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none font-arabic ${colorClass}`}
    >
      <span className="absolute -top-8 end-[5%] text-[120px] sm:text-[180px] leading-none rotate-12">
        ل
      </span>
      <span className="absolute bottom-[-16px] start-[4%] text-[110px] sm:text-[165px] leading-none -rotate-12">
        ب
      </span>
      <span className="absolute top-[38%] start-[46%] text-[85px] sm:text-[125px] leading-none rotate-6">
        أ
      </span>
    </div>
  );
};
