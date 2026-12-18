"use client";

import React, { useState } from "react";
import { apiFetch } from "../../lib/api-client";
import { Locale } from "../../lib/types";
import { KeyRound, X, Loader2, CheckCircle2, AlertCircle, Eye, EyeOff } from "lucide-react";

interface ChangePasswordModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ locale, isOpen, onClose }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const isRtl = locale === "ur" || locale === "ar";
  const t = {
    ur: {
      title: "پاس ورڈ تبدیل کریں",
      subtitle: "اپنے اکاؤنٹ کی حفاظت کے لیے مضبوط نیا پاس ورڈ مقرر کریں (کم از کم 8 حروف)۔",
      currentLabel: "موجودہ پاس ورڈ",
      newLabel: "نیا پاس ورڈ",
      confirmLabel: "نئے پاس ورڈ کی تصدیق کریں",
      submit: "پاس ورڈ محفوظ کریں",
      submitting: "تبدیل کیا جا رہا ہے...",
      cancel: "بند کریں",
      mismatch: "نیا پاس ورڈ اور تصدیقی پاس ورڈ ایک جیسے نہیں ہیں۔",
      tooShort: "نیا پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔",
      successMsg: "آپ کا پاس ورڈ کامیابی سے تبدیل ہو گیا ہے!",
      genericError: "پاس ورڈ تبدیل کرنے میں مسئلہ پیش آیا۔",
    },
    ar: {
      title: "تغيير كلمة المرور",
      subtitle: "اختر كلمة مرور جديدة قوية لحماية حسابك (8 أحرف على الأقل).",
      currentLabel: "كلمة المرور الحالية",
      newLabel: "كلمة المرور الجديدة",
      confirmLabel: "تأكيد كلمة المرور الجديدة",
      submit: "حفظ كلمة المرور",
      submitting: "جارٍ الحفظ...",
      cancel: "إغلاق",
      mismatch: "كلمة المرور الجديدة وتأكيدها غير متطابقين.",
      tooShort: "يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.",
      successMsg: "تم تغيير كلمة المرور بنجاح!",
      genericError: "تعذر تغيير كلمة المرور. يرجى المحاولة مرة أخرى.",
    },
    en: {
      title: "Change Password",
      subtitle: "Choose a strong new password (minimum 8 characters) to keep your account secure.",
      currentLabel: "Current Password",
      newLabel: "New Password",
      confirmLabel: "Confirm New Password",
      submit: "Save New Password",
      submitting: "Updating...",
      cancel: "Close",
      mismatch: "New password and confirmation do not match.",
      tooShort: "New password must be at least 8 characters.",
      successMsg: "Your password has been updated successfully!",
      genericError: "Failed to change password. Please try again.",
    },
  }[locale];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword.length < 8) {
      setError(t.tooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.mismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err?.detail || err?.message || t.genericError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#DCE6D8] shadow-2xl overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] border border-[#C9A227]/40 text-[#0A5F42] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#0A5F42]">{t.title}</h3>
                <p className="text-xs text-[#4A5E52]">{t.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.cancel}
              className="p-1.5 rounded-lg text-[#4A5E52] hover:bg-[#EAF2E7] hover:text-[#0A5F42] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{t.successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                {t.currentLabel}
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full ps-3.5 pe-10 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((p) => !p)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-[#4A5E52] hover:text-[#0A5F42]"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                {t.newLabel}
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full ps-3.5 pe-10 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-[#4A5E52] hover:text-[#0A5F42]"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                {t.confirmLabel}
              </label>
              <input
                type={showNew ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] text-sm text-[#1C2921] focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42]"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-semibold text-[#4A5E52] hover:bg-[#F7FAF5]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#084c35] disabled:opacity-60 transition-colors"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isSubmitting ? t.submitting : t.submit}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
