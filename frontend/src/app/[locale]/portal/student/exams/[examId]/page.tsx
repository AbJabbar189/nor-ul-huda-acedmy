"use client";

import React, { use } from "react";
import { Locale } from "../../../../../../lib/types";
import StudentExamInstructions from "../../../../../../components/student/exams/StudentExamInstructions";

export default function StudentExamInstructionsPage({
  params,
}: {
  params: Promise<{ locale: string; examId: string }>;
}) {
  const { locale: localeStr, examId } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <StudentExamInstructions locale={locale} examId={examId} />;
}
