"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  AdminPaymentItem,
  AdminPaymentListResponse,
  Dictionary,
  Locale,
} from "../../../lib/types";
import { apiFetch, ApiError } from "../../../lib/api-client";
import { AdminPaymentDetailModal } from "./AdminPaymentDetailModal";
import { Button } from "../../ui/Button";
import {
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Filter,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  SlidersHorizontal,
  Smartphone,
  Building,
  AlertCircle,
  Loader2,
  Calendar,
  DollarSign,
  ArrowUpDown,
} from "lucide-react";

interface AdminPaymentDashboardProps {
  locale: Locale;
  dict: Dictionary;
}

export const AdminPaymentDashboard: React.FC<AdminPaymentDashboardProps> = ({
  locale,
  dict,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.adminPayments;

  // State: Filter parameters
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const pageSize = 20;

  // Data & Loading state
  const [payments, setPayments] = useState<AdminPaymentItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected payment for detail modal
  const [selectedPayment, setSelectedPayment] = useState<AdminPaymentItem | null>(null);

  // Stale request racing protection
  const activeRequestIdRef = useRef<number>(0);

  // Fetch payments from API
  const fetchPayments = useCallback(async () => {
    const requestId = ++activeRequestIdRef.current;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams();
      params.append("page", String(page));
      params.append("page_size", String(pageSize));

      if (statusFilter !== "ALL") {
        params.append("status", statusFilter);
      }
      if (methodFilter !== "ALL") {
        params.append("payment_method", methodFilter);
      }

      const res = await apiFetch<AdminPaymentListResponse>(
        `/api/v1/lms/admin/payments?${params.toString()}`
      );

      // Ignore stale response if another request was triggered
      if (requestId === activeRequestIdRef.current) {
        setPayments(res.items || []);
        setTotalCount(res.total || 0);
        setTotalPages(res.total_pages || 1);
      }
    } catch (err: any) {
      if (requestId === activeRequestIdRef.current) {
        if (err instanceof ApiError) {
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err?.message || "Failed to load payment submissions.");
        }
      }
    } finally {
      if (requestId === activeRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, pageSize, statusFilter, methodFilter]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  // Client-side search filtering on active page items
  const filteredPayments = useMemo(() => {
    if (!searchQuery.trim()) return payments;
    const query = searchQuery.trim().toLowerCase();
    return payments.filter((item) => {
      const studentName = (item.user?.full_name || "").toLowerCase();
      const studentEmail = (item.user?.email || "").toLowerCase();
      const trx = (item.transaction_reference || "").toLowerCase();
      const course = (item.course?.title || item.course?.slug || "").toLowerCase();
      return (
        studentName.includes(query) ||
        studentEmail.includes(query) ||
        trx.includes(query) ||
        course.includes(query)
      );
    });
  }, [payments, searchQuery]);

  // Current page aggregate statistics (explicitly current page)
  const stats = useMemo(() => {
    const pageTotal = payments.length;
    const pageSubmitted = payments.filter((p) => p.status === "SUBMITTED").length;
    const pageVerified = payments.filter((p) => p.status === "VERIFIED").length;
    const pageRejected = payments.filter((p) => p.status === "REJECTED").length;
    const pageAmount = payments.reduce((acc, p) => acc + (p.amount_pkr || 0), 0);

    return {
      pageTotal,
      pageSubmitted,
      pageVerified,
      pageRejected,
      pageAmount,
    };
  }, [payments]);

  // Handle filter changes (resets to page 1)
  const handleStatusChange = (newStatus: string) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const handleMethodChange = (newMethod: string) => {
    setMethodFilter(newMethod);
    setPage(1);
  };

  const handleResetFilters = () => {
    setStatusFilter("ALL");
    setMethodFilter("ALL");
    setSearchQuery("");
    setPage(1);
  };

  // Update item in local list when verified/rejected in modal
  const handlePaymentUpdated = (updated: AdminPaymentItem) => {
    setPayments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    if (selectedPayment?.id === updated.id) {
      setSelectedPayment(updated);
    }
  };

  const getMethodBadge = (method: string) => {
    const m = (method || "").toUpperCase();
    if (m === "JAZZCASH") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
          <Smartphone className="w-3 h-3" />
          <span>JazzCash</span>
        </span>
      );
    }
    if (m === "EASYPAISA") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Smartphone className="w-3 h-3" />
          <span>Easypaisa</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
        <Building className="w-3 h-3" />
        <span>Bank</span>
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "").toUpperCase();
    if (s === "VERIFIED") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          <span>{t?.statusVerified || "Verified"}</span>
        </span>
      );
    }
    if (s === "REJECTED") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-red-50 text-red-800 border border-red-200">
          <XCircle className="w-3 h-3 text-red-600" />
          <span>{t?.statusRejected || "Rejected"}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-3 h-3 text-amber-600" />
        <span>{t?.statusSubmitted || "Under Review"}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#0A5F42] tracking-tight">
            {t?.pageTitle || "Student Payments & Verification"}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5E52] mt-0.5">
            {t?.pageSubtitle ||
              "Review submitted student receipts, verify bank transactions, and manage payment configurations"}
          </p>
        </div>

        <button
          onClick={fetchPayments}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#0A5F42] bg-white border border-[#DCE6D8] hover:bg-[#EAF2E7] transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>{isRtl ? "تازہ کریں" : "Refresh"}</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Submissions */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE6D8] shadow-2xs">
          <div className="flex items-center justify-between text-[#4A5E52] text-xs mb-2">
            <span>{t?.statTotalSubmissions || "Total Submissions"}</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0A5F42] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-[#1C2921]">
            {totalCount.toLocaleString()}
          </div>
          <span className="text-[11px] text-[#4A5E52]">
            {isRtl ? `صفحہ پر: ${stats.pageTotal}` : `On page: ${stats.pageTotal}`}
          </span>
        </div>

        {/* Awaiting Review */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-amber-800 text-xs mb-2">
            <span>{t?.statPendingVerification || "Awaiting Verification"}</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-900">
            {stats.pageSubmitted}
          </div>
          <span className="text-[11px] text-amber-700">
            {isRtl ? "موجودہ صفحہ پر زیرِ جائزہ" : "Current page pending"}
          </span>
        </div>

        {/* Verified */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-emerald-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800 text-xs mb-2">
            <span>{t?.statVerified || "Verified"}</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-950">
            {stats.pageVerified}
          </div>
          <span className="text-[11px] text-emerald-700">
            {isRtl ? "موجودہ صفحہ پر تصدیق شدہ" : "Current page verified"}
          </span>
        </div>

        {/* Rejected */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-red-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-red-800 text-xs mb-2">
            <span>{t?.statRejected || "Rejected"}</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-red-950">
            {stats.pageRejected}
          </div>
          <span className="text-[11px] text-red-700">
            {isRtl ? "موجودہ صفحہ پر مسترد" : "Current page rejected"}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE6D8] shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Segmented Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F6F9F5] rounded-xl border border-[#DCE6D8]/60">
            {[
              { key: "ALL", label: t?.filterAll || "All" },
              { key: "SUBMITTED", label: t?.statusSubmitted || "Under Review" },
              { key: "VERIFIED", label: t?.statusVerified || "Verified" },
              { key: "REJECTED", label: t?.statusRejected || "Rejected" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleStatusChange(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-[#0A5F42] text-white shadow-xs"
                    : "text-[#4A5E52] hover:text-[#0A5F42] hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input & Method Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Method Select */}
            <div className="relative">
              <select
                value={methodFilter}
                onChange={(e) => handleMethodChange(e.target.value)}
                className="appearance-none text-xs rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] px-3 py-2 pr-8 text-[#1C2921] font-medium focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors cursor-pointer"
              >
                <option value="ALL">{isRtl ? "تمام طریقے" : "All Methods"}</option>
                <option value="JAZZCASH">JazzCash</option>
                <option value="EASYPAISA">Easypaisa</option>
                <option value="BANK_TRANSFER">{isRtl ? "بینک ٹرانسفر" : "Bank Transfer"}</option>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className={`w-3.5 h-3.5 text-[#4A5E52] absolute top-2.5 ${isRtl ? "right-3" : "left-3"}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  t?.filterSearchPlaceholder ||
                  "Search student, TRX ref..."
                }
                className={`w-full text-xs rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] py-2 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors ${
                  isRtl ? "pr-8 pl-3" : "pl-8 pr-3"
                }`}
              />
            </div>

            {(statusFilter !== "ALL" || methodFilter !== "ALL" || searchQuery.trim()) && (
              <button
                onClick={handleResetFilters}
                className="px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl border border-red-200 transition-colors cursor-pointer"
              >
                {t?.filterReset || "Reset"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Payment Table / Queue */}
      <div className="bg-white rounded-2xl border border-[#DCE6D8] shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="min-h-[280px] flex flex-col items-center justify-center p-8 space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#0A5F42]" />
            <p className="text-xs text-[#4A5E52] font-medium">
              {t?.loadingPayments || "Loading payment records..."}
            </p>
          </div>
        ) : errorMsg ? (
          <div className="min-h-[240px] flex flex-col items-center justify-center p-8 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-red-500" />
            <p className="text-xs font-semibold text-red-700">{errorMsg}</p>
            <button
              onClick={fetchPayments}
              className="mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] bg-[#EAF2E7] hover:bg-[#DCE6D8] transition-colors cursor-pointer"
            >
              {isRtl ? "دوبارہ کوشش کریں" : "Try Again"}
            </button>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="min-h-[240px] flex flex-col items-center justify-center p-8 text-center space-y-2">
            <CreditCard className="w-10 h-10 text-gray-300" />
            <p className="text-sm font-bold text-[#1C2921]">
              {payments.length === 0
                ? t?.noPaymentsFound || "No payment submissions found."
                : t?.noPaymentsFiltered || "No payments match the selected filters."}
            </p>
            {payments.length > 0 && (
              <button
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#0A5F42] hover:underline"
              >
                {t?.filterReset || "Reset Filters"}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="bg-[#F7FAF5] border-b border-[#DCE6D8] text-[#4A5E52] font-bold">
                  <th className="py-3.5 px-4 text-start">{t?.colStudent || "Student"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colCourse || "Course"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colMethod || "Method"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colTrxRef || "TRX Ref"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colAmount || "Amount"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colDate || "Date"}</th>
                  <th className="py-3.5 px-4 text-start">{t?.colStatus || "Status"}</th>
                  <th className="py-3.5 px-4 text-center">{t?.colActions || "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D8]/60">
                {filteredPayments.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F6F9F5]/70 transition-colors"
                  >
                    {/* Student */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#1C2921] truncate max-w-[160px]">
                        {item.user?.full_name || "—"}
                      </div>
                      <div className="text-[11px] text-[#4A5E52] truncate max-w-[160px]" title={item.user?.email}>
                        {item.user?.email || item.user_id}
                      </div>
                    </td>

                    {/* Course */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#1C2921] truncate max-w-[180px]" title={item.course?.title || item.course?.slug}>
                        {item.course?.title || item.course?.slug || item.course_id}
                      </div>
                    </td>

                    {/* Method */}
                    <td className="py-3.5 px-4">
                      {getMethodBadge(item.payment_method)}
                    </td>

                    {/* TRX Ref */}
                    <td className="py-3.5 px-4 font-mono font-bold text-[#0A5F42]">
                      {item.transaction_reference}
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 font-bold text-[#1C2921]">
                      PKR {item.amount_pkr.toLocaleString()}
                    </td>

                    {/* Date */}
                    <td className="py-3.5 px-4 text-[#4A5E52]">
                      {new Date(item.created_at).toLocaleDateString(locale)}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      {getStatusBadge(item.status)}
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => setSelectedPayment(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-[#0A5F42] bg-[#EAF2E7] hover:bg-[#DCE6D8] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t?.reviewPayment || "Review"}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="px-6 py-3.5 bg-[#F7FAF5] border-t border-[#DCE6D8] flex items-center justify-between text-xs">
            <span className="text-[#4A5E52]">
              {t?.pageInfo
                ?.replace("{current}", String(page))
                ?.replace("{total}", String(totalPages)) ||
                `Page ${page} of ${totalPages}`}
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#1C2921] font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t?.previousPage || "Previous"}</span>
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#1C2921] font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <span>{t?.nextPage || "Next"}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Review Payment Modal */}
      {selectedPayment && (
        <AdminPaymentDetailModal
          isOpen={Boolean(selectedPayment)}
          onClose={() => setSelectedPayment(null)}
          payment={selectedPayment}
          locale={locale}
          dict={dict}
          onPaymentUpdated={handlePaymentUpdated}
        />
      )}
    </div>
  );
};
