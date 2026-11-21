"use client";

import React, { use } from "react";
import { Locale } from "../../../../../../lib/types";
import ExamBuilder from "../../../../../../components/teacher/exams/ExamBuilder";

export default function TeacherEditExamPage({
  params,
}: {
  params: Promise<{ locale: string; examId: string }>;
}) {
  const { locale: localeStr, examId } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <ExamBuilder locale={locale} examId={examId} />;
}
