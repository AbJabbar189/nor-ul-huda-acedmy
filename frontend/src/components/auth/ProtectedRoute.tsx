"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../lib/auth-context";
import { Locale } from "../../lib/types";
import { ShieldAlert, Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
  locale: Locale;
}

function ProtectedRouteContent({ children, allowedRoles, locale }: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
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

  return <>{children}</>;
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
