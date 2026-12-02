import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Locale } from "../../../../lib/types";
import { dictionaries } from "../../../../content/translations";
import { Breadcrumbs } from "../../../../components/ui/Breadcrumbs";
import { Badge } from "../../../../components/ui/Badge";
import { Button } from "../../../../components/ui/Button";
import { Clock, BookOpen, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react";

interface ArticleDetailPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export function generateStaticParams() {
  const locales: Locale[] = ["ur", "ar", "en"];
  const params: { locale: string; slug: string }[] = [];

  for (const locale of locales) {
    const articles = dictionaries[locale]?.blogPage?.articles || [];
    for (const article of articles) {
      params.push({ locale, slug: article.slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: ArticleDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") return {};
  const dict = dictionaries[locale as Locale];
  let article = dict.blogPage.articles.find((a) => a.slug === slug);
  const backendBase =
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  if (!article) {
    try {
      const res = await fetch(`${backendBase}/api/v1/articles/${slug}`);
      if (res.ok) {
        const data = await res.json();
        article = {
          slug: data.slug,
          title: data.title,
          category: data.category,
          summary: data.summary,
          readTime: data.read_time || "5 منٹ",
          content: data.content || [],
          isDraft: Boolean(data.is_draft),
        };
      }
    } catch (e) {}
  }
  if (!article) return {};

  return {
    title: article.title,
    description: article.summary,
  };
}

export default async function ArticleDetailPage({ params }: ArticleDetailPageProps) {
  const { locale, slug } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") notFound();

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const t = dict.blogPage;
  const isRtl = currentLocale === "ur" || currentLocale === "ar";
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  let article = t.articles.find((a) => a.slug === slug);
  const backendBase =
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  if (!article) {
    try {
      const res = await fetch(`${backendBase}/api/v1/articles/${slug}`, {
        next: { revalidate: 10 },
      });
      if (res.ok) {
        const data = await res.json();
        article = {
          slug: data.slug,
          title: data.title,
          category: data.category,
          summary: data.summary,
          readTime: data.read_time || "5 منٹ",
          content: data.content || [],
          isDraft: Boolean(data.is_draft),
        };
      }
    } catch (e) {}
  }
  if (!article) notFound();

  // Schema.org Article (Zero invented author identities or publication dates)
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary,
    publisher: {
      "@type": "EducationalOrganization",
      name: dict.site.academyName,
      url: "https://noorulhuda.academy",
    },
    inLanguage: currentLocale === "ur" ? "ur" : currentLocale === "ar" ? "ar" : "en",
  };

  return (
    <div className="py-8 sm:py-12 bg-[#F7FAF5]">
      {/* Schema.org Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <Breadcrumbs
          locale={currentLocale}
          homeLabel={dict.nav.home}
          items={[
            { label: dict.nav.blog, href: `/${currentLocale}/blog` },
            { label: article.title },
          ]}
        />

        {/* Article Container */}
        <article className="mt-4 rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-12 shadow-xs">
          {/* Header */}
          <header className="mb-8 pb-6 border-b border-[#DCE6D8]">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <Badge variant="olive" size="md">
                {article.category}
              </Badge>
              <div className="flex items-center gap-1.5 text-xs text-[#4A5E52]">
                <Clock className="w-3.5 h-3.5 text-[#68912B]" />
                <span>{article.readTime}</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-[#0A5F42] leading-tight mb-4">
              {article.title}
            </h1>

            <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
              {article.summary}
            </p>
          </header>

          {/* Article Body */}
          <div className="space-y-6 text-base text-[#1C2921] leading-relaxed">
            {article.content.map((paragraph, idx) => (
              <p key={idx} className="leading-relaxed">
                {paragraph}
              </p>
            ))}
          </div>

          {/* Editorial Integrity Box */}
          <div className="mt-10 p-4 rounded-xl bg-[#F7FAF5] border border-[#DCE6D8] flex items-center gap-3 text-xs text-[#4A5E52]">
            <AlertCircle className="w-4 h-4 text-[#68912B] shrink-0" />
            <span>{t.editorialNotice}</span>
          </div>

          {/* Navigation Footer */}
          <div className="mt-8 pt-6 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href={`/${currentLocale}/blog`}
              className="text-sm font-semibold text-[#0A5F42] hover:underline flex items-center gap-1.5"
            >
              <ArrowIcon className="w-4 h-4" />
              <span>{t.backToArticles}</span>
            </Link>

            <Button
              variant="outline"
              size="sm"
              href={`/${currentLocale}/courses`}
              icon={<BookOpen className="w-4 h-4" />}
            >
              {dict.coursesPage.title}
            </Button>
          </div>
        </article>
      </div>
    </div>
  );
}
