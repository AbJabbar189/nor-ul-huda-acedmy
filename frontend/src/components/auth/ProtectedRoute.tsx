"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../lib/auth-context";
import { Locale } from "../../lib/types";
import { ShieldAlert, Loader2, KeyRound, LogOut } from "lucide-react";
import { ChangePasswordModal } from "./ChangePasswordModal";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
  locale: Locale;
}

function ProtectedRouteContent({ children, allowedRoles, locale }: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const redirectUrl = `/${locale}/login?redirect=${encodeURIComponent(pathname || `/${locale}`)}`;
      router.replace(redirectUrl);
    }
  }, [isLoading, isAuthenticated, router, locale, pathname]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-10 h-10 text-[#0A5F42] animate-spin" />
        <p className="text-sm font-medium text-[#4A5E52]">
          {locale === "ur" ? "تصدیق ہو رہی ہے..." : locale === "ar" ? "جارٍ التحقق..." : "Verifying session..."}
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null; // Will redirect via useEffect
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasRole = allowedRoles.some((role) => user.roles.includes(role));
    if (!hasRole) {
      const isRtl = locale === "ur" || locale === "ar";
      return (
        <div className="min-h-[60vh] max-w-lg mx-auto flex flex-col items-center justify-center text-center p-6 space-y-4" dir={isRtl ? "rtl" : "ltr"}>
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#1C2921]">
            {locale === "ur" ? "غیر مجاز رسائی (403)" : locale === "ar" ? "وصول غير مصرح به (403)" : "Unauthorized Access (403)"}
          </h2>
          <p className="text-sm text-[#4A5E52] leading-relaxed">
            {locale === "ur"
              ? "آپ کے اکاؤنٹ کے پاس اس پورٹل تک رسائی کا اختیار نہیں ہے۔ براہ کرم اپنے مخصوص پورٹل سے رجوع فرمائیں۔"
              : locale === "ar"
              ? "حسابك لا يملك صلاحية الوصول إلى هذه البوابة. يرجى التوجه إلى البوابة المخصصة لك."
              : "Your account does not hold permission to access this portal. Please navigate to your authorized section."}
          </p>
          <div className="pt-2">
            <Link
              href={`/${locale}`}
              className="inline-flex items-center px-4 py-2 rounded-xl bg-[#0A5F42] text-white text-sm font-semibold hover:bg-[#074631] transition-colors"
            >
              {locale === "ur" ? "مرکزی صفحہ پر جائیں" : locale === "ar" ? "العودة إلى الصفحة الرئيسية" : "Return to Home"}
            </Link>
          </div>
        </div>
      );
    }
  }

  const isRtl = locale === "ur" || locale === "ar";
  const accountLabels = {
    ur: { changePwd: "پاس ورڈ بدلیں", signOut: "لاگ آؤٹ" },
    ar: { changePwd: "تغيير كلمة المرور", signOut: "تسجيل الخروج" },
    en: { changePwd: "Change Password", signOut: "Sign Out" },
  }[locale];

  return (
    <>
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="bg-[#F4F8F3] border-b border-[#DCE6D8] px-4 sm:px-6 lg:px-8 py-2"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#4A5E52]">
            <span className="font-bold text-[#0A5F42]">{user.full_name}</span>
            <span className="hidden sm:inline text-[#4A5E52]/70" dir="ltr">
              ({user.email})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#DCE6D8] text-[#0A5F42] font-semibold hover:bg-[#EAF2E7] hover:border-[#C9A227]/50 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>{accountLabels.changePwd}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.replace(`/${locale}/login`);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#DCE6D8] text-[#4A5E52] hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{accountLabels.signOut}</span>
            </button>
          </div>
        </div>
      </div>
      {children}
      <ChangePasswordModal
        locale={locale}
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </>
  );
}

export function ProtectedRoute(props: ProtectedRouteProps) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-10 h-10 text-[#0A5F42] animate-spin" />
        </div>
      }
    >
      <ProtectedRouteContent {...props} />
    </React.Suspense>
  );
}
