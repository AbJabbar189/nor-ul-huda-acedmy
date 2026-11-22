"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { Locale } from "../../../../../lib/types";
import { apiFetch } from "../../../../../lib/api-client";
import { Button } from "../../../../../components/ui/Button";
import { Badge } from "../../../../../components/ui/Badge";
import {
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Clock,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  RefreshCw,
} from "lucide-react";

interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  content: string[];
  read_time: string;
  language: string;
  is_draft: boolean;
  created_at: string;
  author?: string;
}

const CATEGORY_SUGGESTIONS = [
  "درسِ نظامی و فقہ",
  "علم النحو",
  "علم الصرف",
  "فہمِ قرآن و تفسیر",
  "لسان و بلاغت",
  "حدیث و سنت",
  "تعلیمی منہج",
  "فکری و دعوتی",
];

export default function AdminArticlesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const isRtl = locale === "ur" || locale === "ar";

  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    category: "درسِ نظامی و فقہ",
    read_time: "5 منٹ",
    language: "ur",
    summary: "",
    content: "",
    is_draft: false,
  });

  const fetchArticles = async () => {
    setIsLoading(true);
    try {
      const data = await apiFetch<ArticleItem[]>("/api/v1/admin/articles");
      setArticles(data || []);
    } catch (err: any) {
      console.error("Failed to fetch articles:", err);
      // Fallback: try public endpoint
      try {
        const pub = await apiFetch<ArticleItem[]>("/api/v1/articles");
        setArticles(pub || []);
      } catch (e) {
        setArticles([]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  // Auto-generate slug from English transliteration or clean string
  const handleTitleChange = (val: string) => {
    setFormData((prev) => {
      const updated = { ...prev, title: val };
      if (!prev.slug || prev.slug.startsWith("article-")) {
        // generate a clean random/timestamp slug
        updated.slug = "maqala-" + Date.now().toString().slice(-6);
      }
      return updated;
    });
  };

  const handleSelectCategory = (cat: string) => {
    setFormData((prev) => ({ ...prev, category: cat }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setStatusMessage({ type: "error", text: "براہِ کرم مقالے کا عنوان درج کریں۔" });
      return;
    }
    if (!formData.summary.trim()) {
      setStatusMessage({ type: "error", text: "براہِ کرم مختصر خلاصہ درج کریں۔" });
      return;
    }
    if (!formData.content.trim()) {
      setStatusMessage({ type: "error", text: "براہِ کرم مقالے کا تفصیلی متن درج کریں۔" });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    // Split paragraphs by blank line or newline
    const paragraphs = formData.content
      .split(/\n\s*\n|\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const payload = {
      title: formData.title.trim(),
      slug:
        formData.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-") ||
        "article-" + Date.now(),
      category: formData.category.trim(),
      read_time: formData.read_time.trim() || "5 منٹ",
      language: formData.language,
      summary: formData.summary.trim(),
      content: paragraphs,
      is_draft: formData.is_draft,
    };

    try {
      await apiFetch("/api/v1/admin/articles", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setStatusMessage({
        type: "success",
        text: "مقالہ کامیابی سے شامل کر دیا گیا ہے اور ویب سائٹ پر شائع ہو چکا ہے!",
      });

      // Reset form and reload
      setFormData({
        title: "",
        slug: "",
        category: "درسِ نظامی و فقہ",
        read_time: "5 منٹ",
        language: "ur",
        summary: "",
        content: "",
        is_draft: false,
      });

      setTimeout(() => {
        setIsModalOpen(false);
        setStatusMessage(null);
      }, 1500);

      fetchArticles();
    } catch (err: any) {
      console.error(err);
      setStatusMessage({
        type: "error",
        text: err?.message || "مقالہ محفوظ کرنے میں دشواری پیش آئی ہے۔ براہِ کرم دوبارہ کوشش کریں۔",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`کیا آپ واقعی اس مقالے کو حذف کرنا چاہتے ہیں؟\n"${title}"`)) {
      return;
    }

    try {
      await apiFetch(`/api/v1/admin/articles/${id}`, {
        method: "DELETE",
      });
      fetchArticles();
    } catch (err: any) {
      alert("حذف کرنے میں دشواری: " + (err?.message || "خرابی پیش آئی"));
    }
  };

  const filteredArticles = articles.filter(
    (a) =>
      a.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.summary?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Top Banner & Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-[#0A5F42] to-[#008102] text-white shadow-md">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span>علمی اشاعت و مقالہ نگاری</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            علمی مقالات و مضامین کی نظم و تدوین
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl">
            اکیڈمی کے تحقیقی مقالات، درسِ نظامی، عربی لسان اور علومِ قرآن کے مضامین کو منظم و شائع کریں۔
          </p>
        </div>

        {/* Primary Action Button */}
        <Button
          variant="pale"
          size="lg"
          onClick={() => setIsModalOpen(true)}
          icon={<Plus className="w-5 h-5 text-[#0A5F42]" />}
          className="bg-white text-[#0A5F42] hover:bg-[#EAF2E7] font-bold shadow-md shrink-0 w-full sm:w-auto justify-center"
        >
          نیا مقالہ شامل کریں
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#DCE6D8] shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-[#4A5E52]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="عنوان یا زمرہ تلاش کریں..."
            className="w-full ps-9 pe-4 py-2 text-sm rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#4A5E52] w-full sm:w-auto justify-between sm:justify-end">
          <span>کل مقالات: <strong className="text-[#0A5F42]">{articles.length}</strong></span>
          <button
            onClick={fetchArticles}
            className="p-2 rounded-lg hover:bg-[#EAF2E7] text-[#0A5F42] transition-colors"
            title="ریفریش کریں"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Articles List / Grid */}
      {isLoading ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#DCE6D8]">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#0A5F42] mb-3" />
          <p className="text-sm font-semibold text-[#4A5E52]">مقالات لوڈ ہو رہے ہیں...</p>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#DCE6D8] shadow-xs">
          <FileText className="w-12 h-12 text-[#68912B]/40 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-[#0A5F42] mb-1">کوئی مقالہ نہیں ملا</h3>
          <p className="text-xs sm:text-sm text-[#4A5E52] max-w-md mx-auto mb-6">
            ابھی تک کوئی مقالہ شامل نہیں کیا گیا یا تلاش کے نتائج خالی ہیں۔
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={() => setIsModalOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            پہلا مقالہ شامل کریں
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredArticles.map((art) => (
            <div
              key={art.id || art.slug}
              className="flex flex-col justify-between p-6 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs hover:border-[#0A5F42]/40 hover:shadow-md transition-all duration-300 relative group"
            >
              <div>
                {/* Badges */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <Badge variant="olive" size="sm">
                    {art.category}
                  </Badge>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        art.is_draft
                          ? "bg-amber-100 text-amber-800 border border-amber-200"
                          : "bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/30"
                      }`}
                    >
                      {art.is_draft ? "ڈرافٹ" : "شائع شدہ"}
                    </span>
                    <span className="text-xs text-[#4A5E52] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#68912B]" />
                      {art.read_time || "5 منٹ"}
                    </span>
                  </div>
                </div>

                {/* Title */}
                <h3 className="text-lg font-bold text-[#0A5F42] group-hover:text-[#008102] transition-colors leading-[1.8] mb-2">
                  {art.title}
                </h3>

                {/* Summary */}
                <p className="text-xs text-[#4A5E52] leading-relaxed mb-4 line-clamp-3">
                  {art.summary}
                </p>
              </div>

              {/* Card Footer Actions */}
              <div className="pt-4 border-t border-[#DCE6D8]/60 flex items-center justify-between text-xs mt-4">
                <Link
                  href={`/${locale}/blog/${art.slug}`}
                  target="_blank"
                  className="font-bold text-[#0A5F42] hover:text-[#008102] inline-flex items-center gap-1 transition-colors"
                >
                  <span>ویب سائٹ پر دیکھیں</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                <button
                  onClick={() => handleDelete(art.id || art.slug, art.title)}
                  className="text-red-600 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                  title="مقالہ حذف کریں"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Article Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl p-6 sm:p-8 my-8 max-h-[90vh] overflow-y-auto text-start">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#DCE6D8] mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#0A5F42]">نیا علمی مقالہ شامل کریں</h2>
                  <p className="text-xs text-[#4A5E52]">تحقیقی یا درسی مقالہ ویب سائٹ پر شائع کریں</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-[#4A5E52] hover:bg-[#F7FAF5] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification alert */}
            {statusMessage && (
              <div
                className={`mb-6 p-4 rounded-xl flex items-start gap-3 text-xs sm:text-sm font-medium ${
                  statusMessage.type === "success"
                    ? "bg-[#EAF2E7] text-[#0A5F42] border border-[#68912B]/40"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {statusMessage.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-[#008102]" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  مقالے کا عنوان <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="مثلاً: عصرِ حاضر میں درسِ نظامی اور عربی علوم کی ضرورت"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                />
              </div>

              {/* URL Slug & Read Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                    انگلش لنک / سلگ (URL Slug)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="darse-nizami-ahmiyat"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                  <span className="text-[10px] text-[#4A5E52] block mt-1">
                    ویب سائٹ پر یہ لنک بنے گا: /ur/blog/{formData.slug || "..."}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                    اندازاً مطالعے کا وقت
                  </label>
                  <input
                    type="text"
                    value={formData.read_time}
                    onChange={(e) => setFormData({ ...formData, read_time: e.target.value })}
                    placeholder="5 منٹ"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  زمرہ / کیٹیگری
                </label>
                <input
                  type="text"
                  required
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_SUGGESTIONS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                        formData.category === cat
                          ? "bg-[#0A5F42] text-white border-[#0A5F42]"
                          : "bg-white text-[#4A5E52] border-[#DCE6D8] hover:bg-[#EAF2E7]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  کارڈ کا مختصر خلاصہ (Card Summary) <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={formData.summary}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  placeholder="مقالے کا دو تین سطروں میں تعارف جو ہوم پیج اور لسٹ کے کارڈ پر نظر آئے گا..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#0A5F42] leading-relaxed"
                />
              </div>

              {/* Full Content */}
              <div>
                <label className="block text-xs font-bold text-[#1C2921] mb-1.5">
                  مقالے کا تفصیلی متن / پیراگراف (Full Content) <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={8}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="یہاں پورا مضمون لکھیں یا پیسٹ کریں۔ ہر نئے پیراگراف کے لیے ایک بار Enter (نئی لائن) دبائیں..."
                  className="w-full px-4 py-3 rounded-xl border border-[#DCE6D8] bg-[#F7FAF5] text-sm focus:outline-none focus:ring-2 focus:ring-[#0A5F42] leading-[2.0]"
                />
                <span className="text-[10px] text-[#4A5E52] block mt-1">
                  💡 رہنمائی: ہر پیراگراف الگ لائن میں لکھیں۔ ویب سائٹ پر یہ خودکار طور پر خوبصورت نستعلیق پیراگراف میں ڈھل جائے گا۔
                </span>
              </div>

              {/* Draft / Published Toggle */}
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8]">
                <input
                  type="checkbox"
                  id="draftToggle"
                  checked={formData.is_draft}
                  onChange={(e) => setFormData({ ...formData, is_draft: e.target.checked })}
                  className="w-4 h-4 accent-[#0A5F42] rounded-sm cursor-pointer"
                />
                <label htmlFor="draftToggle" className="text-xs font-semibold text-[#1C2921] cursor-pointer">
                  اس مقالے کو ابھی صرف ڈرافٹ (مسودہ) رکھیں، ویب سائٹ پر ابھی شائع نہ کریں۔
                </label>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DCE6D8]">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsModalOpen(false)}
                >
                  منسوخ کریں
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSubmitting}
                  icon={isSubmitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                >
                  {isSubmitting ? "محفوظ ہو رہا ہے..." : "مقالہ شائع کریں"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
