"use client";

import React, { use } from "react";
import { Locale } from "../../../../../lib/types";
import { dictionaries } from "../../../../../content/translations";
import { ProtectedRoute } from "../../../../../components/auth/ProtectedRoute";
import { StudentEnrollmentDashboard } from "../../../../../components/student/StudentEnrollmentDashboard";

export default function StudentEnrollmentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const dict = dictionaries[locale] || dictionaries.ur;

  return (
    <ProtectedRoute
      allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]}
      locale={locale}
    >
      <StudentEnrollmentDashboard locale={locale} dict={dict} />
    </ProtectedRoute>
  );
}
