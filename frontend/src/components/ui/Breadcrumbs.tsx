import React from "react";
import Link from "next/link";
import { ChevronRight, ChevronLeft, Home } from "lucide-react";
import { Locale } from "../../lib/types";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  locale: Locale;
  items: BreadcrumbItem[];
  homeLabel?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  locale,
  items,
  homeLabel = "Home",
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const Separator = isRtl ? ChevronLeft : ChevronRight;

  const breadcrumbsList = [
    { label: homeLabel, href: `/${locale}` },
    ...items,
  ];

  // Schema.org BreadcrumbList structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbsList.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: item.href ? `https://noorulhuda.academy${item.href}` : undefined,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="py-4">
        <ol className="flex items-center flex-wrap gap-2 text-sm text-[#4A5E52]">
          <li>
            <Link
              href={`/${locale}`}
              className="hover:text-[#0A5F42] transition-colors flex items-center gap-1.5 focus:outline-hidden focus:ring-1 focus:ring-[#0A5F42] rounded-sm"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{homeLabel}</span>
            </Link>
          </li>
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={index} className="flex items-center gap-2">
                <Separator className="w-3.5 h-3.5 text-[#68912B] shrink-0" aria-hidden="true" />
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className="hover:text-[#0A5F42] transition-colors focus:outline-hidden focus:ring-1 focus:ring-[#0A5F42] rounded-sm"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="font-semibold text-[#0A5F42]" aria-current="page">
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
};
