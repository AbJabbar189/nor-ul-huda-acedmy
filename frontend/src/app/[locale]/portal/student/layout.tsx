"use client";

import React, { use, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../../../../lib/auth-context";
import { ProtectedRoute } from "../../../../components/auth/ProtectedRoute";
import { Locale } from "../../../../lib/types";
import { BookOpen, LogOut, Home, Receipt, ClipboardCheck } from "lucide-react";

function StudentNavLinks({
  locale,
  navLabels,
}: {
  locale: Locale;
  navLabels: {
    myCourses: string;
    enrollments: string;
    exams: string;
    home: string;
  };
}) {
  const pathname = usePathname();
  const isCoursesActive = pathname === `/${locale}/portal/student`;
  const isEnrollmentsActive = pathname.startsWith(`/${locale}/portal/student/enrollments`);
  const isExamsActive = pathname.startsWith(`/${locale}/portal/student/exams`);

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link
        href={`/${locale}/portal/student`}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          isCoursesActive
            ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
            : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
        }`}
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>{navLabels.myCourses}</span>
      </Link>

      <Link
        href={`/${locale}/portal/student/enrollments`}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          isEnrollmentsActive
            ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
            : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
        }`}
      >
        <Receipt className="w-3.5 h-3.5" />
        <span>{navLabels.enrollments}</span>
      </Link>

      <Link
        href={`/${locale}/portal/student/exams`}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          isExamsActive
            ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
            : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
        }`}
      >
        <ClipboardCheck className="w-3.5 h-3.5" />
        <span>{navLabels.exams}</span>
      </Link>

      <Link
        href={`/${locale}`}
        className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5] transition-colors"
      >
        <Home className="w-3.5 h-3.5" />
        <span>{navLabels.home}</span>
      </Link>
    </div>
  );
}

export default function StudentPortalLayout({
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
      portalTitle: "طلبہ پورٹل",
      myCourses: "میرے کورسز",
      enrollments: "داخلہ و فیس",
      exams: "امتحانات",
      home: "مرکزی صفحہ",
      logout: "لاگ آؤٹ",
      roleStudent: "طالب علم",
    },
    ar: {
      portalTitle: "بوابة الطالب",
      myCourses: "دوراتي التعليمية",
      enrollments: "التسجيل والمدفوعات",
      exams: "الامتحانات",
      home: "الرئيسية",
      logout: "تسجيل الخروج",
      roleStudent: "طالب",
    },
    en: {
      portalTitle: "Student Portal",
      myCourses: "My Courses",
      enrollments: "Enrollments & Payments",
      exams: "Examinations",
      home: "Main Site",
      logout: "Sign Out",
      roleStudent: "Student",
    },
  }[locale];

  return (
    <ProtectedRoute allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]} locale={locale}>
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

            <nav className="flex items-center gap-2 sm:gap-4">
              <Suspense fallback={<div className="h-8 w-32" />}>
                <StudentNavLinks locale={locale} navLabels={navLabels} />
              </Suspense>

              <div className="h-5 w-px bg-[#DCE6D8] mx-1" />

              {/* User Identity & Logout */}
              <div className="flex items-center gap-2">
                <div className="text-end hidden sm:block">
                  <div className="text-xs font-bold text-[#1C2921] truncate max-w-[140px]">
                    {user?.full_name || user?.email}
                  </div>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EAF2E7] text-[#0A5F42]">
                    {navLabels.roleStudent}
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
