"use client";

import React, { useState } from "react";
import {
  AdminPaymentItem,
  Dictionary,
  Locale,
  AdminPaymentsDictionary,
} from "../../../lib/types";
import { apiFetch, ApiError } from "../../../lib/api-client";
import { Button } from "../../ui/Button";
import {
  ShieldCheck,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
  GraduationCap,
} from "lucide-react";

interface AdminVerifyPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: AdminPaymentItem;
  locale: Locale;
  dict: Dictionary;
  onVerified: (payment: AdminPaymentItem) => void;
}

export const AdminVerifyPaymentModal: React.FC<AdminVerifyPaymentModalProps> = ({
  isOpen,
  onClose,
  payment,
  locale,
  dict,
  onVerified,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.adminPayments;

  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await apiFetch<AdminPaymentItem>(
        `/api/v1/lms/admin/payments/${encodeURIComponent(payment.id)}/verify`,
        {
          method: "POST",
          body: JSON.stringify({
            admin_notes: notes.trim() || undefined,
          }),
        }
      );

      // Merge verified payment status
      const updatedPayment: AdminPaymentItem = {
        ...payment,
        status: response.status || "VERIFIED",
        admin_notes: response.admin_notes || notes.trim() || payment.admin_notes,
        verified_at: response.verified_at || new Date().toISOString(),
      };

      onVerified(updatedPayment);
      onClose();
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err?.message || "Failed to verify payment proof.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE6D8] w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-[#0A5F42]">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-base sm:text-lg">
              {t?.verifyModalTitle || "Verify Payment & Activate Enrollment"}
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="text-[#4A5E52] hover:text-[#1C2921] p-1 rounded-lg hover:bg-emerald-100/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleVerify} className="p-6 space-y-5">
          {/* Notice Banner */}
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2.5 leading-relaxed">
            <GraduationCap className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>
              {t?.verifyNotice ||
                "Verifying this payment immediately transitions the student enrollment to ACTIVE and unlocks access to the course classroom."}
            </p>
          </div>

          {/* Payment Summary */}
          <div className="bg-[#F7FAF5] rounded-xl p-3.5 border border-[#DCE6D8] space-y-2 text-xs">
            <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/60">
              <span className="text-[#4A5E52]">{t?.colStudent || "Student"}:</span>
              <span className="font-bold text-[#1C2921]">
                {payment.user?.full_name || payment.user?.email || payment.user_id}
              </span>
            </div>
            <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/60">
              <span className="text-[#4A5E52]">{t?.colCourse || "Course"}:</span>
              <span className="font-semibold text-[#1C2921] truncate max-w-[220px]">
                {payment.course?.title || payment.course?.slug || payment.course_id}
              </span>
            </div>
            <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/60">
              <span className="text-[#4A5E52]">{t?.colTrxRef || "TRX Ref"}:</span>
              <span className="font-mono font-bold text-[#0A5F42]">
                {payment.transaction_reference}
              </span>
            </div>
            <div className="flex justify-between items-center py-0.5">
              <span className="text-[#4A5E52]">{t?.colAmount || "Amount"}:</span>
              <span className="font-bold text-[#0A5F42] text-sm">
                PKR {payment.amount_pkr.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Optional Admin Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#1C2921]">
              {t?.verifyNotesLabel || "Administrative Notes (Optional)"}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                t?.verifyNotesPlaceholder ||
                "e.g. Funds verified in official bank statement."
              }
              rows={2}
              maxLength={500}
              disabled={isSubmitting}
              className="w-full text-xs rounded-xl border border-[#DCE6D8] p-3 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors resize-none disabled:bg-gray-100"
            />
          </div>

          {/* Error Alert */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#4A5E52] hover:bg-gray-100 transition-colors cursor-pointer"
            >
              {t?.cancelBtn || "Cancel"}
            </button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting}
              icon={
                isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )
              }
            >
              {isSubmitting
                ? t?.verifyingBtn || "Verifying..."
                : t?.confirmVerifyBtn || "Confirm Verification"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
