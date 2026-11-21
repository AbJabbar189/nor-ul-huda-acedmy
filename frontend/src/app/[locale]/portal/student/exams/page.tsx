"use client";

import React, { use } from "react";
import { Locale } from "../../../../../lib/types";
import StudentExamListDashboard from "../../../../../components/student/exams/StudentExamListDashboard";

export default function StudentExamsDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <StudentExamListDashboard locale={locale} />;
}
