import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { siteConfig } from "../../../lib/config";
import { ShieldCheck, ArrowRight, ArrowLeft, MessageCircle, Loader2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { LoginForm } from "../../../components/forms/LoginForm";

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ur" && locale !== "ar" && locale !== "en") {
    notFound();
  }

  const currentLocale = locale as Locale;
  const dict = dictionaries[currentLocale];
  const isRtl = dict.direction === "rtl";
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const content = {
    ur: {
      title: "طلبہ و اساتذہ لاگ ان پورٹل",
      badge: "نور الہدیٰ اکیڈمی پورٹل",
      subtitle: "باقاعدہ داخلہ شدہ طلبہ اور نامزد اساتذہ اپنے لاگ ان تفصیلات کے ساتھ داخل ہوں۔",
      inquiryPrompt: "داخلہ، کورسز یا لاگ ان رہنمائی کے لیے ہم سے رابطہ فرمائیں:",
      backHome: "مرکزی صفحہ پر واپس جائیں",
    },
    ar: {
      title: "بوابة تسجيل الدخول للطلاب وهيئة التدريس",
      badge: "بوابة أكاديمية نور الهدى",
      subtitle: "يرجى تسجيل الدخول باستخدام البريد الإلكتروني وكلمة المرور الخاصة بك.",
      inquiryPrompt: "للمساعدة حول التسجيل والدخول، تواصل معنا عبر واتساب:",
      backHome: "العودة إلى الصفحة الرئيسية",
    },
    en: {
      title: "Student & Faculty Portal Sign In",
      badge: "Noorul Huda Academy LMS",
      subtitle: "Enrolled students and assigned faculty can sign in using their registered credentials.",
      inquiryPrompt: "For admission inquiries or portal access assistance, contact us on WhatsApp:",
      backHome: "Return to Homepage",
    },
  }[currentLocale];

  return (
    <div className="py-12 md:py-20 px-4 sm:px-6 lg:px-8 bg-[#F4F8F3] min-h-[calc(100vh-5rem)] flex items-center justify-center">
      <div className="w-full max-w-4xl rounded-3xl overflow-hidden bg-white border border-[#DCE6D8] shadow-xl shadow-[#0A5F42]/10 grid grid-cols-1 md:grid-cols-12">
        {/* Brand Showcase Panel */}
        <div className="md:col-span-5 relative bg-[#063A28] text-white p-8 sm:p-10 flex flex-col items-center justify-center text-center space-y-5 overflow-hidden">
          <Image
            src="/brand/course-cover.jpg"
            alt=""
            fill
            className="object-cover opacity-35"
          />
          <div className="relative z-10 space-y-4">
            <div className="w-24 h-24 mx-auto rounded-full bg-white p-2.5 shadow-lg ring-2 ring-[#C9A227]/60 ring-offset-4 ring-offset-[#063A28] flex items-center justify-center">
              <Image
                src="/brand/logo.jpg"
                alt="Noorul Huda Academy"
                width={84}
                height={84}
                className="object-contain"
              />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">
                {dict.site.academyName}
              </h2>
              <p className="text-sm text-[#E3C878] font-arabic">
                {dict.site.academyNameArabic}
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-[#E3C878]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{content.badge}</span>
            </div>

            <p className="text-xs text-white/75 leading-relaxed">
              {content.subtitle}
            </p>
          </div>
        </div>

        {/* Login Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="space-y-1 text-center md:text-start">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0A5F42]">
                {content.title}
              </h1>
            </div>

            <Suspense fallback={<div className="flex justify-center p-6"><Loader2 className="w-6 h-6 animate-spin text-[#0A5F42]" /></div>}>
              <LoginForm locale={currentLocale} />
            </Suspense>

            <div className="pt-4 border-t border-[#DCE6D8] space-y-3">
              <p className="text-xs text-[#4A5E52] text-center">{content.inquiryPrompt}</p>
              <Button
                variant="whatsapp"
                size="sm"
                href={`https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%2C%20I%20need%20help%20with%20the%20academy%20portal.`}
                external
                icon={<MessageCircle className="w-4 h-4" />}
                className="w-full justify-center text-xs shadow-sm"
              >
                {dict.ctaSection.whatsappButton}
              </Button>
            </div>
          </div>

          <div className="text-center md:text-start pt-2">
            <Link
              href={`/${locale}`}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#0A5F42] hover:text-[#B08D57] transition-colors"
            >
              <BackArrow className="w-4 h-4" />
              <span>{content.backHome}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
