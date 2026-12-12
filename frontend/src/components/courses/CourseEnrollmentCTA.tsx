"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Dictionary,
  Locale,
  LmsCourseDetailPublic,
  StudentEnrollmentData,
  EnrollmentResponseData,
  PaymentSubmissionResult,
  EnrollmentDictionary,
} from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { apiFetch } from "../../lib/api-client";
import { Button } from "../ui/Button";
import { PaymentCheckoutModal } from "./PaymentCheckoutModal";
import {
  BookOpen,
  CreditCard,
  Clock,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";

interface CourseEnrollmentCTAProps {
  course: LmsCourseDetailPublic;
  locale: Locale;
  dict: Dictionary;
  className?: string;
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

export const CourseEnrollmentCTA: React.FC<CourseEnrollmentCTAProps> = ({
  course,
  locale,
  dict,
  className = "",
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const t = dict.enrollment || defaultEnrollmentDict;

  // State
  const [enrollment, setEnrollment] = useState<StudentEnrollmentData | null>(null);
  const [isLoadingEnrollment, setIsLoadingEnrollment] = useState<boolean>(false);
  const [isEnrollingFree, setIsEnrollingFree] = useState<boolean>(false);
  const [freeSuccessMessage, setFreeSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);

  // Price calculations
  const isFree =
    course.price_pkr === 0 ||
    course.price_pkr == null ||
    (course.discount_price_pkr != null && course.discount_price_pkr === 0);

  // Fetch student enrollment status if authenticated
  const fetchStudentEnrollment = useCallback(async () => {
    if (!isAuthenticated) {
      setEnrollment(null);
      return;
    }

    setIsLoadingEnrollment(true);
    try {
      const enrollments = await apiFetch<StudentEnrollmentData[]>(
        "/api/v1/lms/student/enrollments"
      );
      const myEnrollment = (enrollments || []).find(
        (e) => e.course_id === course.id || e.course?.slug === course.slug
      );
      setEnrollment(myEnrollment || null);
    } catch {
      // In case of error (e.g. non-student role or network), keep enrollment as null
      setEnrollment(null);
    } finally {
      setIsLoadingEnrollment(false);
    }
  }, [isAuthenticated, course.id, course.slug]);

  useEffect(() => {
    fetchStudentEnrollment();
  }, [fetchStudentEnrollment]);

  // Open checkout modal if query param ?checkout=true is present and user is authenticated and not active
  useEffect(() => {
    if (
      searchParams.get("checkout") === "true" &&
      isAuthenticated &&
      !isFree &&
      enrollment?.status !== "ACTIVE"
    ) {
      setIsCheckoutOpen(true);
    }
  }, [searchParams, isAuthenticated, isFree, enrollment?.status]);

  // Handler: Unauthenticated click -> redirect to login
  const handleUnauthenticatedClick = () => {
    const returnUrl = `/${locale}/courses/${course.slug}${
      isFree ? "" : "?checkout=true"
    }`;
    router.push(
      `/${locale}/login?redirect=${encodeURIComponent(returnUrl)}`
    );
  };

  // Handler: Free course enrollment
  const handleFreeEnrollment = async () => {
    setActionError(null);
    setFreeSuccessMessage(null);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(course.id);
    if (!isUuid) {
      router.push(`/${locale}/contact?course=${encodeURIComponent(course.slug)}&type=PRE_REGISTRATION`);
      return;
    }
    setIsEnrollingFree(true);

    try {
      const res = await apiFetch<EnrollmentResponseData>(
        "/api/v1/lms/enrollments",
        {
          method: "POST",
          body: JSON.stringify({ course_id: course.id }),
        }
      );

      // Re-fetch enrollment or construct local state
      if (res.status === "ACTIVE") {
        setFreeSuccessMessage(t.freeEnrollmentSuccess);
        setEnrollment({
          id: res.id,
          course_id: res.course_id,
          status: "ACTIVE",
          enrolled_at: res.enrolled_at,
          created_at: res.created_at,
          course: {
            id: course.id,
            title: course.title,
            slug: course.slug,
            level: course.level,
            payable_amount: 0,
          },
        });
      }
    } catch (err: any) {
      if (err?.status === 404) {
        router.push(`/${locale}/contact?course=${encodeURIComponent(course.slug)}&type=PRE_REGISTRATION`);
        return;
      }
      setActionError(
        err.detail || err.message || "Failed to complete enrollment. Please try again."
      );
    } finally {
      setIsEnrollingFree(false);
    }
  };

  // Handler: Paid course enrollment click
  const handlePaidEnrollmentClick = async () => {
    setActionError(null);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(course.id);
    if (!isUuid) {
      router.push(`/${locale}/contact?course=${encodeURIComponent(course.slug)}&type=PRE_REGISTRATION`);
      return;
    }

    // If already has pending or rejected enrollment, directly open checkout
    if (
      enrollment &&
      ["PENDING_PAYMENT", "PAYMENT_REJECTED"].includes(enrollment.status)
    ) {
      setIsCheckoutOpen(true);
      return;
    }

    // Call /enrollments to ensure server-side enrollment entity exists
    try {
      const res = await apiFetch<EnrollmentResponseData>(
        "/api/v1/lms/enrollments",
        {
          method: "POST",
          body: JSON.stringify({ course_id: course.id }),
        }
      );

      if (res.status === "ACTIVE") {
        // If server says already active
        fetchStudentEnrollment();
      } else {
        setIsCheckoutOpen(true);
        fetchStudentEnrollment();
      }
    } catch (err: any) {
      // If error or already exists, open checkout modal anyway
      setIsCheckoutOpen(true);
    }
  };

  // Handler: Checkout modal success
  const handleCheckoutSuccess = (payment: PaymentSubmissionResult) => {
    // Update local enrollment state to PAYMENT_SUBMITTED
    setEnrollment((prev) => ({
      id: payment.enrollment_id || (prev ? prev.id : ""),
      course_id: course.id,
      status: "PAYMENT_SUBMITTED",
      created_at: payment.created_at,
      course: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        level: course.level,
        payable_amount: payment.amount_pkr,
      },
      latest_payment_status: "SUBMITTED",
      latest_payment_id: payment.id,
    }));
  };

  // Loading indicator for authentication check
  if (isAuthLoading) {
    return (
      <div className={`p-4 rounded-xl bg-white border border-[#DCE6D8] text-center ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin text-[#0A5F42] mx-auto mb-2" />
        <span className="text-xs text-[#4A5E52]">Loading enrollment options...</span>
      </div>
    );
  }

  // 1. UNAUTHENTICATED USER CTA
  if (!isAuthenticated) {
    return (
      <div className={`space-y-3 ${className}`}>
        <Button
          variant="primary"
          size="lg"
          onClick={handleUnauthenticatedClick}
          data-testid="unauth-enroll-btn"
          className="w-full justify-center text-sm font-bold shadow-xs hover:shadow-md"
        >
          <span className="flex items-center gap-2">
            <span>{isFree ? t.enrollFree : t.enrollNow}</span>
            <ArrowIcon className="w-4 h-4" />
          </span>
        </Button>
        <p className="text-[11px] text-[#4A5E52] text-center">
          {locale === "ur"
            ? "داخلے کے لیے پہلے لاگ ان فرمائیں۔"
            : locale === "ar"
            ? "يرجى تسجيل الدخول أولاً لإتمام التسجيل."
            : "Sign in to your student account to enroll."}
        </p>
      </div>
    );
  }

  // 2. AUTHENTICATED USER STATE MACHINE
  return (
    <div className={`space-y-3 ${className}`}>
      {/* Free enrollment success notification */}
      {freeSuccessMessage && (
        <div
          data-testid="free-enrollment-success-banner"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 animate-in fade-in"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{freeSuccessMessage}</span>
        </div>
      )}

      {/* Action error notification */}
      {actionError && (
        <div
          data-testid="enrollment-action-error"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* STATE: ACTIVE ENROLLMENT */}
      {enrollment?.status === "ACTIVE" ? (
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold w-full justify-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t.alreadyEnrolled}</span>
          </div>

          <Button
            variant="primary"
            size="lg"
            href={`/${locale}/classroom/${course.id}`}
            data-testid="continue-learning-btn"
            icon={<BookOpen className="w-4 h-4" />}
            className="w-full justify-center font-bold bg-[#008102] hover:bg-[#006e02] shadow-xs"
          >
            {t.continueLearning}
          </Button>
        </div>
      ) : /* STATE: PAYMENT UNDER REVIEW (PAYMENT_SUBMITTED) */
      enrollment?.status === "PAYMENT_SUBMITTED" ? (
        <div className="space-y-2.5">
          <div
            data-testid="payment-under-review-badge"
            className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-start space-y-1.5"
          >
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <Clock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{t.paymentUnderReview}</span>
            </div>
            <p className="text-[#4A5E52] leading-relaxed">
              {locale === "ur"
                ? "آپ کی ادائیگی کی رسید وصول ہو چکی ہے اور جائزہ جاری ہے۔ توثیق کے بعد کلاس روم فعال ہو جائے گا۔"
                : locale === "ar"
                ? "تم استلام إيصال الدفع وهو قيد المراجعة الإدارية. سيتم فتح الفصول فور التأكيد."
                : "Your payment proof is under review. Classroom access will unlock upon verification."}
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            href={`/${locale}/portal/student`}
            data-testid="view-portal-status-btn"
            className="w-full justify-center text-xs"
          >
            {t.goToStudentPortal}
          </Button>
        </div>
      ) : /* STATE: PAYMENT REJECTED */
      enrollment?.status === "PAYMENT_REJECTED" ? (
        <div className="space-y-2.5">
          <div
            data-testid="payment-rejected-badge"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs text-start space-y-1.5"
          >
            <div className="flex items-center gap-1.5 font-bold text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.paymentRejectedResubmit}</span>
            </div>
            {enrollment.latest_payment_notes && (
              <p className="p-2 rounded-lg bg-white/80 border border-red-200 text-red-800 font-medium">
                "{enrollment.latest_payment_notes}"
              </p>
            )}
            <p className="text-red-700/90">{t.pleaseResubmit}</p>
          </div>

          <Button
            variant="primary"
            size="lg"
            onClick={() => setIsCheckoutOpen(true)}
            data-testid="resubmit-proof-btn"
            className="w-full justify-center font-bold bg-amber-700 hover:bg-amber-800 text-white"
          >
            <span className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              <span>{t.paymentRejectedResubmit}</span>
            </span>
          </Button>
        </div>
      ) : /* STATE: PENDING PAYMENT */
      enrollment?.status === "PENDING_PAYMENT" ? (
        <div className="space-y-2">
          <Button
            variant="primary"
            size="lg"
            onClick={() => setIsCheckoutOpen(true)}
            data-testid="continue-payment-btn"
            className="w-full justify-center font-bold shadow-xs hover:shadow-md"
          >
            <span className="flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              <span>{t.continuePayment}</span>
            </span>
          </Button>
          <p className="text-[11px] text-[#4A5E52] text-center">
            {locale === "ur"
              ? "داخلہ مکمل کرنے کے لیے فیس کی ادائیگی درکار ہے۔"
              : locale === "ar"
              ? "يتطلب إكمال التسجيل سداد رسوم الدورة."
              : "Payment required to activate your course enrollment."}
          </p>
        </div>
      ) : /* STATE: SUSPENDED */
      enrollment?.status === "SUSPENDED" ? (
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 text-xs text-center space-y-1">
          <Lock className="w-4 h-4 mx-auto text-gray-500" />
          <p className="font-bold">{t.enrollmentSuspended}</p>
        </div>
      ) : /* STATE: COMPLETED */
      enrollment?.status === "COMPLETED" ? (
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold w-full justify-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            <span>{t.courseCompleted}</span>
          </div>
          <Button
            variant="outline"
            size="md"
            href={`/${locale}/classroom/${course.id}`}
            className="w-full justify-center text-xs"
          >
            {t.continueLearning}
          </Button>
        </div>
      ) : (
        /* STATE: NOT ENROLLED YET */
        <div className="space-y-2">
          {isFree ? (
            <Button
              variant="primary"
              size="lg"
              onClick={handleFreeEnrollment}
              disabled={isEnrollingFree}
              data-testid="enroll-free-btn"
              className="w-full justify-center font-bold shadow-xs hover:shadow-md"
            >
              {isEnrollingFree ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.enrolling}</span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>{t.enrollFree}</span>
                </span>
              )}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={handlePaidEnrollmentClick}
              data-testid="enroll-paid-btn"
              className="w-full justify-center font-bold shadow-xs hover:shadow-md"
            >
              <span className="flex items-center gap-2">
                <span>{t.enrollNow}</span>
                <ArrowIcon className="w-4 h-4" />
              </span>
            </Button>
          )}
        </div>
      )}

      {/* CHECKOUT MODAL */}
      <PaymentCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        course={course}
        locale={locale}
        dict={dict}
        existingEnrollment={enrollment}
        onSuccess={handleCheckoutSuccess}
      />
    </div>
  );
};
