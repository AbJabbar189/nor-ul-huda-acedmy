"use client";

import React, { use } from "react";
import { Locale } from "../../../../../../../lib/types";
import StudentExamPlayer from "../../../../../../../components/student/exams/StudentExamPlayer";

export default function StudentExamTakePage({
  params,
}: {
  params: Promise<{ locale: string; examId: string }>;
}) {
  const { locale: localeStr, examId } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <StudentExamPlayer locale={locale} examId={examId} />;
}
