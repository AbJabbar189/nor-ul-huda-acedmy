import React from "react";
import { notFound } from "next/navigation";
import { Locale } from "../../lib/types";
import { dictionaries } from "../../content/translations";
import { JsonLd } from "../../components/seo/JsonLd";
import { HeroSection } from "../../components/home/HeroSection";
import { StatsSection } from "../../components/home/StatsSection";
import { CoursesSection } from "../../components/home/CoursesSection";
import { AboutSection } from "../../components/home/AboutSection";
import { TestimonialsSection } from "../../components/home/TestimonialsSection";
import { WhatsAppCtaSection } from "../../components/home/WhatsAppCtaSection";

export function generateStaticParams() {
  return [{ locale: "ur" }, { locale: "ar" }, { locale: "en" }];
}

export default async function LocalizedHomePage({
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

  return (
    <>
      <JsonLd dict={dict} locale={currentLocale} />
      <HeroSection dict={dict} locale={currentLocale} />
      <StatsSection dict={dict} locale={currentLocale} />
      <CoursesSection dict={dict} locale={currentLocale} />
      <AboutSection dict={dict} />
      <TestimonialsSection dict={dict} locale={currentLocale} />
      <WhatsAppCtaSection dict={dict} />
    </>
  );
}
