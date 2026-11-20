"use client";

import React, { use } from "react";
import { Locale } from "../../../../../lib/types";
import { dictionaries } from "../../../../../content/translations";
import { ProtectedRoute } from "../../../../../components/auth/ProtectedRoute";
import { AdminPaymentAccountsView } from "../../../../../components/admin/payments/AdminPaymentAccountsView";

export default function AdminPaymentAccountsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const dict = dictionaries[locale] || dictionaries.ur;

  return (
    <ProtectedRoute
      allowedRoles={["SUPER_ADMIN", "ADMIN", "FINANCE_MANAGER"]}
      locale={locale}
    >
      <AdminPaymentAccountsView locale={locale} dict={dict} />
    </ProtectedRoute>
  );
}
