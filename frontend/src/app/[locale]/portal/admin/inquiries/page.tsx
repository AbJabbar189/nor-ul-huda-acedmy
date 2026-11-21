"use client";

import React, { use, useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useAuth } from "../../../../../lib/auth-context";
import { apiFetch } from "../../../../../lib/api-client";
import { Locale, InquiryItem, InquiryStats } from "../../../../../lib/types";
import {
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Filter,
  Search,
  User,
  Mail,
  Phone,
  BookOpen,
  Calendar,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Send,
  X,
  FileText,
  Save,
  MessageCircle,
  HelpCircle,
  Check,
} from "lucide-react";

export type InquiryStatusFilter =
  | "ALL"
  | "PENDING"
  | "CONTACTED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED";

export default function AdminInquiriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user } = useAuth();
  const isRtl = locale === "ur" || locale === "ar";

  // Data states
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [stats, setStats] = useState<InquiryStats>({
    total: 0,
    pending: 0,
    contacted: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  });
  const [filter, setFilter] = useState<InquiryStatusFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Inquiry for Detail / Modal
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryItem | null>(null);
  const [modalStatus, setModalStatus] = useState<string>("");
  const [modalNotes, setModalNotes] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeRequestIdRef = useRef<number>(0);

  // Translations dictionary
  const t = {
    ur: {
      pageTitle: "استفسارات و پیشگی داخلہ جات",
      pageSubtitle: "خواہشمند طلبہ کے استفسارات کا انتظام، تعلیمی رہنمائی اور داخلہ درخواستوں کی پیش رفت۔",
      adminBadge: "لیڈ مینجمنٹ و داخلہ",
      statTotal: "کل استفسارات",
      statPending: "نئے / کارروائی طلب",
      statInProgress: "زیرِ رابطہ / جاری",
      statResolved: "حل شدہ / مکمل",
      filterAll: "تمام",
      filterPending: "نئے (Pending)",
      filterContacted: "رابطہ شدہ (Contacted)",
      filterInProgress: "زیرِ کارروائی (In Progress)",
      filterResolved: "حل شدہ (Resolved)",
      filterClosed: "بند شدہ (Closed)",
      typeAll: "تمام اقسام",
      typeGeneral: "عام استفسار",
      typeAdmissions: "داخلہ دلچسپی",
      typePreReg: "پیشگی رجسٹریشن",
      typeTeacher: "تدریسی درخواست",
      searchPlaceholder: "نام، ای میل، فون یا پیغام سے تلاش کریں...",
      tableColProspect: "طالب علم / امیدوار",
      tableColContact: "رابطہ تفصیلات",
      tableColType: "نوعیت",
      tableColCourse: "مجوزہ کورس",
      tableColStatus: "کیفیت",
      tableColDate: "تاریخِ وصول",
      tableColAction: "کارروائی",
      actionManage: "معائنہ و کارروائی",
      refresh: "تازہ کریں",
      loading: "استفسارات لوڈ ہو رہے ہیں...",
      errorTitle: "استفسارات حاصل کرنے میں دشواری پیش آئی",
      retry: "دوبارہ کوشش کریں",
      emptyTitle: "کوئی استفسار نہیں ملا",
      emptyDesc: "منتخب کردہ فلٹر یا تلاش کے مطابق کوئی استفسار ریکارڈ موجود نہیں۔",
      modalTitle: "تفصیلاتِ استفسار و کارروائی",
      modalProspectInfo: "امیدوار کی معلومات",
      modalMessageHeading: "موصولہ پیغام",
      modalActionHeading: "انتظامی کارروائی و نوٹس",
      modalStatusLabel: "حالت تبدیل کریں:",
      modalNotesLabel: "اندرونی تعلیمی و انتظامی نوٹس:",
      modalNotesPlaceholder: "طلبہ کے ساتھ ہونے والی بات چیت، واٹس ایپ رابطہ یا داخلہ پیش رفت کے متعلق نوٹس یہاں درج کریں...",
      btnSave: "تبدیلیاں محفوظ کریں",
      btnSaving: "محفوظ ہو رہا ہے...",
      btnClose: "بند کریں",
      btnWhatsApp: "واٹس ایپ رابطہ",
      btnEmail: "ای میل بھیجیں",
      savedSuccess: "استفسار کی معلومات کامیابی سے محفوظ ہو گئیں۔",
      noCourseSpecified: "عام اکیڈمی استفسار",
    },
    ar: {
      pageTitle: "إدارة الاستفسارات والتسجيل المسبق",
      pageSubtitle: "متابعة استفسارات الطلاب الراغبين، تقديم الإرشاد الأكاديمي، وإدارة طلبات الالتحاق.",
      adminBadge: "إدارة طلبات الالتحاق",
      statTotal: "إجمالي الاستفسارات",
      statPending: "جديد / بحاجة لإجراء",
      statInProgress: "قيد التواصل / المتابعة",
      statResolved: "تمت المعالجة",
      filterAll: "الكل",
      filterPending: "قيد الانتظار (Pending)",
      filterContacted: "تم التواصل (Contacted)",
      filterInProgress: "قيد المتابعة (In Progress)",
      filterResolved: "تم الحل (Resolved)",
      filterClosed: "مغلق (Closed)",
      typeAll: "جميع الأنواع",
      typeGeneral: "استفسار عام",
      typeAdmissions: "اهتمام بالقبول",
      typePreReg: "تسجيل مسبق",
      typeTeacher: "طلب تدريس",
      searchPlaceholder: "البحث بالاسم أو البريد أو الهاتف أو الرسالة...",
      tableColProspect: "المتقدم / الطالب",
      tableColContact: "بيانات الاتصال",
      tableColType: "النوع",
      tableColCourse: "الدورة المرغوبة",
      tableColStatus: "الحالة",
      tableColDate: "تاريخ الاستلام",
      tableColAction: "الإجراء",
      actionManage: "معاينة ومتابعة",
      refresh: "تحديث",
      loading: "جارٍ تحميل الاستفسارات...",
      errorTitle: "تعذر تحميل الاستفسارات",
      retry: "إعادة المحاولة",
      emptyTitle: "لا توجد استفسارات",
      emptyDesc: "لا توجد استفسارات مطابقة للفلتر أو البحث المحدد حالياً.",
      modalTitle: "تفاصيل الاستفسار ومتابعة الحالة",
      modalProspectInfo: "معلومات المتقدم",
      modalMessageHeading: "نص الرسالة",
      modalActionHeading: "الإجراء الإداري والملاحظات",
      modalStatusLabel: "تحديث الحالة:",
      modalNotesLabel: "الملاحظات الإدارية والمتابعة:",
      modalNotesPlaceholder: "أدخل ملاحظات التواصل مع الطالب أو تقدم طلب التسجيل هنا...",
      btnSave: "حفظ التغييرات",
      btnSaving: "جارٍ الحفظ...",
      btnClose: "إغلاق",
      btnWhatsApp: "تواصل واتساب",
      btnEmail: "إرسال بريد",
      savedSuccess: "تم تحديث بيانات الاستفسار بنجاح.",
      noCourseSpecified: "استفسار عام عن الأكاديمية",
    },
    en: {
      pageTitle: "Inquiries & Lead Management",
      pageSubtitle: "Track prospective student inquiries, follow up on admissions interest, and manage registrations.",
      adminBadge: "Admissions & Leads",
      statTotal: "Total Inquiries",
      statPending: "New / Pending",
      statInProgress: "In Follow-up",
      statResolved: "Resolved / Enrolled",
      filterAll: "All",
      filterPending: "Pending",
      filterContacted: "Contacted",
      filterInProgress: "In Progress",
      filterResolved: "Resolved",
      filterClosed: "Closed",
      typeAll: "All Types",
      typeGeneral: "General",
      typeAdmissions: "Admissions Interest",
      typePreReg: "Pre-Registration",
      typeTeacher: "Teacher Application",
      searchPlaceholder: "Search by name, email, phone, or message...",
      tableColProspect: "Prospect / Applicant",
      tableColContact: "Contact Details",
      tableColType: "Type",
      tableColCourse: "Interested Program",
      tableColStatus: "Status",
      tableColDate: "Received On",
      tableColAction: "Action",
      actionManage: "Review & Manage",
      refresh: "Refresh",
      loading: "Loading inquiries...",
      errorTitle: "Failed to load inquiries",
      retry: "Retry",
      emptyTitle: "No Inquiries Found",
      emptyDesc: "There are currently no inquiries matching your filter or search criteria.",
      modalTitle: "Inquiry Details & Follow-up",
      modalProspectInfo: "Prospect Information",
      modalMessageHeading: "Inquiry Message",
      modalActionHeading: "Administrative Action & Notes",
      modalStatusLabel: "Update Lifecycle Status:",
      modalNotesLabel: "Internal Follow-up Notes:",
      modalNotesPlaceholder: "Record conversations, WhatsApp guidance, recommended programs, or enrollment outcome...",
      btnSave: "Save Changes",
      btnSaving: "Saving...",
      btnClose: "Close",
      btnWhatsApp: "WhatsApp Chat",
      btnEmail: "Send Email",
      savedSuccess: "Inquiry updated successfully.",
      noCourseSpecified: "General Academy Inquiry",
    },
  }[locale];

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch inquiries and stats
  const fetchInquiries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const reqId = ++activeRequestIdRef.current;

    try {
      const queryParams = new URLSearchParams();
      if (filter !== "ALL") queryParams.set("status_filter", filter);
      if (typeFilter !== "ALL") queryParams.set("inquiry_type", typeFilter);
      if (debouncedSearch) queryParams.set("search", debouncedSearch);

      const [data, statsData] = await Promise.all([
        apiFetch<InquiryItem[]>(`/api/v1/inquiries?${queryParams.toString()}`),
        apiFetch<InquiryStats>(`/api/v1/inquiries/stats`).catch(() => ({
          total: 0,
          pending: 0,
          contacted: 0,
          in_progress: 0,
          resolved: 0,
          closed: 0,
        })),
      ]);

      if (reqId === activeRequestIdRef.current) {
        setInquiries(Array.isArray(data) ? data : []);
        setStats(statsData);
      }
    } catch (err: any) {
      if (reqId === activeRequestIdRef.current) {
        setError(err?.detail || err?.message || t.errorTitle);
      }
    } finally {
      if (reqId === activeRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [filter, typeFilter, debouncedSearch, t.errorTitle]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

  // Open manage modal
  const handleOpenModal = (inquiry: InquiryItem) => {
    setSelectedInquiry(inquiry);
    setModalStatus(inquiry.status);
    setModalNotes(inquiry.admin_notes || "");
    setSaveSuccess(false);
    setSaveError(null);
  };

  // Close manage modal
  const handleCloseModal = () => {
    setSelectedInquiry(null);
    setSaveSuccess(false);
    setSaveError(null);
  };

  // Save inquiry update
  const handleSaveModal = async () => {
    if (!selectedInquiry) return;
    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError(null);

    try {
      const updated = await apiFetch<InquiryItem>(
        `/api/v1/inquiries/${selectedInquiry.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: modalStatus,
            admin_notes: modalNotes,
          }),
        }
      );

      // Update in-place
      setInquiries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSelectedInquiry(updated);
      setSaveSuccess(true);

      // Refresh stats in background
      apiFetch<InquiryStats>(`/api/v1/inquiries/stats`)
        .then((s) => setStats(s))
        .catch(() => {});
    } catch (err: any) {
      setSaveError(err?.detail || err?.message || "Failed to update inquiry.");
    } finally {
      setIsSaving(false);
    }
  };

  // Helper formatting for status badges
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>{t.filterPending}</span>
          </span>
        );
      case "CONTACTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <Phone className="w-3.5 h-3.5 text-blue-600" />
            <span>{t.filterContacted}</span>
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
            <span>{t.filterInProgress}</span>
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t.filterResolved}</span>
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
            <X className="w-3.5 h-3.5 text-gray-500" />
            <span>{t.filterClosed}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
            {status}
          </span>
        );
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "ADMISSIONS_INTEREST":
        return t.typeAdmissions;
      case "PRE_REGISTRATION":
        return t.typePreReg;
      case "TEACHING_APPLICATION":
        return t.typeTeacher;
      case "GENERAL":
      default:
        return t.typeGeneral;
    }
  };

  // Clean WhatsApp number
  const getCleanPhone = (phone?: string | null) => {
    if (!phone) return null;
    return phone.replace(/[^0-9]/g, "");
  };

  return (
    <div className="space-y-6 sm:space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-[#0A5F42] via-[#085239] to-[#074631] text-white rounded-3xl p-6 sm:p-8 shadow-md relative overflow-hidden flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-emerald-100 text-xs font-semibold border border-white/15">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>{t.adminBadge}</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
            {t.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t.pageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 z-10 shrink-0">
          <button
            type="button"
            onClick={() => fetchInquiries()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/20 transition-all cursor-pointer disabled:opacity-50"
            title={t.refresh}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>{t.refresh}</span>
          </button>
        </div>
      </div>

      {/* 2. Overview Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider">
              {t.statTotal}
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-[#1C2921] mt-2 block">
            {stats.total}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider">
              {t.statPending}
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-amber-600 mt-2 block">
            {stats.pending}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider">
              {t.statInProgress}
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <RefreshCw className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-indigo-600 mt-2 block">
            {stats.in_progress + stats.contacted}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#DCE6D8] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#4A5E52] uppercase tracking-wider">
              {t.statResolved}
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-emerald-600 mt-2 block">
            {stats.resolved}
          </span>
        </div>
      </div>

      {/* 3. Filter Controls & Search Bar */}
      <div className="bg-white rounded-2xl border border-[#DCE6D8] p-4 shadow-xs space-y-4">
        {/* Status Filters & Search Grid */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === "ALL"
                  ? "bg-[#0A5F42] text-white shadow-xs"
                  : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
              }`}
            >
              {t.filterAll}
            </button>
            <button
              type="button"
              onClick={() => setFilter("PENDING")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === "PENDING"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-amber-50"
              }`}
            >
              {t.filterPending}
            </button>
            <button
              type="button"
              onClick={() => setFilter("CONTACTED")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === "CONTACTED"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-blue-50"
              }`}
            >
              {t.filterContacted}
            </button>
            <button
              type="button"
              onClick={() => setFilter("IN_PROGRESS")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === "IN_PROGRESS"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-indigo-50"
              }`}
            >
              {t.filterInProgress}
            </button>
            <button
              type="button"
              onClick={() => setFilter("RESOLVED")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filter === "RESOLVED"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-emerald-50"
              }`}
            >
              {t.filterResolved}
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[#4A5E52] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-[#DCE6D8] bg-[#F6F9F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
            />
          </div>
        </div>

        {/* Type Filter Select */}
        <div className="flex items-center gap-2 pt-2 border-t border-[#DCE6D8]/60 text-xs">
          <Filter className="w-3.5 h-3.5 text-[#4A5E52]" />
          <span className="font-semibold text-[#4A5E52]">{t.typeAll}:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[#DCE6D8] bg-[#F6F9F5] text-xs font-medium text-[#1C2921]"
          >
            <option value="ALL">{t.typeAll}</option>
            <option value="GENERAL">{t.typeGeneral}</option>
            <option value="ADMISSIONS_INTEREST">{t.typeAdmissions}</option>
            <option value="PRE_REGISTRATION">{t.typePreReg}</option>
            <option value="TEACHING_APPLICATION">{t.typeTeacher}</option>
          </select>
        </div>
      </div>

      {/* 4. Inquiries List Section */}
      <div className="bg-white rounded-3xl border border-[#DCE6D8] shadow-xs overflow-hidden">
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            <RefreshCw className="w-10 h-10 text-[#0A5F42] animate-spin" />
            <p className="text-xs sm:text-sm font-semibold text-[#4A5E52]">
              {t.loading}
            </p>
          </div>
        )}

        {!isLoading && error && (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.errorTitle}
              </h3>
              <p className="text-xs sm:text-sm text-red-600 max-w-md mx-auto">
                {error}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchInquiries()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#074631] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}

        {!isLoading && !error && inquiries.length === 0 && (
          <div className="py-16 px-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center mx-auto">
              <MessageSquare className="w-8 h-8" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
                {t.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
                {t.emptyDesc}
              </p>
            </div>
          </div>
        )}

        {/* Data Table for Desktop */}
        {!isLoading && !error && inquiries.length > 0 && (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F9F5] border-b border-[#DCE6D8] text-[#4A5E52] font-bold">
                    <th className="py-3.5 px-4 text-start">{t.tableColProspect}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColContact}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColType}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColCourse}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColStatus}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColDate}</th>
                    <th className="py-3.5 px-4 text-start">{t.tableColAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6D8]">
                  {inquiries.map((inq) => (
                    <tr
                      key={inq.id}
                      className="hover:bg-[#F9FCF8] transition-colors"
                    >
                      {/* Name & Subject */}
                      <td className="py-4 px-4 font-medium text-[#1C2921]">
                        <div className="space-y-0.5">
                          <span className="font-bold text-sm text-[#1C2921] block">
                            {inq.full_name}
                          </span>
                          {inq.subject && (
                            <span className="text-[11px] text-[#4A5E52] block line-clamp-1">
                              {inq.subject}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact Channels */}
                      <td className="py-4 px-4 text-[#4A5E52]">
                        <div className="space-y-1">
                          <a
                            href={`mailto:${inq.email}`}
                            className="flex items-center gap-1.5 text-xs text-[#0A5F42] hover:underline"
                          >
                            <Mail className="w-3.5 h-3.5 text-[#0A5F42]" />
                            <span>{inq.email}</span>
                          </a>
                          {inq.phone_number && (
                            <a
                              href={`https://wa.me/${getCleanPhone(inq.phone_number)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-xs text-emerald-700 hover:underline font-mono"
                            >
                              <Phone className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{inq.phone_number}</span>
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#EAF2E7] text-[#0A5F42] text-[11px] font-semibold">
                          {getTypeLabel(inq.inquiry_type)}
                        </span>
                      </td>

                      {/* Interested Course */}
                      <td className="py-4 px-4 text-[#4A5E52]">
                        {inq.course_title ? (
                          <span className="font-semibold text-xs text-[#1C2921] line-clamp-1">
                            {inq.course_title}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 italic">
                            {t.noCourseSpecified}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(inq.status)}
                      </td>

                      {/* Date */}
                      <td className="py-4 px-4 whitespace-nowrap text-[11px] text-[#4A5E52]">
                        {new Date(inq.created_at).toLocaleDateString(
                          locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-SA" : "en-US",
                          { month: "short", day: "numeric", year: "numeric" }
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(inq)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2E7] hover:bg-[#DCE6D8] text-[#0A5F42] text-[11px] font-bold shadow-2xs transition-all hover:scale-102 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t.actionManage}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 1024px) */}
            <div className="lg:hidden divide-y divide-[#DCE6D8]">
              {inquiries.map((inq) => (
                <div key={inq.id} className="p-4 space-y-3 hover:bg-[#F9FCF8] transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-sm text-[#1C2921]">
                        {inq.full_name}
                      </h4>
                      <span className="text-[11px] text-[#4A5E52] block">
                        {inq.email}
                      </span>
                    </div>
                    <div>{getStatusBadge(inq.status)}</div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EAF2E7] text-[#0A5F42] text-[11px] font-semibold">
                      {getTypeLabel(inq.inquiry_type)}
                    </span>
                    {inq.course_title && (
                      <span className="text-[11px] text-gray-700 font-medium">
                        • {inq.course_title}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#1C2921]/80 line-clamp-2 bg-[#F6F9F5] p-2.5 rounded-lg border border-[#DCE6D8]">
                    {inq.message}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-[#DCE6D8]/60 text-xs">
                    <span className="text-[11px] text-gray-400">
                      {new Date(inq.created_at).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenModal(inq)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0A5F42] text-white text-[11px] font-bold hover:bg-[#074631] transition-colors cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>{t.actionManage}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 5. Detailed Inquiry Management Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in-50">
          <div
            className="bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6"
            dir={isRtl ? "rtl" : "ltr"}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#DCE6D8]">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-[#0A5F42]">
                    {t.modalTitle}
                  </h3>
                  <span className="text-xs text-[#4A5E52] block">
                    ID: {selectedInquiry.id.slice(0, 8)}...
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Prospect Information Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F6F9F5] p-4 rounded-2xl border border-[#DCE6D8]">
              <div>
                <span className="text-[11px] font-semibold text-[#4A5E52] uppercase block">
                  {t.tableColProspect}
                </span>
                <span className="font-bold text-sm text-[#1C2921] block mt-0.5">
                  {selectedInquiry.full_name}
                </span>
                <span className="text-xs text-[#4A5E52] block">
                  {selectedInquiry.email}
                </span>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-[#4A5E52] uppercase block">
                  {t.tableColContact}
                </span>
                <span className="font-mono text-xs text-[#1C2921] block mt-0.5">
                  {selectedInquiry.phone_number || "Not provided"}
                </span>
                {/* Direct action links */}
                <div className="flex items-center gap-2 mt-2">
                  {selectedInquiry.phone_number && (
                    <a
                      href={`https://wa.me/${getCleanPhone(selectedInquiry.phone_number)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>{t.btnWhatsApp}</span>
                    </a>
                  )}
                  <a
                    href={`mailto:${selectedInquiry.email}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A5F42] hover:bg-[#074631] text-white text-[11px] font-bold shadow-2xs"
                  >
                    <Mail className="w-3 h-3" />
                    <span>{t.btnEmail}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Course & Message Details */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#4A5E52]">
                <span className="font-semibold">
                  {t.tableColCourse}:{" "}
                  <strong className="text-[#0A5F42]">
                    {selectedInquiry.course_title || t.noCourseSpecified}
                  </strong>
                </span>
                <span>
                  {new Date(selectedInquiry.created_at).toLocaleString()}
                </span>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#DCE6D8] shadow-2xs space-y-2">
                <span className="text-[11px] font-bold text-[#0A5F42] uppercase block">
                  {t.modalMessageHeading}:
                </span>
                <p className="text-xs sm:text-sm text-[#1C2921] leading-relaxed whitespace-pre-wrap">
                  {selectedInquiry.message}
                </p>
              </div>
            </div>

            {/* Action & Notes Form */}
            <div className="space-y-4 pt-2 border-t border-[#DCE6D8]">
              <h4 className="font-bold text-sm text-[#0A5F42]">
                {t.modalActionHeading}
              </h4>

              {/* Status Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2921] mb-1.5">
                  {t.modalStatusLabel}
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F6F9F5] text-xs font-bold text-[#1C2921] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                >
                  <option value="PENDING">{t.filterPending}</option>
                  <option value="CONTACTED">{t.filterContacted}</option>
                  <option value="IN_PROGRESS">{t.filterInProgress}</option>
                  <option value="RESOLVED">{t.filterResolved}</option>
                  <option value="CLOSED">{t.filterClosed}</option>
                </select>
              </div>

              {/* Internal Notes Textarea */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2921] mb-1.5">
                  {t.modalNotesLabel}
                </label>
                <textarea
                  rows={4}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder={t.modalNotesPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F6F9F5] text-xs text-[#1C2921] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A5F42] resize-y"
                />
              </div>

              {saveSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.savedSuccess}</span>
                </div>
              )}

              {saveError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DCE6D8]">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl border border-[#DCE6D8] text-xs font-bold text-[#4A5E52] hover:bg-gray-50 transition-colors cursor-pointer"
              >
                {t.btnClose}
              </button>
              <button
                type="button"
                onClick={handleSaveModal}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-md transition-all hover:scale-102 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? t.btnSaving : t.btnSave}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
