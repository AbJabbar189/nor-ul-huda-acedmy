"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Dictionary,
  Locale,
  LmsCourseDetailPublic,
  PaymentAccountConfigPublic,
  StudentEnrollmentData,
  StudentEnrollmentCourseInfo,
  PaymentSubmissionResult,
  EnrollmentDictionary,
} from "../../lib/types";
import { apiFetch } from "../../lib/api-client";
import { siteConfig } from "../../lib/config";
import { Button } from "../ui/Button";
import {
  X,
  CreditCard,
  Building,
  Smartphone,
  Copy,
  Check,
  Upload,
  FileText,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Clock,
  ArrowRight,
  ArrowLeft,
  Trash2,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: LmsCourseDetailPublic | StudentEnrollmentCourseInfo | any;
  locale: Locale;
  dict: Dictionary;
  existingEnrollment?: StudentEnrollmentData | null;
  onSuccess?: (payment: PaymentSubmissionResult) => void;
}

const defaultEnrollmentDict: EnrollmentDictionary = {
  enrollNow: "Enroll Now",
  enrollFree: "Enroll in Free Course",
  enrolling: "Enrolling...",
  continuePayment: "Continue Payment",
  paymentUnderReview: "Payment Under Review",
  paymentRejectedResubmit: "Payment Rejected — Resubmit Proof",
  continueLearning: "Continue Learning",
  alreadyEnrolled: "Already Enrolled",
  enrollmentSuspended: "Enrollment Suspended",
  courseCompleted: "Course Completed",
  checkoutTitle: "Course Enrollment & Payment",
  payableTuition: "Payable Tuition",
  originalPrice: "Original Fee",
  discountedPrice: "Discounted Fee",
  freeCourse: "Free Course",
  selectPaymentMethod: "Select Payment Method",
  accountTitle: "Account Title",
  accountNumber: "Account Number / ID",
  bankName: "Bank Name",
  copy: "Copy",
  copied: "Copied!",
  transferInstructionsTitle: "Payment Instructions",
  step1: "1. Transfer the exact payable amount to the selected account above.",
  step2: "2. Save the transaction receipt or confirmation screenshot.",
  step3: "3. Enter the transaction reference ID (TRX ID) and upload your proof below.",
  step4: "4. Full classroom access is activated immediately upon administrative verification.",
  transactionReferenceLabel: "Transaction Reference / ID (TRX ID)",
  transactionReferencePlaceholder: "e.g. 03001234567 or 1234567890",
  uploadReceiptLabel: "Payment Receipt / Screenshot",
  uploadPrompt: "Click to select or drag and drop file here",
  supportedFormats: "Supported formats: JPG, PNG, WEBP, PDF (Max 5 MB)",
  removeFile: "Remove File",
  changeFile: "Change File",
  submitPaymentProof: "Submit Payment Proof",
  submittingProof: "Submitting Proof...",
  successTitle: "Payment Proof Submitted Successfully!",
  successDesc:
    "Your payment proof has been submitted for administrative verification. Once verified, your course enrollment will be activated.",
  successNotice:
    "Please note: Full classroom access is unlocked only after administrative verification.",
  goToStudentPortal: "Go to Student Portal",
  close: "Close",
  noPaymentMethods:
    "No payment accounts are currently configured. Please contact the admissions office.",
  contactAdmissions: "Contact Admissions",
  previousRejectionNotice:
    "Notice: Your previous payment proof was rejected for the following reason:",
  pleaseResubmit:
    "Please review the feedback and upload a new receipt with a valid transaction reference.",
  fileSizeExceeded: "File size exceeds the 5 MB limit.",
  invalidFileType: "Invalid file type. Only JPG, PNG, WEBP, or PDF files are allowed.",
  missingReference: "Please enter the transaction reference.",
  missingReceipt: "Please upload the payment receipt.",
  freeEnrollmentSuccess: "Congratulations! You have successfully enrolled in this free course.",
};

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  onClose,
  course,
  locale,
  dict,
  existingEnrollment,
  onSuccess,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const t = dict.enrollment || defaultEnrollmentDict;

  // State
  const [accounts, setAccounts] = useState<PaymentAccountConfigPublic[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<string>("");
  const [txnRef, setTxnRef] = useState<string>("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const [isLoadingAccounts, setIsLoadingAccounts] = useState<boolean>(true);
  const [accountsError, setAccountsError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedPayment, setSubmittedPayment] =
    useState<PaymentSubmissionResult | null>(null);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Payable tuition calculation
  const isFree =
    course.price_pkr === 0 ||
    course.price_pkr == null ||
    (course.discount_price_pkr != null && course.discount_price_pkr === 0);
  const hasDiscount =
    course.discount_price_pkr != null &&
    course.price_pkr != null &&
    course.discount_price_pkr < course.price_pkr;
  const payableAmount = hasDiscount
    ? course.discount_price_pkr!
    : course.price_pkr || 0;

  // Localized Course Title
  const courseTitle =
    (locale === "ur" && course.title_ur) ||
    (locale === "ar" && course.title_ar) ||
    (locale === "en" && course.title_en) ||
    course.title ||
    course.title_ur ||
    course.title_en ||
    course.slug;

  // Fetch active payment accounts when modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsLoadingAccounts(true);
    setAccountsError(null);

    apiFetch<PaymentAccountConfigPublic[]>("/api/v1/lms/payment-accounts")
      .then((data) => {
        if (!isMounted) return;
        const activeAccounts = (data || []).filter((a) => a.is_active);
        setAccounts(activeAccounts);
        if (activeAccounts.length > 0) {
          setSelectedMethod(activeAccounts[0].method_code);
        }
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setAccountsError(
          err.detail || err.message || t.noPaymentMethods
        );
      })
      .finally(() => {
        if (isMounted) setIsLoadingAccounts(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, t.noPaymentMethods]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Cleanup object preview URL
  useEffect(() => {
    return () => {
      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }
    };
  }, [receiptPreview]);

  // Copy to clipboard helper
  const handleCopy = useCallback((text: string, fieldId: string) => {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedField(fieldId);
        setTimeout(() => setCopiedField(null), 2500);
      });
    } else {
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        setCopiedField(fieldId);
        setTimeout(() => setCopiedField(null), 2500);
      } catch (err) {
        console.error("Copy failed", err);
      }
      document.body.removeChild(textArea);
    }
  }, []);

  // File selection & validation
  const validateAndSetFile = (file: File) => {
    setSubmitError(null);

    const allowedMimes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];

    const ext = "." + (file.name.split(".").pop() || "").toLowerCase();

    if (!allowedMimes.includes(file.type) && !allowedExtensions.includes(ext)) {
      setSubmitError(t.invalidFileType);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSubmitError(t.fileSizeExceeded);
      return;
    }

    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview);
      setReceiptPreview(null);
    }

    setReceiptFile(file);
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setReceiptPreview(url);
    } else {
      setReceiptPreview(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveFile = () => {
    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview);
      setReceiptPreview(null);
    }
    setReceiptFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Submit payment proof
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedMethod) {
      setSubmitError(t.selectPaymentMethod);
      return;
    }

    const cleanRef = txnRef.trim();
    if (!cleanRef || cleanRef.length < 3) {
      setSubmitError(t.missingReference);
      return;
    }

    if (!receiptFile) {
      setSubmitError(t.missingReceipt);
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("course_id", course.id);
      formData.append("payment_method", selectedMethod);
      formData.append("transaction_reference", cleanRef);
      formData.append("receipt_file", receiptFile);

      const result = await apiFetch<PaymentSubmissionResult>(
        "/api/v1/lms/payments",
        {
          method: "POST",
          body: formData,
        }
      );

      setSubmittedPayment(result);
      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err: any) {
      setSubmitError(
        err.detail || err.message || "Failed to submit payment proof."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const currentAccount = accounts.find((a) => a.method_code === selectedMethod);

  // Method instructions in current locale
  const methodInstructions = currentAccount
    ? (locale === "ur" && currentAccount.instructions_ur) ||
      (locale === "ar" && currentAccount.instructions_ar) ||
      (locale === "en" && currentAccount.instructions_en) ||
      currentAccount.instructions_en ||
      currentAccount.instructions_ur ||
      null
    : null;

  const getMethodIcon = (code: string) => {
    switch (code) {
      case "JAZZCASH":
      case "EASYPAISA":
        return <Smartphone className="w-5 h-5" />;
      case "BANK_TRANSFER":
        return <Building className="w-5 h-5" />;
      default:
        return <CreditCard className="w-5 h-5" />;
    }
  };

  const getMethodLabel = (code: string) => {
    switch (code) {
      case "JAZZCASH":
        return "JazzCash";
      case "EASYPAISA":
        return "Easypaisa";
      case "BANK_TRANSFER":
        return locale === "ur"
          ? "بینک اکاؤنٹ (Bank Transfer)"
          : locale === "ar"
          ? "تحويل بنكي (Bank Transfer)"
          : "Bank Transfer";
      default:
        return code;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#DCE6D8] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0A5F42] text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10 text-white">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="checkout-modal-title"
                className="text-base sm:text-lg font-bold text-white leading-tight"
              >
                {t.checkoutTitle}
              </h2>
              <p className="text-xs text-[#EAF2E7] line-clamp-1 opacity-90">
                {courseTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t.close}
            data-testid="checkout-modal-close-btn"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 max-h-[calc(85vh-5rem)] overflow-y-auto space-y-6">
          {/* SUCCESS SCREEN */}
          {submittedPayment ? (
            <div
              data-testid="checkout-success-view"
              className="py-6 sm:py-8 text-center space-y-5 animate-in fade-in duration-300"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center border-2 border-[#DCE6D8] shadow-xs">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="text-xl sm:text-2xl font-black text-[#0A5F42]">
                  {t.successTitle}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                  {t.successDesc}
                </p>
              </div>

              {/* Receipt Summary Card */}
              <div className="p-4 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] text-xs space-y-2.5 max-w-md mx-auto text-start">
                <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                  <span className="text-[#4A5E52]">{t.payableTuition}:</span>
                  <span className="font-bold text-[#0A5F42] text-sm">
                    PKR {submittedPayment.amount_pkr.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                  <span className="text-[#4A5E52]">{t.selectPaymentMethod}:</span>
                  <span className="font-semibold text-[#1C2921]">
                    {getMethodLabel(submittedPayment.payment_method)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#DCE6D8]/60">
                  <span className="text-[#4A5E52]">{t.transactionReferenceLabel}:</span>
                  <span className="font-mono font-bold text-[#1C2921]">
                    {submittedPayment.transaction_reference}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-[#4A5E52]">Status:</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                    <Clock className="w-3 h-3" />
                    <span>{t.paymentUnderReview}</span>
                  </span>
                </div>
              </div>

              {/* Notice */}
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs text-start flex items-start gap-2 max-w-md mx-auto">
                <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                <p>{t.successNotice}</p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  variant="primary"
                  size="md"
                  href={`/${locale}/portal/student`}
                  data-testid="success-go-to-portal-btn"
                  className="w-full sm:w-auto justify-center"
                >
                  {t.goToStudentPortal}
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  onClick={onClose}
                  data-testid="success-close-modal-btn"
                  className="w-full sm:w-auto justify-center"
                >
                  {t.close}
                </Button>
              </div>
            </div>
          ) : (
            /* CHECKOUT WORKFLOW FORM */
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Previous Rejection Alert */}
              {existingEnrollment?.status === "PAYMENT_REJECTED" && (
                <div
                  data-testid="previous-rejection-alert"
                  className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-bold text-red-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{t.previousRejectionNotice}</span>
                  </div>
                  {existingEnrollment.latest_payment_notes && (
                    <p className="p-2.5 rounded-lg bg-white/80 border border-red-200 font-medium text-red-800">
                      "{existingEnrollment.latest_payment_notes}"
                    </p>
                  )}
                  <p className="text-red-700/90">{t.pleaseResubmit}</p>
                </div>
              )}

              {/* Course & Pricing Summary Card */}
              <div className="p-4 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DCE6D8]">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0A5F42] bg-[#EAF2E7] px-2 py-0.5 rounded-sm">
                      {course.level}
                    </span>
                    <h3 className="text-base font-bold text-[#1C2921] mt-1">
                      {courseTitle}
                    </h3>
                    {course.instructor_name && (
                      <p className="text-xs text-[#4A5E52]">
                        {course.instructor_name}
                      </p>
                    )}
                  </div>
                  {/* Tuition Amount */}
                  <div className="text-start sm:text-end">
                    <span className="text-[11px] text-[#4A5E52] block">
                      {t.payableTuition}
                    </span>
                    {hasDiscount ? (
                      <div className="flex sm:flex-col items-baseline sm:items-end gap-1.5">
                        <span className="line-through text-xs text-gray-400">
                          PKR {course.price_pkr?.toLocaleString()}
                        </span>
                        <span className="text-xl font-black text-[#0A5F42]">
                          PKR {payableAmount.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xl font-black text-[#0A5F42]">
                        PKR {payableAmount.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Loading Accounts State */}
              {isLoadingAccounts ? (
                <div className="py-8 text-center space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0A5F42] mx-auto" />
                  <p className="text-xs text-[#4A5E52]">Loading payment methods...</p>
                </div>
              ) : accounts.length === 0 ? (
                /* NO ACCOUNTS AVAILABLE STATE */
                <div
                  data-testid="no-payment-methods-alert"
                  className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center space-y-3"
                >
                  <AlertCircle className="w-7 h-7 mx-auto text-amber-600" />
                  <p className="text-sm font-semibold">{t.noPaymentMethods}</p>
                  {siteConfig.whatsappNumber && (
                    <Button
                      variant="whatsapp"
                      size="sm"
                      href={`https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(
                        `Admissions inquiry regarding payment for course: ${courseTitle}`
                      )}`}
                      external
                      className="mx-auto"
                    >
                      {t.contactAdmissions}
                    </Button>
                  )}
                </div>
              ) : (
                /* PAYMENT METHODS TABS & DETAILS */
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1C2921] mb-2">
                      {t.selectPaymentMethod}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {accounts.map((acc) => {
                        const isSelected = selectedMethod === acc.method_code;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => setSelectedMethod(acc.method_code)}
                            data-testid={`payment-method-btn-${acc.method_code.toLowerCase()}`}
                            className={`p-3 rounded-xl border text-start transition-all flex items-center gap-2.5 ${
                              isSelected
                                ? "border-[#0A5F42] bg-[#EAF2E7] text-[#0A5F42] shadow-xs ring-1 ring-[#0A5F42]"
                                : "border-[#DCE6D8] bg-white text-[#1C2921] hover:border-[#0A5F42]/50 hover:bg-[#F7FAF5]"
                            }`}
                          >
                            <span className="p-2 rounded-lg bg-white border border-[#DCE6D8] shrink-0 text-[#0A5F42]">
                              {getMethodIcon(acc.method_code)}
                            </span>
                            <div className="overflow-hidden">
                              <span className="text-xs font-bold block line-clamp-1">
                                {getMethodLabel(acc.method_code)}
                              </span>
                              {acc.bank_name && (
                                <span className="text-[10px] text-[#4A5E52] block line-clamp-1">
                                  {acc.bank_name}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* ACTIVE PAYMENT ACCOUNT DETAILS CARD */}
                  {currentAccount && (
                    <div
                      data-testid="account-details-card"
                      className="p-4 rounded-xl bg-white border border-[#0A5F42]/30 shadow-xs space-y-3.5 animate-in fade-in duration-150"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {/* Account Title */}
                        <div className="space-y-1">
                          <span className="text-[#4A5E52] block">
                            {t.accountTitle}
                          </span>
                          <span className="font-bold text-[#1C2921] text-sm block">
                            {currentAccount.account_title}
                          </span>
                        </div>

                        {/* Account Number / Identifier with Copy Button */}
                        <div className="space-y-1">
                          <span className="text-[#4A5E52] block">
                            {t.accountNumber}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span
                              data-testid="account-number-text"
                              className="font-mono font-bold text-sm text-[#0A5F42] bg-[#EAF2E7] px-2 py-0.5 rounded-md break-all"
                            >
                              {currentAccount.account_identifier ||
                                currentAccount.account_number_masked}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  currentAccount.account_identifier ||
                                    currentAccount.account_number_masked,
                                  "acc-num"
                                )
                              }
                              data-testid="copy-account-btn"
                              title={t.copy}
                              className="p-1.5 rounded-md border border-[#DCE6D8] text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors shrink-0"
                            >
                              {copiedField === "acc-num" ? (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-[#008102]">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{t.copied}</span>
                                </span>
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Bank Name if Applicable */}
                        {currentAccount.bank_name && (
                          <div className="space-y-1 sm:col-span-2">
                            <span className="text-[#4A5E52] block">
                              {t.bankName}
                            </span>
                            <span className="font-semibold text-[#1C2921]">
                              {currentAccount.bank_name}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Custom Localized Method Instructions */}
                      {methodInstructions && (
                        <div className="p-2.5 rounded-lg bg-[#F7FAF5] border border-[#DCE6D8] text-xs text-[#4A5E52]">
                          <p className="whitespace-pre-line leading-relaxed">
                            {methodInstructions}
                          </p>
                        </div>
                      )}

                      {/* Step-by-Step Payment Instructions */}
                      <div className="pt-2 border-t border-[#DCE6D8] space-y-1.5 text-xs text-[#4A5E52]">
                        <span className="font-bold text-[#1C2921] block">
                          {t.transferInstructionsTitle}
                        </span>
                        <ul className="space-y-1 list-none pl-0">
                          <li>{t.step1}</li>
                          <li>{t.step2}</li>
                          <li>{t.step3}</li>
                          <li className="text-[#0A5F42] font-semibold">
                            {t.step4}
                          </li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* PAYMENT PROOF FORM FIELDS */}
                  <div className="pt-2 space-y-4">
                    {/* Transaction Reference Input */}
                    <div>
                      <label
                        htmlFor="transaction-reference"
                        className="block text-xs font-bold text-[#1C2921] mb-1"
                      >
                        {t.transactionReferenceLabel}{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="transaction-reference"
                        type="text"
                        value={txnRef}
                        onChange={(e) => setTxnRef(e.target.value)}
                        placeholder={t.transactionReferencePlaceholder}
                        disabled={isSubmitting}
                        data-testid="transaction-reference-input"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] text-sm text-[#1C2921] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0A5F42] focus:border-transparent transition-all"
                      />
                    </div>

                    {/* Receipt Upload Dropzone */}
                    <div>
                      <label className="block text-xs font-bold text-[#1C2921] mb-1">
                        {t.uploadReceiptLabel}{" "}
                        <span className="text-red-500">*</span>
                      </label>

                      {!receiptFile ? (
                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                          data-testid="receipt-dropzone"
                          className={`p-6 border-2 border-dashed rounded-xl text-center cursor-pointer transition-all ${
                            isDragging
                              ? "border-[#0A5F42] bg-[#EAF2E7]"
                              : "border-[#DCE6D8] hover:border-[#0A5F42]/60 bg-[#F7FAF5] hover:bg-white"
                          }`}
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                            onChange={handleFileChange}
                            data-testid="receipt-file-input"
                            className="hidden"
                          />
                          <Upload className="w-8 h-8 text-[#0A5F42] mx-auto mb-2 opacity-80" />
                          <p className="text-xs font-semibold text-[#1C2921]">
                            {t.uploadPrompt}
                          </p>
                          <p className="text-[11px] text-[#4A5E52] mt-1">
                            {t.supportedFormats}
                          </p>
                        </div>
                      ) : (
                        /* Selected File Preview Box */
                        <div
                          data-testid="selected-file-preview"
                          className="p-3.5 rounded-xl border border-[#DCE6D8] bg-white flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            {receiptPreview ? (
                              <img
                                src={receiptPreview}
                                alt="Receipt Preview"
                                className="w-12 h-12 object-cover rounded-lg border border-[#DCE6D8] shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-[#EAF2E7] border border-[#DCE6D8] flex items-center justify-center shrink-0 text-[#0A5F42]">
                                <FileText className="w-6 h-6" />
                              </div>
                            )}
                            <div className="overflow-hidden">
                              <p className="text-xs font-bold text-[#1C2921] truncate">
                                {receiptFile.name}
                              </p>
                              <p className="text-[11px] text-[#4A5E52]">
                                {(receiptFile.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleRemoveFile}
                              disabled={isSubmitting}
                              data-testid="remove-file-btn"
                              title={t.removeFile}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Submission Error Alert */}
                    {submitError && (
                      <div
                        data-testid="submit-error-alert"
                        className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{submitError}</span>
                      </div>
                    )}

                    {/* Submit Button */}
                    <div className="pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={
                          isSubmitting ||
                          !txnRef.trim() ||
                          !receiptFile ||
                          accounts.length === 0
                        }
                        data-testid="submit-proof-btn"
                        className="w-full justify-center"
                      >
                        {isSubmitting ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>{t.submittingProof}</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span>{t.submitPaymentProof}</span>
                            <ArrowIcon className="w-4 h-4" />
                          </span>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentCheckoutModal;
