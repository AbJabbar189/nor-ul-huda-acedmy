"use client";

import React, { use } from "react";
import { Locale } from "../../../../../../lib/types";
import ExamBuilder from "../../../../../../components/teacher/exams/ExamBuilder";

export default function TeacherNewExamPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <ExamBuilder locale={locale} />;
}
