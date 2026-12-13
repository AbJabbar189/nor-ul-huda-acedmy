import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { Breadcrumbs } from "../../../components/ui/Breadcrumbs";
import { Badge } from "../../../components/ui/Badge";
import { BookOpen, Clock, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react";

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") return {};
  const dict = dictionaries[locale as Locale];
  return {
    title: dict.blogPage.title,
    description: dict.blogPage.subtitle,
  };
}

async function ArticlesGrid({ currentLocale }: { currentLocale: Locale }) {
  const dict = dictionaries[currentLocale];
  const t = dict.blogPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Load dynamic articles from backend API if available
  let dynamicArticles: any[] = [];
  const backendBase =
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${backendBase}/api/v1/articles?locale=${currentLocale}`, {
      cache: "no-store",
    });
    if (res.ok) {
      dynamicArticles = await res.json();
    }
  } catch (e) {
    // backend unavailable
  }

  // Show only articles managed in Admin Portal
  const displayArticles = dynamicArticles.map((a) => ({
    slug: a.slug,
    title: a.title,
    category: a.category,
    summary: a.summary,
    readTime: a.read_time || a.readTime || "5 منٹ",
    content: a.content || [],
    isDraft: Boolean(a.is_draft),
  }));

  if (displayArticles.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE6D8] bg-white p-12 text-center mb-14 space-y-2">
        <p className="text-base font-bold text-[#0A5F42]">
          {currentLocale === "ur"
            ? "ابھی کوئی مضمون شائع نہیں ہوا۔"
            : currentLocale === "ar"
            ? "لا توجد مقالات منشورة حالياً."
            : "No articles published yet."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-14">
      {displayArticles.map((article: any) => (
        <article
          key={article.slug}
          className="card-zoom flex flex-col rounded-2xl border border-[#DCE6D8] border-t-4 border-t-[#0A5F42] hover:border-t-[#C9A227] bg-white p-6 sm:p-7 shadow-sm hover:shadow-lg hover:shadow-[#0A5F42]/8 transition-all duration-300 relative group"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <Badge variant="olive" size="sm">
              {article.category}
            </Badge>
            <div className="flex items-center gap-1.5 text-xs text-[#4A5E52]">
              <Clock className="w-3.5 h-3.5 text-[#68912B]" />
              <span>{article.readTime}</span>
            </div>
          </div>

          <h2 className="text-xl font-bold text-[#0A5F42] group-hover:text-[#008102] transition-colors my-2 leading-snug">
            <Link href={`/${currentLocale}/blog/${article.slug}`}>
              {article.title}
            </Link>
          </h2>

          <p className="text-sm text-[#4A5E52] leading-relaxed mb-6 grow">
            {article.summary}
          </p>

          <div className="pt-4 border-t border-[#DCE6D8] flex items-center justify-between">
            <Link
              href={`/${currentLocale}/blog/${article.slug}`}
              className="text-sm font-bold text-[#0A5F42] hover:text-[#008102] flex items-center gap-1.5 transition-colors focus:outline-hidden focus:ring-1 focus:ring-[#0A5F42] rounded-sm py-1"
            >
              <span>{t.readMoreBtn}</span>
              <ArrowIcon className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.blogPage;

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[{ label: t.title }]}
        />

        {/* Hero Section */}
        <div className="mt-6 mb-12 text-center max-w-3xl mx-auto space-y-4">
          <div className="flex justify-center pb-2">
            <Badge variant="olive" size="md">
              {t.badge}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0A5F42] leading-tight py-2">
            {t.title}
          </h1>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed pt-2">
            {t.subtitle}
          </p>
        </div>

        {/* Editorial Notice */}
        <div className="mb-12 p-3.5 rounded-xl bg-white border border-[#DCE6D8] shadow-xs flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#4A5E52] max-w-2xl mx-auto text-center">
          <AlertCircle className="w-4 h-4 text-[#68912B] shrink-0" />
          <span>{t.editorialNotice}</span>
        </div>

        {/* Articles Grid */}
        <Suspense fallback={<div className="h-48" />}>
          <ArticlesGrid currentLocale={currentLocale} />
        </Suspense>
      </div>
    </div>
  );
}
