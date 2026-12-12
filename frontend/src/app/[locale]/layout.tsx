import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Locale } from "../../lib/types";
import { dictionaries } from "../../content/translations";
import { Navbar } from "../../components/layout/Navbar";
import { Footer } from "../../components/layout/Footer";
import { AuthProvider } from "../../lib/auth-context";
import { siteConfig } from "../../lib/config";
import { MessageCircle } from "lucide-react";

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") {
    return {};
  }

  const dict = dictionaries[locale as Locale];
  const baseUrl = "https://noorulhuda.academy";

  return {
    title: {
      template: `%s | ${dict.site.academyName}`,
      default: `${dict.site.academyName} | ${dict.site.tagline}`,
    },
    description: dict.site.description,
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages: {
        ur: `${baseUrl}/ur`,
        ar: `${baseUrl}/ar`,
        en: `${baseUrl}/en`,
        "x-default": `${baseUrl}/ur`,
      },
    },
    openGraph: {
      title: `${dict.site.academyName} — ${dict.hero.heading}`,
      description: dict.site.description,
      url: `${baseUrl}/${locale}`,
      siteName: dict.site.academyName,
      images: [
        {
          url: "/brand/logo.jpg",
          width: 800,
          height: 800,
          alt: dict.site.academyName,
        },
      ],
      locale: locale === "ur" ? "ur_PK" : locale === "ar" ? "ar_SA" : "en_US",
      type: "website",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (locale !== "ur" && locale !== "ar" && locale !== "en") {
    notFound();
  }

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const isRtl = dict.direction === "rtl";

  const fontClass =
    currentLocale === "ur"
      ? "font-urdu leading-[1.8]"
      : currentLocale === "ar"
      ? "font-arabic leading-[1.85]"
      : "font-english leading-[1.6]";

  return (
    <AuthProvider>
      <div
        dir={isRtl ? "rtl" : "ltr"}
        lang={currentLocale}
        className={`${fontClass} min-h-screen flex flex-col justify-between`}
      >
        <Navbar dict={dict} locale={currentLocale} />
        <main className="flex-1">{children}</main>
        <Footer dict={dict} locale={currentLocale} />

        {/* Floating Quick WhatsApp Action Button */}
        <a
          href={
            siteConfig.whatsappNumber
              ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalamu%20Alaikum%20Noorul%20Huda%20Academy`
              : `/${currentLocale}/contact`
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp Support"
          title={dict.nav.whatsappConsult}
          className="fixed bottom-5 end-5 z-40 flex items-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white p-3.5 sm:px-4 sm:py-3 rounded-full shadow-lg ring-2 ring-white/80 hover:shadow-xl hover:scale-105 transition-all duration-300"
        >
          <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 fill-current shrink-0" />
          <span className="hidden sm:inline-block text-xs sm:text-sm font-bold">
            {dict.nav.whatsappConsult}
          </span>
        </a>
      </div>
    </AuthProvider>
  );
}
