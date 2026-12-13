"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { Locale } from "../../lib/types";
import { LogIn, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";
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
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlowServer, setIsSlowServer] = useState(false);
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

  const labels = {
    ur: {
      email: "ای میل ایڈریس",
      emailPlaceholder: "your.name@example.com",
      password: "پاس ورڈ",
      passwordPlaceholder: "••••••••",
      submit: "پورٹل میں لاگ ان کریں",
      submitting: "تصدیق کی جا رہی ہے...",
      slowHint: "سرور آن ہو رہا ہے، براہِ کرم 10–30 سیکنڈ انتظار فرمائیں...",
      defaultError: "ای میل یا پاس ورڈ درست نہیں ہے۔",
    },
    ar: {
      email: "البريد الإلكتروني",
      emailPlaceholder: "your.name@example.com",
      password: "كلمة المرور",
      passwordPlaceholder: "••••••••",
      submit: "تسجيل الدخول إلى البوابة",
      submitting: "جارٍ التحقق...",
      slowHint: "جارٍ تشغيل الخادم، يرجى الانتظار بضع ثوانٍ...",
      defaultError: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    },
    en: {
      email: "Email Address",
      emailPlaceholder: "your.name@example.com",
      password: "Password",
      passwordPlaceholder: "••••••••",
      submit: "Sign In to Portal",
      submitting: "Signing in...",
      slowHint: "Server is waking up, please wait a few seconds...",
      defaultError: "Invalid email or password.",
    },
  }[locale];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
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
    } catch {
      setError(labels.defaultError);
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-start" dir={isRtl ? "rtl" : "ltr"}>
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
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
          icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          className="w-full justify-center"
        >
          {isSubmitting ? labels.submitting : labels.submit}
        </Button>
      </div>
    </form>
  );
}
