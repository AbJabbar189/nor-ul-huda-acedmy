"use client";

import React, { useState } from "react";
import {
  AdminPaymentItem,
  Dictionary,
  Locale,
} from "../../../lib/types";
import { apiFetch, ApiError } from "../../../lib/api-client";
import { Button } from "../../ui/Button";
import {
  AlertTriangle,
  X,
  AlertCircle,
  Loader2,
  XCircle,
} from "lucide-react";

interface AdminRejectPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: AdminPaymentItem;
  locale: Locale;
  dict: Dictionary;
  onRejected: (payment: AdminPaymentItem) => void;
}

export const AdminRejectPaymentModal: React.FC<AdminRejectPaymentModalProps> = ({
  isOpen,
  onClose,
  payment,
  locale,
  dict,
  onRejected,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.adminPayments;

  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const isReasonValid = reason.trim().length >= 3;

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isReasonValid || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await apiFetch<AdminPaymentItem>(
        `/api/v1/lms/admin/payments/${encodeURIComponent(payment.id)}/reject`,
        {
          method: "POST",
          body: JSON.stringify({
            admin_notes: reason.trim(),
          }),
        }
      );

      const updatedPayment: AdminPaymentItem = {
        ...payment,
        status: response.status || "REJECTED",
        admin_notes: response.admin_notes || reason.trim(),
        verified_at: response.verified_at || new Date().toISOString(),
      };

      onRejected(updatedPayment);
      onClose();
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err?.message || "Failed to reject payment proof.");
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
      <div className="bg-white rounded-2xl shadow-2xl border border-red-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-red-50/80 border-b border-red-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-red-700">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="font-bold text-base sm:text-lg">
              {t?.rejectModalTitle || "Reject Payment Submission"}
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="text-[#4A5E52] hover:text-[#1C2921] p-1 rounded-lg hover:bg-red-100/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleReject} className="p-6 space-y-5">
          {/* Notice Banner */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p>
              {t?.rejectNotice ||
                "The student will be notified with your feedback and prompted to upload a valid receipt. Classroom access remains locked."}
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
              <span className="text-[#4A5E52]">{t?.colTrxRef || "TRX Ref"}:</span>
              <span className="font-mono font-bold text-red-700">
                {payment.transaction_reference}
              </span>
            </div>
            <div className="flex justify-between items-center py-0.5">
              <span className="text-[#4A5E52]">{t?.colAmount || "Amount"}:</span>
              <span className="font-bold text-[#1C2921]">
                PKR {payment.amount_pkr.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Mandatory Rejection Reason */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#1C2921]">
              {t?.rejectReasonLabel || "Mandatory Rejection Reason"}{" "}
              <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                t?.rejectReasonPlaceholder ||
                "e.g. Transaction reference does not match incoming ledger. Please re-upload clear proof."
              }
              rows={3}
              required
              minLength={3}
              maxLength={500}
              disabled={isSubmitting}
              className={`w-full text-xs rounded-xl border p-3 focus:outline-none focus:ring-2 transition-colors resize-none disabled:bg-gray-100 ${
                reason && !isReasonValid
                  ? "border-red-300 focus:ring-red-400"
                  : "border-[#DCE6D8] focus:ring-red-400 focus:border-red-500"
              }`}
            />
            {!isReasonValid && reason.length > 0 && (
              <p className="text-[11px] text-red-600">
                {t?.rejectReasonRequired ||
                  "Please enter a valid rejection reason (minimum 3 characters)."}
              </p>
            )}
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
            <button
              type="submit"
              disabled={!isReasonValid || isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t?.rejectingBtn || "Rejecting..."}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" />
                  <span>{t?.confirmRejectBtn || "Confirm Rejection"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
