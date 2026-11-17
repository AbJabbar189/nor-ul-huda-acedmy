import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Locale } from "../../../lib/types";
import { dictionaries } from "../../../content/translations";
import { ShieldCheck, ArrowRight, ArrowLeft, MessageCircle } from "lucide-react";
import { Button } from "../../../components/ui/Button";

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
      title: "طلبہ و اساتذہ پورٹل",
      badge: "تعلیمی سیشن",
      message:
        "نور الہدیٰ اکیڈمی کا لرننگ مینجمنٹ سسٹم (LMS) اور طلبہ پورٹل کورسز کے باضابطہ آغاز پر فعال کر دیا جائے گا۔ باقاعدہ داخلہ لینے والے طلبہ کو رجسٹریشن اور لاگ ان کی تفصیلات فراہم کی جائیں گی۔",
      inquiryPrompt: "داخلہ یا کورسز کی پیشگی معلومات کے لیے واٹس ایپ پر رابطہ فرمائیں:",
      backHome: "مرکزی صفحہ پر واپس جائیں",
    },
    ar: {
      title: "بوابة الطلاب والمدرسين",
      badge: "الفصل الدراسي",
      message:
        "سيتم تفعيل نظام إدارة التعلم (LMS) وبوابة الطلاب مع الانطلاق الرسمي للدورات. وسيتم تزويد الطلاب المسجلين ببيانات الدخول وحساباتهم الخاصة.",
      inquiryPrompt: "للاستفسار حول التسجيل والقبول، يرجى التواصل عبر واتساب:",
      backHome: "العودة إلى الصفحة الرئيسية",
    },
    en: {
      title: "Student & Faculty Portal",
      badge: "Academic Session",
      message:
        "The Noorul Huda Academy Learning Management System (LMS) will be unlocked alongside the formal inauguration of academic cohorts. Enrolled students will receive secure login credentials upon admission confirmation.",
      inquiryPrompt: "For prospective admission or curriculum inquiries, please contact us on WhatsApp:",
      backHome: "Return to Homepage",
    },
  }[currentLocale];

  return (
    <div className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 max-w-xl mx-auto text-center space-y-6">
      <div className="w-20 h-20 mx-auto rounded-full bg-white p-2 border border-[#DCE6D8] shadow-xs flex items-center justify-center">
        <Image
          src="/brand/logo.jpg"
          alt="Noorul Huda Academy"
          width={64}
          height={64}
          className="object-contain"
        />
      </div>

      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-xs font-semibold border border-[#DCE6D8]">
        <ShieldCheck className="w-4 h-4" />
        <span>{content.badge}</span>
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A5F42]">
        {content.title}
      </h1>

      <div className="p-6 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-4 text-start">
        <p className="text-sm text-[#1C2921]/90 leading-relaxed">
          {content.message}
        </p>

        <div className="pt-2 border-t border-[#DCE6D8] space-y-3">
          <p className="text-xs text-[#4A5E52]">{content.inquiryPrompt}</p>
          <Button
            variant="whatsapp"
            size="md"
            href="https://wa.me/?text=Inquiry%20regarding%20student%20portal%20and%20admissions"
            external
            icon={<MessageCircle className="w-4 h-4" />}
            className="w-full justify-center"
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
