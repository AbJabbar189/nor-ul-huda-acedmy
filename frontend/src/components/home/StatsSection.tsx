"use client";

import React, { useEffect, useRef, useState } from "react";
import { Dictionary, Locale } from "../../lib/types";
import { Badge } from "../ui/Badge";
import {
  GraduationCap,
  BookOpen,
  Users,
  TrendingUp,
  Video,
  Award,
  Sparkles,
} from "lucide-react";

interface StatsSectionProps {
  dict: Dictionary;
  locale: Locale;
}

const iconMap = {
  students: GraduationCap,
  courses: BookOpen,
  faculty: Users,
  success: TrendingUp,
  sessions: Video,
};

function AnimatedNumber({
  target,
  suffix,
  startAnimation,
  locale,
}: {
  target: number;
  suffix: string;
  startAnimation: boolean;
  locale: Locale;
}) {
  const [count, setCount] = useState<number>(0);

  useEffect(() => {
    if (!startAnimation) return;

    let startTimestamp: number | null = null;
    const duration = 2000; // 2 seconds

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(ease * target);
      setCount(current);

      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setCount(target);
      }
    };

    const animId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animId);
  }, [startAnimation, target]);

  return (
    <span className="tabular-nums tracking-tight font-black">
      {count.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}
      {suffix}
    </span>
  );
}

export const StatsSection: React.FC<StatsSectionProps> = ({ dict, locale }) => {
  const statsData = dict.statsSection;
  const sectionRef = useRef<HTMLDivElement>(null);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          setHasAnimated(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -50px 0px",
      }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const visibleStats = (statsData?.stats || []).filter(
    (s) => s.id !== "success" && s.id !== "sessions"
  );

  if (!statsData || visibleStats.length === 0) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      className="relative py-14 sm:py-20 bg-gradient-to-b from-white via-[#F7FAF5] to-white border-b border-[#DCE6D8] overflow-hidden"
      aria-label={statsData.title}
    >
      {/* Subtle decorative background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 h-3/4 bg-radial from-[#0A5F42]/5 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-12 sm:mb-16">
          <div className="flex justify-center">
            <Badge variant="brand" size="md">
              <Sparkles className="w-3.5 h-3.5 me-1.5 text-[#008102]" />
              {statsData.badge}
            </Badge>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A5F42] leading-tight py-1">
            {statsData.title}
          </h2>

          <p className="text-sm sm:text-base text-[#4A5E52] leading-relaxed max-w-2xl mx-auto">
            {statsData.subtitle}
          </p>
        </div>

        {/* Stats Cards Grid with card-zoom effect */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 max-w-5xl mx-auto">
          {visibleStats.map((stat) => {
            const IconComponent = iconMap[stat.icon] || Award;

            return (
              <div
                key={stat.id}
                className="card-zoom relative flex flex-col justify-between p-6 sm:p-7 rounded-2xl bg-white border border-[#DCE6D8] border-t-4 border-t-[#0A5F42] hover:border-t-[#C9A227] shadow-sm hover:shadow-xl hover:shadow-[#0A5F42]/8 transition-all duration-300 group"
              >
                {/* Top: Icon Badge */}
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-[#EAF2E7] border border-[#68912B]/20 flex items-center justify-center text-[#0A5F42] group-hover:bg-[#0A5F42] group-hover:text-white transition-colors duration-300">
                    <IconComponent className="w-4 h-4 sm:w-6 sm:h-6 shrink-0 transition-transform group-hover:scale-110" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#F7FAF5] text-[#0A5F42] border border-[#DCE6D8]">
                    {stat.id === "students" && "Al-Hamdulillah"}
                    {stat.id === "courses" && "Comprehensive"}
                    {stat.id === "faculty" && "Certified"}
                    {stat.id === "success" && "Verified"}
                    {stat.id === "sessions" && "Interactive"}
                  </span>
                </div>

                {/* Counter & Label */}
                <div className="space-y-1 mb-2">
                  <div className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#0A5F42] group-hover:text-[#008102] transition-colors">
                    <AnimatedNumber
                      target={stat.targetNumber}
                      suffix={stat.suffix}
                      startAnimation={hasAnimated}
                      locale={locale}
                    />
                  </div>

                  <h3 className="text-xs sm:text-lg font-bold text-[#1C2921] leading-snug pt-0.5">
                    {stat.label}
                  </h3>
                </div>

                {/* Description */}
                <p className="text-[11px] sm:text-xs text-[#4A5E52] leading-relaxed pt-2 border-t border-[#DCE6D8]/60 mt-auto line-clamp-2 sm:line-clamp-none">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
