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
import { ArabicWatermark } from "../../../components/ui/ArabicWatermark";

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
      title: "پورٹل سائن ان",
      badge: "نور الہدیٰ اکیڈمی پورٹل",
      subtitle: "خوش آمدید! اپنی ای میل اور پاس ورڈ کے ساتھ پورٹل میں داخل ہوں۔",
      panelDesc: "منظم اسلامی و عربی تعلیم، آن لائن کلاسز اور اساتذہ کی نگرانی میں سیکھنے کا باوقار پلیٹ فارم۔",
      features: ["منظم درسِ نظامی و عربی نصاب", "طلبہ و اساتذہ ڈیش بورڈ", "آن لائن امتحانات و اسناد"],
      inquiryPrompt: "لاگ ان یا داخلے میں رہنمائی کے لیے:",
      backHome: "مرکزی صفحہ پر واپس جائیں",
    },
    ar: {
      title: "تسجيل الدخول للبوابة",
      badge: "بوابة أكاديمية نور الهدى",
      subtitle: "مرحباً بعودتك! سجّل الدخول باستخدام بريدك الإلكتروني وكلمة المرور.",
      panelDesc: "منصة تعليمية متكاملة للدراسات الإسلامية واللغة العربية بإشراف نخبة من الأساتذة.",
      features: ["مناهج دراسية منظمة", "لوحة تحكم للطالب والمعلم", "اختبارات وتقييمات إلكترونية"],
      inquiryPrompt: "للمساعدة في الدخول أو التسجيل:",
      backHome: "العودة إلى الصفحة الرئيسية",
    },
    en: {
      title: "Portal Sign In",
      badge: "Noorul Huda Academy LMS",
      subtitle: "Welcome back! Sign in with your registered email and password.",
      panelDesc: "A refined online academy for Dars-e-Nizami, Classical Arabic, and Islamic Sciences.",
      features: ["Structured Curriculum", "Student & Faculty Dashboards", "Online Exams & Evaluation"],
      inquiryPrompt: "Need help accessing your portal?",
      backHome: "Return to Homepage",
    },
  }[currentLocale];

  return (
    <div className="relative py-12 md:py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-[#EAF3E9] via-[#F7FAF5] to-[#E2EEE0] min-h-[calc(100vh-5rem)] flex items-center justify-center overflow-hidden">
      {/* Soft Ambient Glows */}
      <div className="absolute -top-24 -start-24 w-96 h-96 rounded-full bg-[#0A5F42]/8 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -end-24 w-96 h-96 rounded-full bg-[#C9A227]/12 blur-3xl pointer-events-none" />
      <ArabicWatermark variant="light" />

      <div className="relative w-full max-w-4xl rounded-3xl overflow-hidden bg-white border border-[#DCE6D8] shadow-2xl shadow-[#0A5F42]/12 grid grid-cols-1 md:grid-cols-12">
        {/* Left Royal Emerald Brand Showcase */}
        <div className="md:col-span-5 relative bg-[#063A28] text-white p-8 sm:p-10 flex flex-col items-center justify-between text-center overflow-hidden">
          <Image
            src="/brand/course-cover.jpg"
            alt=""
            fill
            className="object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#063A28]/50 via-transparent to-[#063A28]/80 pointer-events-none" />

          <div className="relative z-10 w-full flex justify-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-[#C9A227]/40 text-[11px] font-semibold text-[#E3C878]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{content.badge}</span>
            </div>
          </div>

          <div className="relative z-10 my-8 space-y-4">
            <div className="w-24 h-24 mx-auto rounded-full overflow-hidden bg-white p-2.5 shadow-xl ring-2 ring-[#C9A227]/70 ring-offset-4 ring-offset-[#063A28] flex items-center justify-center">
              <Image
                src="/brand/logo.jpg"
                alt="Noorul Huda Academy"
                width={84}
                height={84}
                className="object-contain w-full h-full rounded-full"
              />
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {dict.site.academyName}
              </h2>
              <p className="text-sm text-[#E3C878] font-arabic">
                {dict.site.academyNameArabic}
              </p>
            </div>

            <p className="text-xs text-white/80 leading-relaxed max-w-xs mx-auto">
              {content.panelDesc}
            </p>
          </div>

          <div className="relative z-10 w-full pt-4 border-t border-white/15 space-y-2 text-start">
            {content.features.map((feat, i) => (
              <div key={i} className="flex items-center gap-2 text-xs text-white/85">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9A227] shrink-0" />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Crisp White Login Panel */}
        <div className="md:col-span-7 flex flex-col justify-between">
          <div className="h-1 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />
          <div className="p-7 sm:p-11 flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="space-y-1.5 text-center md:text-start">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#0A5F42] tracking-tight">
                  {content.title}
                </h1>
                <p className="text-sm text-[#4A5E52] leading-relaxed">
                  {content.subtitle}
                </p>
              </div>

              <Suspense fallback={<div className="flex justify-center p-6"><Loader2 className="w-6 h-6 animate-spin text-[#0A5F42]" /></div>}>
                <LoginForm locale={currentLocale} />
              </Suspense>

              <div className="pt-5 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-[#4A5E52]">{content.inquiryPrompt}</p>
                <Button
                  variant="outline"
                  size="sm"
                  href={`https://wa.me/${siteConfig.whatsappNumber}?text=Assalam-o-Alaikum%2C%20I%20need%20help%20with%20the%20academy%20portal.`}
                  external
                  icon={<MessageCircle className="w-4 h-4 text-[#25D366]" />}
                  className="w-full sm:w-auto justify-center text-xs border-[#DCE6D8] text-[#0A5F42] hover:bg-[#EAF2E7]"
                >
                  {dict.ctaSection.whatsappButton}
                </Button>
              </div>
            </div>

            <div className="text-center md:text-start pt-2">
              <Link
                href={`/${locale}`}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0A5F42] hover:text-[#B08D57] transition-colors"
              >
                <BackArrow className="w-4 h-4" />
                <span>{content.backHome}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
