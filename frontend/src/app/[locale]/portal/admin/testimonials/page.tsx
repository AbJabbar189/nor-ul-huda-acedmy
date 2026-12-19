"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../../../../lib/api-client";
import { Locale } from "../../../../../lib/types";
import {
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  Loader2,
  MapPin,
  GraduationCap,
  Clock,
} from "lucide-react";

interface AdminTestimonial {
  id: string;
  student_name: string;
  location: string | null;
  course_name: string | null;
  rating: number;
  review_text: string;
  is_arabic: boolean;
  is_approved: boolean;
  created_at: string;
}

export default function AdminTestimonialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const isRtl = locale === "ur" || locale === "ar";

  const [reviews, setReviews] = useState<AdminTestimonial[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const t = {
    ur: {
      title: "طلبہ کے تاثرات کا انتظام",
      subtitle:
        "ویب سائٹ پر آنے والے نئے تاثرات کی جانچ، منظوری اور حذف کرنے کا پینل۔",
      refresh: "تازہ کریں",
      pendingBadge: "زیرِ منظوری",
      approvedBadge: "منظور شدہ",
      approve: "منظور کریں",
      unapprove: "منظوری واپس لیں",
      delete: "حذف کریں",
      empty: "ابھی تک کوئی نیا تاثر جمع نہیں کروایا گیا۔",
      confirmDelete: "کیا آپ واقعی یہ تاثر حذف کرنا چاہتے ہیں؟",
      loadError: "تاثرات لوڈ کرنے میں مسئلہ پیش آیا۔",
    },
    ar: {
      title: "إدارة آراء الطلاب",
      subtitle: "مراجعة واعتماد أو حذف الآراء المرسلة من الموقع.",
      refresh: "تحديث",
      pendingBadge: "قيد المراجعة",
      approvedBadge: "معتمد",
      approve: "اعتماد",
      unapprove: "إلغاء الاعتماد",
      delete: "حذف",
      empty: "لا توجد آراء مرسلة حتى الآن.",
      confirmDelete: "هل أنت متأكد من حذف هذا الرأي؟",
      loadError: "تعذر تحميل الآراء.",
    },
    en: {
      title: "Student Reviews Moderation",
      subtitle:
        "Approve, unpublish, or delete student reviews submitted from the public website.",
      refresh: "Refresh",
      pendingBadge: "Pending",
      approvedBadge: "Approved",
      approve: "Approve",
      unapprove: "Unapprove",
      delete: "Delete",
      empty: "No student reviews have been submitted yet.",
      confirmDelete: "Are you sure you want to delete this review?",
      loadError: "Failed to load student reviews.",
    },
  }[locale];

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<AdminTestimonial[]>("/api/v1/admin/testimonials");
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadError);
    } finally {
      setIsLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleToggleApprove = async (item: AdminTestimonial) => {
    setBusyId(item.id);
    setError(null);
    try {
      const updated = await apiFetch<AdminTestimonial>(
        `/api/v1/admin/testimonials/${item.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ is_approved: !item.is_approved }),
        }
      );
      setReviews((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadError);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/testimonials/${id}`, { method: "DELETE" });
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadError);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0A5F42]">{t.title}</h1>
          <p className="text-sm text-[#4A5E52] mt-1">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadReviews}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#DCE6D8] text-sm font-semibold text-[#0A5F42] hover:bg-[#EAF2E7] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-[#0A5F42]">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#DCE6D8] p-12 text-center text-[#4A5E52]">
          {t.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {reviews.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#DCE6D8] p-5 sm:p-6 shadow-xs flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-[#0A5F42] text-base">
                    {item.student_name}
                  </span>
                  {item.location && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#4A5E52]">
                      <MapPin className="w-3.5 h-3.5 text-[#68912B]" />
                      {item.location}
                    </span>
                  )}
                  {item.course_name && (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-[#EAF2E7] text-[#0A5F42] font-medium">
                      <GraduationCap className="w-3.5 h-3.5 text-[#C9A227]" />
                      {item.course_name}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5 text-[#C9A227]">
                    {[...Array(Math.min(5, Math.max(1, item.rating || 5)))].map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    item.is_approved
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {item.is_approved ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  <span>{item.is_approved ? t.approvedBadge : t.pendingBadge}</span>
                </span>
              </div>

              <p
                dir="auto"
                className={`text-sm text-[#1C2921] leading-relaxed bg-[#F9FBF8] rounded-xl p-4 border border-[#DCE6D8]/70 ${
                  item.is_arabic ? "font-arabic text-base" : ""
                }`}
              >
                {item.review_text}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => handleToggleApprove(item)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    item.is_approved
                      ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                      : "bg-[#0A5F42] text-white hover:bg-[#084D35]"
                  }`}
                >
                  {item.is_approved ? (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t.unapprove}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.approve}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => handleDelete(item.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.delete}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
