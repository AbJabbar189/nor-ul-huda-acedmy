"use client";

import React, { use } from "react";
import { Locale } from "@/lib/types";
import TeacherAttemptEvaluator from "@/components/teacher/exams/TeacherAttemptEvaluator";

export default function TeacherAttemptEvaluationPage({
  params,
}: {
  params: Promise<{ locale: string; attemptId: string }>;
}) {
  const { locale: localeStr, attemptId } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <TeacherAttemptEvaluator locale={locale} attemptId={attemptId} />;
}
