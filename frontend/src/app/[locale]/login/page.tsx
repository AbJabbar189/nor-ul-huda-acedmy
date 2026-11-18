import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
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
    <div className="py-12 md:py-20 px-4 sm:px-6 lg:px-8 max-w-md mx-auto text-center space-y-6">
      <div className="w-16 h-16 mx-auto rounded-full bg-white p-2 border border-[#DCE6D8] shadow-xs flex items-center justify-center">
        <Image
          src="/brand/logo.jpg"
          alt="Noorul Huda Academy"
          width={56}
          height={56}
          className="object-contain"
        />
      </div>

      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-xs font-semibold border border-[#DCE6D8]">
        <ShieldCheck className="w-4 h-4" />
        <span>{content.badge}</span>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A5F42]">
          {content.title}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A5E52] leading-relaxed">
          {content.subtitle}
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-6 text-start">
        <Suspense fallback={<div className="flex justify-center p-6"><Loader2 className="w-6 h-6 animate-spin text-[#0A5F42]" /></div>}>
          <LoginForm locale={currentLocale} />
        </Suspense>

        <div className="pt-4 border-t border-[#DCE6D8] space-y-3">
          <p className="text-xs text-[#4A5E52] text-center">{content.inquiryPrompt}</p>
          <Button
            variant="whatsapp"
            size="sm"
            href="https://wa.me/?text=Inquiry%20regarding%20student%20portal%20and%20admissions"
            external
            icon={<MessageCircle className="w-4 h-4" />}
            className="w-full justify-center text-xs"
          >
            {dict.ctaSection.whatsappButton}
          </Button>
        </div>
      </div>

      <div>
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0A5F42] hover:underline"
        >
          <BackArrow className="w-4 h-4" />
          <span>{content.backHome}</span>
        </Link>
      </div>
    </div>
  );
}
