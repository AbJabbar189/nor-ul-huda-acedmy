"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { Locale } from "../../lib/types";
import { apiFetch } from "../../lib/api-client";
import { LogIn, UserPlus, Loader2, AlertCircle, Eye, EyeOff, GraduationCap, BookOpen, ShieldCheck, LogOut, ArrowRight, ArrowLeft } from "lucide-react";
import { Button } from "../ui/Button";

/**
 * Validate and sanitize redirect URL to strictly prevent Open Redirect vulnerabilities.
 * Disallows:
 *  - External protocols (http:, https:, javascript:, data:, etc.)
 *  - Protocol-relative URLs (//evil.com)
 *  - Backslash variations (/\evil.com, \\evil.com)
 *  - Unsafe characters or control codes
 * Requires path to begin with /${locale}/ or be /${locale}.
 */
export function getSafeRedirect(redirect: string | null | undefined, locale: Locale): string | null {
  if (!redirect) return null;

  // Trim whitespace
  const trimmed = redirect.trim();
  if (!trimmed) return null;

  // Reject protocol-relative URLs, backslashes, schemes, and whitespace
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("\\") ||
    trimmed.includes(":") ||
    trimmed.includes("\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return null;
  }

  // Must strictly start with the active locale prefix
  const expectedPrefix = `/${locale}/`;
  if (!trimmed.startsWith(expectedPrefix) && trimmed !== `/${locale}`) {
    return null;
  }

  // Validate path and optional query string structure
  // Path segment: alphanumeric, hyphen, underscore, slash
  // Query segment: alphanumeric, hyphen, underscore, equals, ampersand, percent
  const safeUrlPattern = /^\/[a-zA-Z0-9_\-\/]+(\?[a-zA-Z0-9_\-=&%]*)?$/;
  if (!safeUrlPattern.test(trimmed)) {
    return null;
  }

  return trimmed;
}

interface LoginFormProps {
  locale: Locale;
}

export function LoginForm({ locale }: LoginFormProps) {
  const { user, isAuthenticated, login, logout } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [selectedRoleTab, setSelectedRoleTab] = useState<"STUDENT" | "TEACHER" | "ADMIN">("STUDENT");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlowServer, setIsSlowServer] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSubmitting) {
      setIsSlowServer(false);
      return;
    }
    const timer = setTimeout(() => setIsSlowServer(true), 4000);
    return () => clearTimeout(timer);
  }, [isSubmitting]);

  const isRtl = locale === "ur" || locale === "ar";
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;

  const isAdminUser =
    user?.roles?.includes("SUPER_ADMIN") ||
    user?.roles?.includes("ADMIN") ||
    user?.roles?.includes("ACADEMIC_MANAGER") ||
    user?.roles?.includes("FINANCE_MANAGER");
  const isTeacherUser = user?.roles?.includes("TEACHER");
  const activeDashboardUrl = isAdminUser
    ? `/${locale}/portal/admin`
    : isTeacherUser
    ? `/${locale}/portal/teacher`
    : `/${locale}/portal/student`;
  const activeRoleLabel = isAdminUser
    ? locale === "ur" ? "انتظامیہ / ایڈمن" : locale === "ar" ? "الإدارة" : "Admin"
    : isTeacherUser
    ? locale === "ur" ? "استاد" : locale === "ar" ? "أستاذ" : "Teacher"
    : locale === "ur" ? "طالب علم" : locale === "ar" ? "طالب" : "Student";

  const labels = {
    ur: {
      email: "ای میل ایڈریس",
      emailPlaceholder: "your.name@example.com",
      password: "پاس ورڈ",
      passwordPlaceholder: "••••••••",
      submit: "پورٹل میں لاگ ان کریں",
      submitting: "تصدیق کی جا رہی ہے...",
      registerTab: "نیا اکاؤنٹ بنائیں",
      loginTab: "لاگ ان",
      fullName: "مکمل نام",
      fullNamePlaceholder: "اپنا مکمل نام لکھیں",
      registerSubmit: "طالب علم اکاؤنٹ بنائیں",
      registerSubmitting: "اکاؤنٹ بنایا جا رہا ہے...",
      registerError: "اکاؤنٹ بنانے میں مسئلہ پیش آیا۔ براہِ کرم دوبارہ کوشش کریں۔",
      slowHint: "سرور آن ہو رہا ہے، براہِ کرم 10–30 سیکنڈ انتظار فرمائیں...",
      defaultError: "ای میل یا پاس ورڈ درست نہیں ہے۔",
      alreadyInTitle: "آپ پہلے سے لاگ ان ہیں",
      openDashboard: "اپنے ڈیش بورڈ پر جائیں",
      switchAccount: "لاگ آؤٹ کر کے اکاؤنٹ بدلیں",
      tabs: { STUDENT: "طالب علم", TEACHER: "استاد", ADMIN: "ایڈمن" },
      tabHints: {
        STUDENT: "کورسز، لیکچرز اور امتحانات تک رسائی کے لیے",
        TEACHER: "نئے کورسز، اسباق اور امتحانات کے انتظام کے لیے",
        ADMIN: "جائزہ قطار، مضامین، ادائیگیوں اور عملے کے لیے",
      },
    },
    ar: {
      email: "البريد الإلكتروني",
      emailPlaceholder: "your.name@example.com",
      password: "كلمة المرور",
      passwordPlaceholder: "••••••••",
      submit: "تسجيل الدخول إلى البوابة",
      submitting: "جارٍ التحقق...",
      registerTab: "إنشاء حساب جديد",
      loginTab: "تسجيل الدخول",
      fullName: "الاسم الكامل",
      fullNamePlaceholder: "أدخل اسمك الكامل",
      registerSubmit: "إنشاء حساب طالب",
      registerSubmitting: "جارٍ إنشاء الحساب...",
      registerError: "تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.",
      slowHint: "جارٍ تشغيل الخادم، يرجى الانتظار بضع ثوانٍ...",
      defaultError: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      alreadyInTitle: "أنت مسجل الدخول بالفعل",
      openDashboard: "الذهاب إلى لوحة التحكم",
      switchAccount: "تسجيل الخروج وتبديل الحساب",
      tabs: { STUDENT: "طالب", TEACHER: "أستاذ", ADMIN: "الإدارة" },
      tabHints: {
        STUDENT: "للوصول إلى الدورات والدروس والاختبارات",
        TEACHER: "لإدارة المقررات والمناهج والتقييمات",
        ADMIN: "لمراجعة الدورات والمقالات والمدفوعات",
      },
    },
    en: {
      email: "Email Address",
      emailPlaceholder: "your.name@example.com",
      password: "Password",
      passwordPlaceholder: "••••••••",
      submit: "Sign In to Portal",
      submitting: "Signing in...",
      registerTab: "Create Account",
      loginTab: "Sign In",
      fullName: "Full Name",
      fullNamePlaceholder: "Enter your full name",
      registerSubmit: "Create Student Account",
      registerSubmitting: "Creating account...",
      registerError: "Could not create account. Please try again.",
      slowHint: "Server is waking up, please wait a few seconds...",
      defaultError: "Invalid email or password.",
      alreadyInTitle: "You are already signed in",
      openDashboard: "Open My Dashboard",
      switchAccount: "Sign Out & Switch Account",
      tabs: { STUDENT: "Student", TEACHER: "Teacher", ADMIN: "Admin" },
      tabHints: {
        STUDENT: "Access your enrolled courses, lessons, and exams",
        TEACHER: "Manage courses, curriculum, and exam evaluations",
        ADMIN: "Review courses, articles, payments, and inquiries",
      },
    },
  }[locale];

  const handleLogoutAndSwitch = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Organized active-session view: eliminates confusion & 403 errors
  if (isAuthenticated && user) {
    return (
      <div className="space-y-4 text-center p-5 rounded-2xl bg-[#F4F8F3] border border-[#DCE6D8]" dir={isRtl ? "rtl" : "ltr"}>
        <div className="w-12 h-12 rounded-full bg-[#063A28] ring-2 ring-[#C9A227]/50 text-[#E3C878] mx-auto flex items-center justify-center font-bold text-lg">
          {user.full_name?.charAt(0)?.toUpperCase() || "U"}
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#68912B]">{labels.alreadyInTitle}</p>
          <h3 className="text-base font-bold text-[#0A5F42]">{user.full_name}</h3>
          <p className="text-xs text-[#4A5E52]" dir="ltr">{user.email}</p>
          <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-[#EAF2E7] border border-[#68912B]/30 text-[11px] font-semibold text-[#0A5F42]">
            {activeRoleLabel}
          </span>
        </div>

        <div className="space-y-2 pt-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => router.replace(activeDashboardUrl)}
            icon={<ForwardArrow className="w-4 h-4" />}
            className="w-full justify-center rounded-full"
          >
            {labels.openDashboard}
          </Button>
          <button
            type="button"
            onClick={handleLogoutAndSwitch}
            disabled={isLoggingOut}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-[#DCE6D8] bg-white text-xs font-semibold text-[#4A5E52] hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors"
          >
            {isLoggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
            <span>{labels.switchAccount}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (selectedRoleTab === "STUDENT" && isRegisterMode) {
        await apiFetch("/api/v1/auth/register", {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: cleanEmail,
            password,
          }),
        });
      }

      const res = await login(cleanEmail, password);
      if (!res.success) {
        setError(res.error || labels.defaultError);
        setIsSubmitting(false);
        return;
      }

      // Safe role-based redirect directly to the user's own dashboard
      const safeRedirect = getSafeRedirect(redirectParam, locale);
      if (safeRedirect) {
        router.replace(safeRedirect);
      } else if (res.primaryRole === "ADMIN") {
        router.replace(`/${locale}/portal/admin`);
      } else if (res.primaryRole === "TEACHER") {
        router.replace(`/${locale}/portal/teacher`);
      } else {
        router.replace(`/${locale}/portal/student`);
      }
    } catch (err: any) {
      setError(
        err?.detail ||
          (selectedRoleTab === "STUDENT" && isRegisterMode
            ? labels.registerError
            : labels.defaultError)
      );
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-start" dir={isRtl ? "rtl" : "ltr"}>
      {/* Clean Role Selector Tabs */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#EAF2E7] border border-[#DCE6D8]">
          {(
            [
              { id: "STUDENT", icon: GraduationCap, label: labels.tabs.STUDENT },
              { id: "TEACHER", icon: BookOpen, label: labels.tabs.TEACHER },
              { id: "ADMIN", icon: ShieldCheck, label: labels.tabs.ADMIN },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = selectedRoleTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedRoleTab(tab.id);
                  if (tab.id !== "STUDENT") setIsRegisterMode(false);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-full text-xs font-bold transition-all ${
                  active
                    ? "bg-[#063A28] text-white shadow-xs ring-1 ring-[#C9A227]/50"
                    : "text-[#4A5E52] hover:text-[#0A5F42]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[#4A5E52] text-center">
          {labels.tabHints[selectedRoleTab]}
        </p>
      </div>

      {/* Student Sign In / Create Account Mode Switch */}
      {selectedRoleTab === "STUDENT" && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(false);
              setError(null);
            }}
            className={`px-3.5 py-1 rounded-full font-semibold border transition-colors ${
              !isRegisterMode
                ? "bg-[#EAF2E7] border-[#0A5F42]/40 text-[#0A5F42]"
                : "border-transparent text-[#4A5E52] hover:text-[#0A5F42]"
            }`}
          >
            {labels.loginTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(true);
              setError(null);
            }}
            className={`px-3.5 py-1 rounded-full font-semibold border transition-colors ${
              isRegisterMode
                ? "bg-[#EAF2E7] border-[#0A5F42]/40 text-[#0A5F42]"
                : "border-transparent text-[#4A5E52] hover:text-[#0A5F42]"
            }`}
          >
            {labels.registerTab}
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {selectedRoleTab === "STUDENT" && isRegisterMode && (
        <div>
          <label className="block text-xs font-semibold text-[#1C2921] mb-1.5">
            {labels.fullName}
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={labels.fullNamePlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] placeholder:text-[#4A5E52]/50 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] focus:bg-white transition-all"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#1C2921] mb-1.5">
          {labels.email}
        </label>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={labels.emailPlaceholder}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] placeholder:text-[#4A5E52]/50 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] focus:bg-white transition-all"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#1C2921] mb-1.5">
          {labels.password}
        </label>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={labels.passwordPlaceholder}
            className="w-full ps-3.5 pe-10 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] placeholder:text-[#4A5E52]/50 focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] focus:bg-white transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute end-3 top-1/2 -translate-y-1/2 text-[#4A5E52] hover:text-[#0A5F42] transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isSlowServer && isSubmitting && (
        <div className="p-2.5 rounded-lg bg-[#EAF2E7] border border-[#DCE6D8] text-xs text-[#0A5F42] text-center">
          {labels.slowHint}
        </div>
      )}

      <div className="pt-2">
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={isSubmitting}
          icon={
            isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : selectedRoleTab === "STUDENT" && isRegisterMode ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <LogIn className="w-4 h-4" />
            )
          }
          className="w-full justify-center"
        >
          {isSubmitting
            ? selectedRoleTab === "STUDENT" && isRegisterMode
              ? labels.registerSubmitting
              : labels.submitting
            : selectedRoleTab === "STUDENT" && isRegisterMode
            ? labels.registerSubmit
            : labels.submit}
        </Button>
      </div>
    </form>
  );
}
