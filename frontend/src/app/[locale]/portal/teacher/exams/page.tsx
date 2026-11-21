"use client";

import React, { use } from "react";
import { Locale } from "../../../../../lib/types";
import ExamListDashboard from "../../../../../components/teacher/exams/ExamListDashboard";

export default function TeacherExamsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <ExamListDashboard locale={locale} />;
}
