"use client";

import React, { useState, useEffect } from "react";
import {
  AdminPaymentItem,
  Dictionary,
  Locale,
} from "../../../lib/types";
import { AdminVerifyPaymentModal } from "./AdminVerifyPaymentModal";
import { AdminRejectPaymentModal } from "./AdminRejectPaymentModal";
import { Button } from "../../ui/Button";
import {
  X,
  CreditCard,
  User,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Download,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  ZoomIn,
  Building,
  Smartphone,
  ShieldCheck,
} from "lucide-react";

interface AdminPaymentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: AdminPaymentItem | null;
  locale: Locale;
  dict: Dictionary;
  onPaymentUpdated: (updatedPayment: AdminPaymentItem) => void;
}

export const AdminPaymentDetailModal: React.FC<AdminPaymentDetailModalProps> = ({
  isOpen,
  onClose,
  payment,
  locale,
  dict,
  onPaymentUpdated,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.adminPayments;

  // Receipt streaming state
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMediaType, setReceiptMediaType] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [isLoadingReceipt, setIsLoadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);

  // Copy feedback
  const [copiedTrx, setCopiedTrx] = useState(false);

  // Action modals
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);

  // Fetch protected receipt as Blob
  useEffect(() => {
    let activeObjectUrl: string | null = null;

    if (isOpen && payment?.id && payment.receipt_image_path) {
      setIsLoadingReceipt(true);
      setReceiptError(null);
      setReceiptUrl(null);

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const endpoint = `${baseUrl}/api/v1/lms/admin/payments/${encodeURIComponent(payment.id)}/receipt`;

      fetch(endpoint, {
        method: "GET",
        credentials: "include",
      })
        .then(async (res) => {
          if (!res.ok) {
            let msg = `Failed to load receipt (${res.status})`;
            try {
              const err = await res.json();
              if (err.detail) msg = err.detail;
            } catch {
              // Not JSON
            }
            throw new Error(msg);
          }

          const disposition = res.headers.get("Content-Disposition") || "";
          let fname = `receipt-${payment.id}`;
          const match = disposition.match(/filename="?([^";]+)"?/i);
          if (match && match[1]) {
            fname = match[1];
          }
          setReceiptFileName(fname);

          const blob = await res.blob();
          const contentType =
            res.headers.get("Content-Type") || blob.type || "application/octet-stream";
          setReceiptMediaType(contentType);

          activeObjectUrl = URL.createObjectURL(blob);
          setReceiptUrl(activeObjectUrl);
        })
        .catch((err) => {
          setReceiptError(err?.message || "Failed to stream receipt.");
        })
        .finally(() => {
          setIsLoadingReceipt(false);
        });
    }

    return () => {
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [isOpen, payment?.id, payment?.receipt_image_path]);

  if (!isOpen || !payment) return null;

  const handleCopyTrx = () => {
    if (payment.transaction_reference) {
      navigator.clipboard.writeText(payment.transaction_reference);
      setCopiedTrx(true);
      setTimeout(() => setCopiedTrx(false), 2000);
    }
  };

  const getMethodBadge = (method: string) => {
    const m = (method || "").toUpperCase();
    if (m === "JAZZCASH") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-red-50 text-red-700 border border-red-200">
          <Smartphone className="w-3.5 h-3.5" />
          <span>JazzCash</span>
        </span>
      );
    }
    if (m === "EASYPAISA") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Smartphone className="w-3.5 h-3.5" />
          <span>Easypaisa</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
        <Building className="w-3.5 h-3.5" />
        <span>Bank Transfer</span>
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "").toUpperCase();
    if (s === "VERIFIED") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t?.statusVerified || "Verified"}</span>
        </span>
      );
    }
    if (s === "REJECTED") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-red-50 text-red-800 border border-red-200">
          <XCircle className="w-3.5 h-3.5 text-red-600" />
          <span>{t?.statusRejected || "Rejected"}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        <span>{t?.statusSubmitted || "Under Review"}</span>
      </span>
    );
  };

  const isPdf = receiptMediaType?.includes("pdf") || receiptFileName?.toLowerCase().endsWith(".pdf");

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto"
        dir={isRtl ? "rtl" : "ltr"}
        role="dialog"
        aria-modal="true"
      >
        <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE6D8] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-6 py-4 bg-[#F7FAF5] border-b border-[#DCE6D8] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100/70 text-[#0A5F42] flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base sm:text-lg text-[#1C2921]">
                  {t?.detailTitle || "Payment Submission Details"}
                </h3>
                <p className="text-xs text-[#4A5E52] font-mono">
                  ID: {payment.id}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {getStatusBadge(payment.status)}
              <button
                onClick={onClose}
                className="text-[#4A5E52] hover:text-[#1C2921] p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Modal Body: Two-column layout on desktop */}
          <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Metadata & Student Details */}
            <div className="lg:col-span-5 space-y-5">
              {/* Student Card */}
              <div className="bg-[#F7FAF5] rounded-xl p-4 border border-[#DCE6D8] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A5F42] uppercase tracking-wider">
                  <User className="w-4 h-4" />
                  <span>{t?.studentSection || "Student Information"}</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.studentName || "Name"}:</span>
                    <span className="font-bold text-[#1C2921]">
                      {payment.user?.full_name || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.studentEmail || "Email"}:</span>
                    <span className="font-mono text-[#1C2921] truncate max-w-[170px]" title={payment.user?.email}>
                      {payment.user?.email || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[#4A5E52]">User ID:</span>
                    <span className="font-mono text-[#4A5E52] text-[11px] truncate max-w-[170px]">
                      {payment.user_id}
                    </span>
                  </div>
                </div>
              </div>

              {/* Course Card */}
              <div className="bg-[#F7FAF5] rounded-xl p-4 border border-[#DCE6D8] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A5F42] uppercase tracking-wider">
                  <BookOpen className="w-4 h-4" />
                  <span>{t?.courseSection || "Course Information"}</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.courseTitle || "Course"}:</span>
                    <span className="font-bold text-[#1C2921] truncate max-w-[170px]" title={payment.course?.title || payment.course?.slug}>
                      {payment.course?.title || payment.course?.slug || payment.course_id}
                    </span>
                  </div>
                  {payment.enrollment_id && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-[#4A5E52]">Enrollment ID:</span>
                      <span className="font-mono text-[#4A5E52] text-[11px] truncate max-w-[170px]">
                        {payment.enrollment_id}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Transaction Card */}
              <div className="bg-[#F7FAF5] rounded-xl p-4 border border-[#DCE6D8] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A5F42] uppercase tracking-wider">
                  <CreditCard className="w-4 h-4" />
                  <span>{t?.paymentSection || "Transaction Information"}</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.paymentMethod || "Method"}:</span>
                    <div>{getMethodBadge(payment.payment_method)}</div>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.transactionRef || "TRX Ref"}:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#0A5F42]">
                        {payment.transaction_reference}
                      </span>
                      <button
                        onClick={handleCopyTrx}
                        className="p-1 rounded hover:bg-gray-200 transition-colors text-[#4A5E52]"
                        title={copiedTrx ? "Copied" : "Copy"}
                      >
                        {copiedTrx ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.amountPayable || "Amount"}:</span>
                    <span className="font-bold text-[#0A5F42] text-sm">
                      PKR {payment.amount_pkr.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                    <span className="text-[#4A5E52]">{t?.submittedAt || "Submitted"}:</span>
                    <span className="text-[#1C2921]">
                      {new Date(payment.created_at).toLocaleString(locale)}
                    </span>
                  </div>
                  {payment.verified_at && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-[#4A5E52]">{t?.verifiedAt || "Processed"}:</span>
                      <span className="text-[#1C2921]">
                        {new Date(payment.verified_at).toLocaleString(locale)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Admin / Reviewer Notes (if any) */}
              {payment.admin_notes && (
                <div className="bg-amber-50/80 rounded-xl p-4 border border-amber-200 space-y-1.5 text-xs">
                  <span className="font-bold text-amber-900 block">
                    {t?.adminNotes || "Administrative Feedback / Notes"}:
                  </span>
                  <p className="text-amber-800 leading-relaxed whitespace-pre-wrap">
                    {payment.admin_notes}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Protected Receipt Inspection */}
            <div className="lg:col-span-7 flex flex-col space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0A5F42] uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-4 h-4" />
                  <span>{t?.receiptPreview || "Proof Receipt Inspection"}</span>
                </span>

                {receiptUrl && (
                  <div className="flex items-center gap-2">
                    <a
                      href={receiptUrl}
                      download={receiptFileName || "payment-receipt"}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                      title={t?.downloadReceipt || "Download Receipt"}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t?.downloadReceipt || "Download"}</span>
                    </a>
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors"
                      title={t?.openReceiptTab || "Open in New Window"}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t?.openReceiptTab || "Open"}</span>
                    </a>
                  </div>
                )}
              </div>

              {/* Receipt Viewer Box */}
              <div className="flex-1 min-h-[320px] bg-gray-50 rounded-xl border border-[#DCE6D8] flex items-center justify-center p-4 relative overflow-hidden">
                {isLoadingReceipt && (
                  <div className="flex flex-col items-center gap-2 text-xs text-[#4A5E52]">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0A5F42]" />
                    <span>{t?.loadingReceipt || "Loading protected receipt..."}</span>
                  </div>
                )}

                {receiptError && !isLoadingReceipt && (
                  <div className="text-center p-4 text-xs text-red-600 space-y-1">
                    <AlertCircle className="w-6 h-6 mx-auto text-red-500" />
                    <p className="font-semibold">{t?.receiptLoadError || "Unable to load receipt file."}</p>
                    <p className="text-gray-500">{receiptError}</p>
                  </div>
                )}

                {!isLoadingReceipt && !receiptError && !receiptUrl && (
                  <div className="text-center p-4 text-xs text-gray-500 space-y-1">
                    <FileText className="w-8 h-8 mx-auto text-gray-400" />
                    <p>{t?.noReceiptAvailable || "No receipt file attached."}</p>
                  </div>
                )}

                {!isLoadingReceipt && !receiptError && receiptUrl && (
                  <>
                    {isPdf ? (
                      <div className="w-full h-full min-h-[380px] flex flex-col items-center justify-center">
                        <iframe
                          src={receiptUrl}
                          className="w-full h-full min-h-[380px] rounded-lg border border-gray-200"
                          title="PDF Receipt"
                        />
                      </div>
                    ) : (
                      <div className="relative group max-h-[460px] overflow-auto flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={receiptUrl}
                          alt="Student Payment Receipt"
                          className={`rounded-lg object-contain transition-transform duration-200 ${
                            isZoomed ? "scale-150 cursor-zoom-out" : "max-h-[440px] cursor-zoom-in"
                          }`}
                          onClick={() => setIsZoomed(!isZoomed)}
                        />
                        <button
                          onClick={() => setIsZoomed(!isZoomed)}
                          className="absolute bottom-3 right-3 bg-black/70 hover:bg-black text-white p-1.5 rounded-lg text-xs flex items-center gap-1 shadow-md transition-colors"
                          title={isZoomed ? "Zoom Out" : "Zoom In"}
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-[#F7FAF5] border-t border-[#DCE6D8] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#4A5E52] hover:bg-gray-200 transition-colors cursor-pointer"
            >
              {t?.closeBtn || "Close"}
            </button>

            {payment.status === "SUBMITTED" && (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsRejectOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{t?.confirmRejectBtn || "Reject Payment"}</span>
                </button>

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setIsVerifyOpen(true)}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {t?.confirmVerifyBtn || "Verify Payment"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Verification Modal */}
      {isVerifyOpen && (
        <AdminVerifyPaymentModal
          isOpen={isVerifyOpen}
          onClose={() => setIsVerifyOpen(false)}
          payment={payment}
          locale={locale}
          dict={dict}
          onVerified={(updated) => {
            onPaymentUpdated(updated);
            setIsVerifyOpen(false);
          }}
        />
      )}

      {/* Rejection Modal */}
      {isRejectOpen && (
        <AdminRejectPaymentModal
          isOpen={isRejectOpen}
          onClose={() => setIsRejectOpen(false)}
          payment={payment}
          locale={locale}
          dict={dict}
          onRejected={(updated) => {
            onPaymentUpdated(updated);
            setIsRejectOpen(false);
          }}
        />
      )}
    </>
  );
};
