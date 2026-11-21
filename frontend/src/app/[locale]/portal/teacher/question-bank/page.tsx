"use client";

import React, { use } from "react";
import { Locale } from "../../../../../lib/types";
import QuestionBankManager from "../../../../../components/teacher/exams/QuestionBankManager";

export default function TeacherQuestionBankPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";

  return <QuestionBankManager locale={locale} />;
}
