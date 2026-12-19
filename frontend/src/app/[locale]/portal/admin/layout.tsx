"use client";

import React, { use, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../../../../lib/auth-context";
import { ProtectedRoute } from "../../../../components/auth/ProtectedRoute";
import { Locale } from "../../../../lib/types";
import { ClipboardCheck, LogOut, Home, ShieldCheck, CreditCard, Landmark, MessageSquare, GraduationCap, FileText, Star } from "lucide-react";

function AdminNavLinks({
  locale,
  navLabels,
  canReviewCourses,
  canManageFinance,
  canManageInquiries,
}: {
  locale: Locale;
  navLabels: any;
  canReviewCourses: boolean;
  canManageFinance: boolean;
  canManageInquiries: boolean;
}) {
  const pathname = usePathname();
  const isReviewsActive =
    pathname === `/${locale}/portal/admin` ||
    pathname.startsWith(`/${locale}/portal/admin/reviews`);
  const isStaffActive = pathname.startsWith(`/${locale}/portal/admin/staff`);
  const isArticlesActive = pathname.startsWith(`/${locale}/portal/admin/articles`);
  const isPaymentsActive = pathname.startsWith(`/${locale}/portal/admin/payments`);
  const isAccountsActive = pathname.startsWith(`/${locale}/portal/admin/payment-accounts`);
  const isInquiriesActive = pathname.startsWith(`/${locale}/portal/admin/inquiries`);
  const isTestimonialsActive = pathname.startsWith(`/${locale}/portal/admin/testimonials`);

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {canReviewCourses && (
        <>
          <Link
            href={`/${locale}/portal/admin`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isReviewsActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{navLabels.reviewQueue}</span>
          </Link>

          <Link
            href={`/${locale}/portal/admin/articles`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isArticlesActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{navLabels.articles}</span>
          </Link>

          <Link
            href={`/${locale}/portal/admin/staff`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isStaffActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{navLabels.staff}</span>
          </Link>
        </>
      )}

      {canManageInquiries && (
        <>
          <Link
            href={`/${locale}/portal/admin/inquiries`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isInquiriesActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{navLabels.inquiries}</span>
          </Link>

          <Link
            href={`/${locale}/portal/admin/testimonials`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isTestimonialsActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>{navLabels.testimonials}</span>
          </Link>
        </>
      )}

      {canManageFinance && (
        <>
          <Link
            href={`/${locale}/portal/admin/payments`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isPaymentsActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{navLabels.payments}</span>
          </Link>

          <Link
            href={`/${locale}/portal/admin/payment-accounts`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isAccountsActive
                ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5]"
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>{navLabels.paymentAccounts}</span>
          </Link>
        </>
      )}
    </div>
  );
}

export default function AdminPortalLayout({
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
      portalTitle: "ایڈمن پورٹل",
      reviewQueue: "جائزہ قطار",
      articles: "مقالات و مضامین",
      staff: "اساتذہ و عملہ",
      inquiries: "استفسارات و داخلہ",
      testimonials: "طلبہ کے تاثرات",
      payments: "ادائیگیاں",
      paymentAccounts: "ادائیگی کھاتے",
      home: "مرکزی صفحہ",
      logout: "لاگ آؤٹ",
      roleSuperAdmin: "سپر ایڈمن",
      roleAdmin: "انتظامیہ",
      roleAcademicManager: "اکیڈمک مینیجر",
      roleFinanceManager: "فنانس مینیجر",
      roleDefault: "انتظامی رکن",
    },
    ar: {
      portalTitle: "بوابة الإدارة",
      reviewQueue: "قائمة المراجعة",
      articles: "المقالات والمضامين",
      staff: "المعلمون والموظفون",
      inquiries: "الاستفسارات والقبول",
      testimonials: "آراء الطلاب",
      payments: "المدفوعات",
      paymentAccounts: "حسابات الدفع",
      home: "الرئيسية",
      logout: "تسجيل الخروج",
      roleSuperAdmin: "مشرف عام",
      roleAdmin: "إدارة",
      roleAcademicManager: "مدير أكاديمي",
      roleFinanceManager: "مدير مالي",
      roleDefault: "عضو إدارة",
    },
    en: {
      portalTitle: "Admin Portal",
      reviewQueue: "Review Queue",
      articles: "Articles & Blog",
      staff: "Faculty & Staff",
      inquiries: "Inquiries & Leads",
      testimonials: "Student Reviews",
      payments: "Payments",
      paymentAccounts: "Payment Accounts",
      home: "Main Site",
      logout: "Sign Out",
      roleSuperAdmin: "Super Admin",
      roleAdmin: "Administrator",
      roleAcademicManager: "Academic Manager",
      roleFinanceManager: "Finance Manager",
      roleDefault: "Staff",
    },
  }[locale];

  const getRoleLabel = () => {
    if (!user?.roles) return navLabels.roleDefault;
    if (user.roles.includes("SUPER_ADMIN")) return navLabels.roleSuperAdmin;
    if (user.roles.includes("ADMIN")) return navLabels.roleAdmin;
    if (user.roles.includes("FINANCE_MANAGER")) return navLabels.roleFinanceManager;
    if (user.roles.includes("ACADEMIC_MANAGER")) return navLabels.roleAcademicManager;
    return navLabels.roleDefault;
  };

  const roles = user?.roles || [];
  const canReviewCourses =
    roles.includes("SUPER_ADMIN") ||
    roles.includes("ADMIN") ||
    roles.includes("ACADEMIC_MANAGER");
  const canManageFinance =
    roles.includes("SUPER_ADMIN") ||
    roles.includes("ADMIN") ||
    roles.includes("FINANCE_MANAGER");
  const canManageInquiries =
    roles.includes("SUPER_ADMIN") ||
    roles.includes("ADMIN") ||
    roles.includes("ACADEMIC_MANAGER");

  return (
    <ProtectedRoute
      allowedRoles={["SUPER_ADMIN", "ADMIN", "ACADEMIC_MANAGER", "FINANCE_MANAGER"]}
      locale={locale}
    >
      <div className="min-h-screen bg-[#F6F9F5] flex flex-col" dir={isRtl ? "rtl" : "ltr"}>
        {/* Top Administrative Navigation Bar */}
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

            <nav className="flex items-center gap-1 sm:gap-2">
              <Suspense fallback={<div className="h-8 w-32" />}>
                <AdminNavLinks
                  locale={locale}
                  navLabels={navLabels}
                  canReviewCourses={canReviewCourses}
                  canManageFinance={canManageFinance}
                  canManageInquiries={canManageInquiries}
                />
              </Suspense>

              <Link
                href={`/${locale}`}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F6F9F5] transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>{navLabels.home}</span>
              </Link>

              <div className="h-5 w-px bg-[#DCE6D8] mx-1" />

              {/* Administrative Identity & Logout */}
              <div className="flex items-center gap-2">
                <div className="text-end hidden sm:block">
                  <div className="text-xs font-bold text-[#1C2921] truncate max-w-[150px]">
                    {user?.full_name || user?.email}
                  </div>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{getRoleLabel()}</span>
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  title={navLabels.logout}
                  className="p-2 rounded-lg text-[#4A5E52] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </nav>
          </div>
        </header>

        {/* Portal Page Main Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  );
}
