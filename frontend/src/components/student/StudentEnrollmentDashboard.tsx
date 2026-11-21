"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  StudentEnrollmentData,
  StudentEnrollmentsDictionary,
  Dictionary,
  Locale,
} from "../../lib/types";
import { apiFetch, ApiError } from "../../lib/api-client";
import { StudentReceiptModal } from "./StudentReceiptModal";
import { PaymentCheckoutModal } from "../courses/PaymentCheckoutModal";
import { Button } from "../ui/Button";
import {
  BookOpen,
  CreditCard,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Search,
  RefreshCw,
  ExternalLink,
  Receipt,
  GraduationCap,
  Sparkles,
  AlertCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  XCircle,
  FileText,
  Calendar,
} from "lucide-react";

interface StudentEnrollmentDashboardProps {
  locale: Locale;
  dict: Dictionary;
}

const defaultDict: StudentEnrollmentsDictionary = {
  pageTitle: "Enrollments & Payments",
  pageSubtitle: "Track your course enrollment statuses, verify payment receipts, and manage your learning access",

  // Stats
  statTotalEnrollments: "Total Enrollments",
  statActive: "Active Courses",
  statPendingPayment: "Pending Payment",
  statUnderReview: "Under Review",
  statRejected: "Payment Rejected",
  statCompleted: "Completed",

  // Filters
  filterAll: "All",
  filterActive: "Active",
  filterPendingPayment: "Pending Payment",
  filterUnderReview: "Under Review",
  filterRejected: "Rejected",
  filterCompleted: "Completed",
  filterSearchPlaceholder: "Search by course title...",
  filterReset: "Reset Filters",

  // Statuses
  statusActive: "Active (Classroom Unlocked)",
  statusPendingPayment: "Pending Payment",
  statusUnderReview: "Payment Under Review",
  statusRejected: "Payment Rejected — Resubmission Required",
  statusSuspended: "Suspended",
  statusCompleted: "Completed",
  statusExpired: "Expired",

  // Explanations
  pendingPaymentDesc: "Your enrollment record is created. To unlock classroom access, please submit your payment receipt.",
  underReviewDesc: "Your payment receipt is under review by the finance administration. The course will automatically unlock upon verification.",
  rejectedNotice: "The administration reviewed your payment submission and provided the following feedback:",
  rejectedActionHint: "Please address the administrator feedback and re-upload a clear receipt with a valid transaction reference.",
  suspendedDesc: "This enrollment has been administratively suspended. Please contact the academy administration.",
  expiredDesc: "The study duration for this course enrollment has expired.",

  // Actions
  continuePaymentBtn: "Complete Payment",
  resubmitProofBtn: "Resubmit Payment Proof",
  continueLearningBtn: "Continue Learning",
  viewReceiptBtn: "View Receipt",
  browseCatalogBtn: "Browse Courses",
  refreshBtn: "Refresh",

  // Timeline
  timelineStepEnrollment: "Enrolled",
  timelineStepPayment: "Proof Submitted",
  timelineStepVerification: "Verification",
  timelineStepClassroom: "Classroom Access",
  timelineVerified: "Verified",
  timelineRejected: "Rejected",

  // Receipt Modal
  receiptModalTitle: "Submitted Payment Receipt",
  receiptLoading: "Loading protected receipt...",
  receiptError: "Failed to load receipt.",
  receiptDownload: "Download Receipt",
  receiptOpenTab: "Open in New Tab",
  close: "Close",

  // Empty states
  emptyNoEnrollmentsTitle: "No Enrollments Found",
  emptyNoEnrollmentsDesc: "You have not enrolled in any courses yet. Explore our course catalog to begin your learning journey.",
  emptyFilteredTitle: "No Matching Enrollments",
  emptyFilteredDesc: "No course enrollments match the selected filters or search query.",

  // Card details
  courseLevel: "Course Level",
  enrolledOn: "Enrolled On",
  tuitionFee: "Tuition Fee",
  latestTrxRef: "Transaction Reference",
  reviewerNotes: "Administrator Notes",
};

export function StudentEnrollmentDashboard({
  locale,
  dict,
}: StudentEnrollmentDashboardProps) {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.studentEnrollments || defaultDict;

  // State
  const [enrollments, setEnrollments] = useState<StudentEnrollmentData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Receipt Inspection Modal
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);
  const [receiptCourseTitle, setReceiptCourseTitle] = useState<string>("");
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);

  // Payment / Resubmission Modal
  const [resubmitEnrollment, setResubmitEnrollment] =
    useState<StudentEnrollmentData | null>(null);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] =
    useState<boolean>(false);

  const fetchEnrollments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<StudentEnrollmentData[]>(
        "/api/v1/lms/student/enrollments"
      );
      setEnrollments(data || []);
    } catch (err: any) {
      setError(
        err?.message ||
          (locale === "ur"
            ? "داخلہ کا ریکارڈ حاصل کرنے میں ناکامی ہوئی۔"
            : locale === "ar"
            ? "تعذر تحميل سجلات التسجيل الخاصة بك."
            : "Failed to load enrollment records.")
      );
    } finally {
      setIsLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  // Derived Summary Counts
  const stats = useMemo(() => {
    const total = enrollments.length;
    const active = enrollments.filter((e) => e.status === "ACTIVE").length;
    const pendingPayment = enrollments.filter(
      (e) => e.status === "PENDING_PAYMENT"
    ).length;
    const underReview = enrollments.filter(
      (e) => e.status === "PAYMENT_SUBMITTED"
    ).length;
    const rejected = enrollments.filter(
      (e) => e.status === "PAYMENT_REJECTED"
    ).length;
    const completed = enrollments.filter(
      (e) => e.status === "COMPLETED"
    ).length;

    return { total, active, pendingPayment, underReview, rejected, completed };
  }, [enrollments]);

  // Filtered List
  const filteredEnrollments = useMemo(() => {
    return enrollments.filter((enr) => {
      // Status filter
      if (statusFilter !== "ALL" && enr.status !== statusFilter) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const title = (enr.course?.title || "").toLowerCase();
        const slug = (enr.course?.slug || "").toLowerCase();
        if (!title.includes(q) && !slug.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [enrollments, statusFilter, searchQuery]);

  const handleOpenReceipt = (paymentId: string, courseTitle: string) => {
    setReceiptPaymentId(paymentId);
    setReceiptCourseTitle(courseTitle);
    setIsReceiptModalOpen(true);
  };

  const handleOpenCheckout = (enrollment: StudentEnrollmentData) => {
    setResubmitEnrollment(enrollment);
    setIsCheckoutModalOpen(true);
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "—";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(
        locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-SA" : "en-US",
        {
          year: "numeric",
          month: "short",
          day: "numeric",
        }
      );
    } catch {
      return isoString;
    }
  };

  const formatAmount = (amount?: number | null) => {
    if (amount === undefined || amount === null || amount === 0) {
      return locale === "ur" ? "مفت" : locale === "ar" ? "مجاني" : "Free";
    }
    return `PKR ${amount.toLocaleString()}`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EAF2E7] text-[#0A5F42] border border-[#C5DEC0]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t.statusActive}</span>
          </span>
        );
      case "PENDING_PAYMENT":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" />
            <span>{t.statusPendingPayment}</span>
          </span>
        );
      case "PAYMENT_SUBMITTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>{t.statusUnderReview}</span>
          </span>
        );
      case "PAYMENT_REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{t.statusRejected}</span>
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{t.statusCompleted}</span>
          </span>
        );
      case "SUSPENDED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-700 border border-gray-300">
            <XCircle className="w-3.5 h-3.5" />
            <span>{t.statusSuspended}</span>
          </span>
        );
      case "EXPIRED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200">
            <Clock className="w-3.5 h-3.5" />
            <span>{t.statusExpired}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600 border border-gray-200">
            <span>{status}</span>
          </span>
        );
    }
  };

  const getLevelLabel = (lvl?: string) => {
    const l = (lvl || "").toUpperCase();
    if (locale === "ur") {
      if (l === "BEGINNER") return "ابتدائی";
      if (l === "INTERMEDIATE") return "متوسط";
      if (l === "ADVANCED") return "اعلیٰ";
      return "تمام درجات";
    }
    if (locale === "ar") {
      if (l === "BEGINNER") return "مبتدئ";
      if (l === "INTERMEDIATE") return "متوسط";
      if (l === "ADVANCED") return "متقدم";
      return "جميع المستويات";
    }
    return lvl || "All Levels";
  };

  return (
    <div className="space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C2921]">
            {t.pageTitle}
          </h1>
          <p className="text-sm text-[#4A5E52] mt-1 max-w-2xl">
            {t.pageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchEnrollments}
            disabled={isLoading}
            className="flex items-center gap-2 border-[#DCE6D8] bg-white hover:bg-[#F6F9F5] text-xs font-semibold"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#0A5F42]" : ""}`}
            />
            <span>{t.refreshBtn}</span>
          </Button>

          <Link href={`/${locale}/courses`}>
            <Button
              size="sm"
              className="flex items-center gap-2 bg-[#0A5F42] hover:bg-[#084D35] text-white text-xs font-semibold shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t.browseCatalogBtn}</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Total Enrollments */}
        <div className="bg-white p-4 rounded-xl border border-[#DCE6D8] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#4A5E52]">
            <span className="text-xs font-semibold">{t.statTotalEnrollments}</span>
            <BookOpen className="w-4 h-4 text-[#0A5F42]" />
          </div>
          <div className="text-2xl font-black text-[#1C2921] mt-2">
            {stats.total}
          </div>
        </div>

        {/* Active Courses */}
        <div className="bg-white p-4 rounded-xl border border-[#C5DEC0] bg-gradient-to-br from-white to-[#F6F9F5] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#0A5F42]">
            <span className="text-xs font-semibold">{t.statActive}</span>
            <CheckCircle2 className="w-4 h-4 text-[#0A5F42]" />
          </div>
          <div className="text-2xl font-black text-[#0A5F42] mt-2">
            {stats.active}
          </div>
        </div>

        {/* Pending Payment */}
        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-gradient-to-br from-white to-amber-50/40 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-semibold">{t.statPendingPayment}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-700 mt-2">
            {stats.pendingPayment}
          </div>
        </div>

        {/* Under Review */}
        <div className="bg-white p-4 rounded-xl border border-blue-200 bg-gradient-to-br from-white to-blue-50/40 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-blue-700">
            <span className="text-xs font-semibold">{t.statUnderReview}</span>
            <RotateCcw className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700 mt-2">
            {stats.underReview}
          </div>
        </div>

        {/* Rejected Proof */}
        <div className={`bg-white p-4 rounded-xl border ${stats.rejected > 0 ? "border-rose-300 bg-rose-50/50" : "border-[#DCE6D8]"} shadow-xs flex flex-col justify-between`}>
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">{t.statRejected}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-700 mt-2">
            {stats.rejected}
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white p-4 rounded-xl border border-[#DCE6D8] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#4A5E52]">
            <span className="text-xs font-semibold">{t.statCompleted}</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-700 mt-2">
            {stats.completed}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#DCE6D8] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { key: "ALL", label: t.filterAll, count: stats.total },
            { key: "ACTIVE", label: t.filterActive, count: stats.active },
            {
              key: "PENDING_PAYMENT",
              label: t.filterPendingPayment,
              count: stats.pendingPayment,
            },
            {
              key: "PAYMENT_SUBMITTED",
              label: t.filterUnderReview,
              count: stats.underReview,
            },
            {
              key: "PAYMENT_REJECTED",
              label: t.filterRejected,
              count: stats.rejected,
            },
            {
              key: "COMPLETED",
              label: t.filterCompleted,
              count: stats.completed,
            },
          ].map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7] hover:text-[#0A5F42]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-[#DCE6D8] text-[#1C2921]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-[#4A5E52] absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.filterSearchPlaceholder}
              className="w-full pl-9 pr-4 rtl:pr-9 rtl:pl-4 py-2 text-xs rounded-xl border border-[#DCE6D8] focus:border-[#0A5F42] focus:ring-1 focus:ring-[#0A5F42] outline-hidden bg-[#F9FAF8] transition-colors"
            />
          </div>

          {(statusFilter !== "ALL" || searchQuery) && (
            <button
              onClick={() => {
                setStatusFilter("ALL");
                setSearchQuery("");
              }}
              className="text-xs font-semibold text-[#0A5F42] hover:underline px-2 whitespace-nowrap"
            >
              {t.filterReset}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-[#DCE6D8] p-16 flex flex-col items-center justify-center text-[#4A5E52]">
          <Loader2 className="w-10 h-10 animate-spin text-[#0A5F42] mb-3" />
          <p className="text-sm font-semibold">{t.receiptLoading}</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-700 flex items-start gap-4">
          <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-bold">{error}</h4>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchEnrollments}
              className="mt-3 text-xs bg-white text-red-700 border-red-300 hover:bg-red-50"
            >
              {t.refreshBtn}
            </Button>
          </div>
        </div>
      ) : filteredEnrollments.length === 0 ? (
        /* Empty States */
        <div className="bg-white rounded-2xl border border-[#DCE6D8] p-12 text-center max-w-xl mx-auto shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          {enrollments.length === 0 ? (
            <>
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.emptyNoEnrollmentsTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5E52] mt-2 mb-6 leading-relaxed">
                {t.emptyNoEnrollmentsDesc}
              </p>
              <Link href={`/${locale}/courses`}>
                <Button className="bg-[#0A5F42] hover:bg-[#084D35] text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-xs">
                  {t.browseCatalogBtn}
                </Button>
              </Link>
            </>
          ) : (
            <>
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.emptyFilteredTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5E52] mt-2 mb-6">
                {t.emptyFilteredDesc}
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
                className="text-xs font-bold border-[#DCE6D8]"
              >
                {t.filterReset}
              </Button>
            </>
          )}
        </div>
      ) : (
        /* Enrollment Cards List */
        <div className="space-y-4">
          {filteredEnrollments.map((enrollment) => {
            const course = enrollment.course;
            const hasReceipt = Boolean(enrollment.latest_payment_id);
            const isRejected = enrollment.status === "PAYMENT_REJECTED";
            const isPendingPayment = enrollment.status === "PENDING_PAYMENT";
            const isUnderReview = enrollment.status === "PAYMENT_SUBMITTED";
            const isActive = enrollment.status === "ACTIVE";

            return (
              <div
                key={enrollment.id}
                className={`bg-white rounded-2xl border transition-all shadow-xs overflow-hidden ${
                  isRejected
                    ? "border-rose-300 ring-1 ring-rose-100"
                    : isActive
                    ? "border-[#DCE6D8] hover:border-[#0A5F42]/40"
                    : "border-[#DCE6D8]"
                }`}
              >
                <div className="p-5 sm:p-6 space-y-5">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(enrollment.status)}
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#F6F9F5] text-[#4A5E52] border border-[#EAF2E7]">
                          {getLevelLabel(course?.level)}
                        </span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-extrabold text-[#1C2921] pt-1">
                        <Link
                          href={`/${locale}/courses/${course?.slug}`}
                          className="hover:text-[#0A5F42] transition-colors"
                        >
                          {course?.title}
                        </Link>
                      </h3>
                    </div>

                    {/* Metadata chips */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 text-xs text-[#4A5E52] shrink-0">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#0A5F42]" />
                        <span>
                          {t.enrolledOn}: {formatDate(enrollment.created_at)}
                        </span>
                      </div>
                      <div className="font-bold text-[#1C2921]">
                        <span>{t.tuitionFee}: </span>
                        <span className="text-[#0A5F42]">
                          {formatAmount(course?.payable_amount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Visual Verification Timeline */}
                  <div className="bg-[#F9FAF8] rounded-xl p-3.5 border border-[#EAF2E7]">
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      {/* Step 1: Enrolled */}
                      <div className="flex flex-col items-center">
                        <div className="w-6 h-6 rounded-full bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center font-bold text-[10px] mb-1">
                          ✓
                        </div>
                        <span className="font-semibold text-[#1C2921] text-[11px]">
                          {t.timelineStepEnrollment}
                        </span>
                      </div>

                      {/* Step 2: Payment Submitted */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] mb-1 ${
                            !isPendingPayment
                              ? "bg-[#EAF2E7] text-[#0A5F42]"
                              : "bg-amber-100 text-amber-700 animate-pulse"
                          }`}
                        >
                          {!isPendingPayment ? "✓" : "2"}
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            !isPendingPayment
                              ? "text-[#1C2921]"
                              : "text-amber-700"
                          }`}
                        >
                          {t.timelineStepPayment}
                        </span>
                      </div>

                      {/* Step 3: Verification */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] mb-1 ${
                            isActive || enrollment.status === "COMPLETED"
                              ? "bg-[#EAF2E7] text-[#0A5F42]"
                              : isRejected
                              ? "bg-rose-100 text-rose-700"
                              : isUnderReview
                              ? "bg-blue-100 text-blue-700 animate-spin"
                              : "bg-gray-100 text-gray-400"
                          }`}
                        >
                          {isActive || enrollment.status === "COMPLETED"
                            ? "✓"
                            : isRejected
                            ? "✕"
                            : isUnderReview
                            ? "⟳"
                            : "3"}
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            isActive || enrollment.status === "COMPLETED"
                              ? "text-[#1C2921]"
                              : isRejected
                              ? "text-rose-700"
                              : isUnderReview
                              ? "text-blue-700"
                              : "text-gray-400"
                          }`}
                        >
                          {isRejected
                            ? t.timelineRejected
                            : isActive || enrollment.status === "COMPLETED"
                            ? t.timelineVerified
                            : t.timelineStepVerification}
                        </span>
                      </div>

                      {/* Step 4: Classroom Access */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] mb-1 ${
                            isActive || enrollment.status === "COMPLETED"
                              ? "bg-[#EAF2E7] text-[#0A5F42]"
                              : "bg-gray-100 text-gray-400"
                          }`}
                        >
                          {isActive || enrollment.status === "COMPLETED"
                            ? "✓"
                            : "4"}
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            isActive || enrollment.status === "COMPLETED"
                              ? "text-[#0A5F42]"
                              : "text-gray-400"
                          }`}
                        >
                          {t.timelineStepClassroom}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Prominent Rejection Banner */}
                  {isRejected && (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-start gap-2.5 text-rose-800">
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                        <div className="space-y-1">
                          <p className="text-xs font-bold">{t.rejectedNotice}</p>
                          {enrollment.latest_payment_notes && (
                            <blockquote className="bg-white/80 p-2.5 rounded-lg border border-rose-200 text-xs text-rose-900 font-medium whitespace-pre-wrap">
                              {enrollment.latest_payment_notes}
                            </blockquote>
                          )}
                          <p className="text-xs text-rose-700 pt-1">
                            {t.rejectedActionHint}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Under Review Notice */}
                  {isUnderReview && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-2.5 text-blue-800 text-xs">
                      <RotateCcw className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 animate-spin" />
                      <p>{t.underReviewDesc}</p>
                    </div>
                  )}

                  {/* Pending Payment Notice */}
                  {isPendingPayment && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-amber-800 text-xs">
                      <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <p>{t.pendingPaymentDesc}</p>
                    </div>
                  )}

                  {/* Card Actions Footer */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAF2E7]">
                    <div className="flex items-center gap-2">
                      {hasReceipt && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleOpenReceipt(
                              enrollment.latest_payment_id!,
                              course?.title || ""
                            )
                          }
                          className="flex items-center gap-1.5 text-xs font-semibold border-[#DCE6D8] bg-white hover:bg-[#F6F9F5] text-[#1C2921]"
                        >
                          <Receipt className="w-3.5 h-3.5 text-[#0A5F42]" />
                          <span>{t.viewReceiptBtn}</span>
                        </Button>
                      )}

                      <Link href={`/${locale}/courses/${course?.slug}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="flex items-center gap-1.5 text-xs font-semibold text-[#4A5E52] hover:text-[#0A5F42]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{t.browseCatalogBtn}</span>
                        </Button>
                      </Link>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Active -> Go to Classroom */}
                      {isActive && (
                        <Link href={`/${locale}/classroom/${enrollment.course_id}`}>
                          <Button
                            size="sm"
                            className="flex items-center gap-2 bg-[#0A5F42] hover:bg-[#084D35] text-white text-xs font-bold shadow-xs px-4"
                          >
                            <span>{t.continueLearningBtn}</span>
                            {isRtl ? (
                              <ArrowLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowRight className="w-3.5 h-3.5" />
                            )}
                          </Button>
                        </Link>
                      )}

                      {/* Pending Payment -> Pay Now */}
                      {isPendingPayment && (
                        <Button
                          size="sm"
                          onClick={() => handleOpenCheckout(enrollment)}
                          className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs px-4"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{t.continuePaymentBtn}</span>
                        </Button>
                      )}

                      {/* Payment Rejected -> Resubmit Proof */}
                      {isRejected && (
                        <Button
                          size="sm"
                          onClick={() => handleOpenCheckout(enrollment)}
                          className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs px-4"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.resubmitProofBtn}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Receipt Inspection */}
      {isReceiptModalOpen && receiptPaymentId && (
        <StudentReceiptModal
          isOpen={isReceiptModalOpen}
          onClose={() => {
            setIsReceiptModalOpen(false);
            setReceiptPaymentId(null);
          }}
          paymentId={receiptPaymentId}
          courseTitle={receiptCourseTitle}
          locale={locale}
          dict={t}
        />
      )}

      {/* Modal: Payment Checkout & Proof Resubmission */}
      {isCheckoutModalOpen && resubmitEnrollment && (
        <PaymentCheckoutModal
          isOpen={isCheckoutModalOpen}
          onClose={() => {
            setIsCheckoutModalOpen(false);
            setResubmitEnrollment(null);
          }}
          course={resubmitEnrollment.course}
          existingEnrollment={resubmitEnrollment}
          locale={locale}
          dict={dict}
          onSuccess={() => {
            setIsCheckoutModalOpen(false);
            setResubmitEnrollment(null);
            fetchEnrollments();
          }}
        />
      )}
    </div>
  );
}
