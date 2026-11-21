"use client";

import React, { use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../../lib/auth-context";
import { ProtectedRoute } from "../../../../components/auth/ProtectedRoute";
import { Locale } from "@/lib/types";
import { BookOpen, LogOut, Home, GraduationCap, FileQuestion, ClipboardCheck, Award } from "lucide-react";

export default function TeacherPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user, logout } = useAuth();
  const router = useRouter();

  const isRtl = locale === "ur" || locale === "ar";

  const handleLogout = async () => {
    await logout();
    router.replace(`/${locale}/login`);
  };

  const navLabels = {
    ur: {
      portalTitle: "اساتذہ پورٹل",
      assignedCourses: "نامزد کورسز",
      questionBank: "بینکِ سوالات",
      exams: "امتحانات و ٹیسٹ",
      evaluation: "جانچ و مارکنگ",
      home: "مرکزی صفحہ",
      logout: "لاگ آؤٹ",
      roleTeacher: "استاذِ اکیڈمی",
    },
    ar: {
      portalTitle: "بوابة المدرسين",
      assignedCourses: "الدورات المكلفة",
      questionBank: "بنك الأسئلة",
      exams: "الامتحانات والاختبارات",
      evaluation: "التقييم والتصحيح",
      home: "الرئيسية",
      logout: "تسجيل الخروج",
      roleTeacher: "مدرس",
    },
    en: {
      portalTitle: "Faculty Portal",
      assignedCourses: "Assigned Courses",
      questionBank: "Question Bank",
      exams: "Examinations",
      evaluation: "Evaluation",
      home: "Main Site",
      logout: "Sign Out",
      roleTeacher: "Faculty",
    },
  }[locale];

  return (
    <ProtectedRoute
      allowedRoles={["TEACHER", "SUPER_ADMIN", "ADMIN", "ACADEMIC_MANAGER"]}
      locale={locale}
    >
      <div className="min-h-screen bg-[#F6F9F5] flex flex-col" dir={isRtl ? "rtl" : "ltr"}>
        {/* Top Navigation Bar */}
        <header className="bg-white border-b border-[#DCE6D8] sticky top-0 z-30 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href={`/${locale}`} className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white p-1 border border-[#DCE6D8] flex items-center justify-center">
                  <Image
                    src="/brand/logo.jpg"
                    alt="Noorul Huda Academy"
                    width={32}
                    height={32}
                    className="object-contain"
                  />
                </div>
                <div className="hidden sm:block">
                  <span className="font-extrabold text-[#0A5F42] text-sm sm:text-base leading-tight block">
                    {locale === "en" ? "Noorul Huda Academy" : "نور الہدیٰ اکیڈمی"}
                  </span>
                  <span className="text-[11px] font-semibold text-[#4A5E52] block">
                    {navLabels.portalTitle}
                  </span>
                </div>
              </Link>
            </div>

            <nav className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
              <Link
                href={`/${locale}/portal/teacher`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{navLabels.assignedCourses}</span>
              </Link>
              <Link
                href={`/${locale}/portal/teacher/question-bank`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
              >
                <FileQuestion className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{navLabels.questionBank}</span>
              </Link>
              <Link
                href={`/${locale}/portal/teacher/exams`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{navLabels.exams}</span>
              </Link>
              <Link
                href={`/${locale}/portal/teacher/exams/evaluation`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{navLabels.evaluation}</span>
              </Link>
              <Link
                href={`/${locale}`}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5] transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>{navLabels.home}</span>
              </Link>

              <div className="h-5 w-px bg-[#DCE6D8] mx-1" />

              {/* User Identity & Logout */}
              <div className="flex items-center gap-2">
                <div className="text-end hidden sm:block">
                  <div className="text-xs font-bold text-[#1C2921] truncate max-w-[140px]">
                    {user?.full_name || user?.email}
                  </div>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    {navLabels.roleTeacher}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  title={navLabels.logout}
                  className="p-2 rounded-lg text-[#4A5E52] hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </nav>
          </div>
        </header>

        {/* Portal Page Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  );
}
