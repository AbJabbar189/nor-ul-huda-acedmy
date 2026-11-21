"use client";

import React, { use } from "react";
import { Locale } from "@/lib/types";
import TeacherEvaluationDashboard from "@/components/teacher/exams/TeacherEvaluationDashboard";

export default function TeacherEvaluationQueuePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <TeacherEvaluationDashboard locale={locale} />;
}
