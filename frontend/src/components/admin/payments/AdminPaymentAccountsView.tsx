"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  PaymentAccountConfigPublic,
  PaymentAccountConfigUpdatePayload,
  Dictionary,
  Locale,
} from "../../../lib/types";
import { apiFetch, ApiError } from "../../../lib/api-client";
import { Button } from "../../ui/Button";
import {
  Landmark,
  Smartphone,
  Building,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Edit3,
  X,
  Save,
  ShieldCheck,
  RefreshCw,
  Plus,
} from "lucide-react";

interface AdminPaymentAccountsViewProps {
  locale: Locale;
  dict: Dictionary;
}

interface MethodDefinition {
  code: string;
  defaultTitle: string;
  icon: React.ReactNode;
  requiresBankName: boolean;
}

const SUPPORTED_METHODS: MethodDefinition[] = [
  {
    code: "JAZZCASH",
    defaultTitle: "JazzCash",
    icon: <Smartphone className="w-5 h-5 text-red-600" />,
    requiresBankName: false,
  },
  {
    code: "EASYPAISA",
    defaultTitle: "Easypaisa",
    icon: <Smartphone className="w-5 h-5 text-emerald-600" />,
    requiresBankName: false,
  },
  {
    code: "BANK_TRANSFER",
    defaultTitle: "Bank Transfer",
    icon: <Building className="w-5 h-5 text-blue-600" />,
    requiresBankName: true,
  },
];

export const AdminPaymentAccountsView: React.FC<AdminPaymentAccountsViewProps> = ({
  locale,
  dict,
}) => {
  const isRtl = locale === "ur" || locale === "ar";
  const t = dict.adminPayments;

  const [accounts, setAccounts] = useState<PaymentAccountConfigPublic[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Edit / Upsert Modal state
  const [editingMethod, setEditingMethod] = useState<MethodDefinition | null>(null);
  const [formData, setFormData] = useState<PaymentAccountConfigUpdatePayload>({
    account_title: "",
    account_number_masked: "",
    account_identifier: "",
    bank_name: "",
    instructions_ur: "",
    instructions_ar: "",
    instructions_en: "",
    is_active: true,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<PaymentAccountConfigPublic[]>(
        "/api/v1/lms/admin/payment-accounts"
      );
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err?.message || "Failed to load payment accounts.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const openEditModal = (method: MethodDefinition) => {
    const existing = accounts.find(
      (a) => a.method_code.toUpperCase() === method.code.toUpperCase()
    );

    if (existing) {
      setFormData({
        account_title: existing.account_title || "",
        account_number_masked: existing.account_number_masked || "",
        account_identifier: existing.account_identifier || "",
        bank_name: existing.bank_name || "",
        instructions_ur: existing.instructions_ur || "",
        instructions_ar: existing.instructions_ar || "",
        instructions_en: existing.instructions_en || "",
        is_active: existing.is_active,
      });
    } else {
      setFormData({
        account_title: "",
        account_number_masked: "",
        account_identifier: "",
        bank_name: method.requiresBankName ? "Meezan Bank" : "",
        instructions_ur: "",
        instructions_ar: "",
        instructions_en: "",
        is_active: true,
      });
    }

    setEditingMethod(method);
    setFormError(null);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMethod || isSaving) return;

    if (!formData.account_title.trim()) {
      setFormError("Account title is required.");
      return;
    }
    if (!formData.account_number_masked.trim()) {
      setFormError("Masked account number is required.");
      return;
    }
    if (editingMethod.requiresBankName && !formData.bank_name?.trim()) {
      setFormError("Bank name is required for bank transfer.");
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const updated = await apiFetch<PaymentAccountConfigPublic>(
        `/api/v1/lms/admin/payment-accounts/${encodeURIComponent(editingMethod.code)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            account_title: formData.account_title.trim(),
            account_number_masked: formData.account_number_masked.trim(),
            account_identifier: formData.account_identifier?.trim() || null,
            bank_name: formData.bank_name?.trim() || null,
            instructions_ur: formData.instructions_ur?.trim() || null,
            instructions_ar: formData.instructions_ar?.trim() || null,
            instructions_en: formData.instructions_en?.trim() || null,
            is_active: formData.is_active,
          }),
        }
      );

      // Update accounts state
      setAccounts((prev) => {
        const idx = prev.findIndex(
          (a) => a.method_code.toUpperCase() === editingMethod.code.toUpperCase()
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updated;
          return next;
        }
        return [...prev, updated];
      });

      setSuccessToast(
        t?.accountSavedSuccess || "Payment account configuration saved successfully."
      );
      setTimeout(() => setSuccessToast(null), 4000);
      setEditingMethod(null);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError(err?.message || "Failed to update payment account.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#0A5F42] tracking-tight">
            {t?.accountsPageTitle || "Payment Accounts Configuration"}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5E52] mt-0.5">
            {t?.accountsPageSubtitle ||
              "Manage JazzCash, Easypaisa, and Bank Transfer institutional destinations"}
          </p>
        </div>

        <button
          onClick={fetchAccounts}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#0A5F42] bg-white border border-[#DCE6D8] hover:bg-[#EAF2E7] transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>{isRtl ? "تازہ کریں" : "Refresh"}</span>
        </button>
      </div>

      {/* Success Toast */}
      {successToast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Accounts List / Cards */}
      {isLoading ? (
        <div className="min-h-[280px] bg-white rounded-2xl border border-[#DCE6D8] flex flex-col items-center justify-center p-8 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#0A5F42]" />
          <p className="text-xs text-[#4A5E52]">
            {isRtl ? "اکاؤنٹس کا ڈیٹا لوڈ ہو رہا ہے..." : "Loading payment accounts..."}
          </p>
        </div>
      ) : errorMsg ? (
        <div className="min-h-[240px] bg-white rounded-2xl border border-[#DCE6D8] flex flex-col items-center justify-center p-8 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-red-500" />
          <p className="text-xs font-semibold text-red-700">{errorMsg}</p>
          <button
            onClick={fetchAccounts}
            className="mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0A5F42] bg-[#EAF2E7] hover:bg-[#DCE6D8] transition-colors cursor-pointer"
          >
            {isRtl ? "دوبارہ کوشش کریں" : "Try Again"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SUPPORTED_METHODS.map((method) => {
            const config = accounts.find(
              (a) => a.method_code.toUpperCase() === method.code.toUpperCase()
            );
            const isConfigured = Boolean(config);
            const isActive = Boolean(config?.is_active);

            return (
              <div
                key={method.code}
                className="bg-white rounded-2xl border border-[#DCE6D8] shadow-2xs p-5 flex flex-col justify-between space-y-4 hover:border-[#0A5F42]/40 transition-colors"
              >
                {/* Method Card Header */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] flex items-center justify-center">
                        {method.icon}
                      </div>
                      <h3 className="font-bold text-sm text-[#1C2921]">
                        {method.defaultTitle}
                      </h3>
                    </div>

                    {/* Status Badge */}
                    <div>
                      {!isConfigured ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-gray-100 text-gray-600 border border-gray-200">
                          {t?.statusNotConfigured || "Not Configured"}
                        </span>
                      ) : isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{t?.statusActive || "Active"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <XCircle className="w-3 h-3 text-amber-600" />
                          <span>{t?.statusInactive || "Inactive"}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Account Details Box */}
                  <div className="bg-[#F7FAF5] rounded-xl p-3 border border-[#DCE6D8]/60 space-y-2 text-xs">
                    {isConfigured && config ? (
                      <>
                        <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/40">
                          <span className="text-[#4A5E52]">{t?.accountTitleLabel || "Title"}:</span>
                          <span className="font-bold text-[#1C2921] truncate max-w-[150px]">
                            {config.account_title}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/40">
                          <span className="text-[#4A5E52]">{t?.maskedNumberLabel || "Number"}:</span>
                          <span className="font-mono font-bold text-[#0A5F42]">
                            {config.account_number_masked}
                          </span>
                        </div>
                        {config.bank_name && (
                          <div className="flex justify-between items-center py-0.5 border-b border-[#DCE6D8]/40">
                            <span className="text-[#4A5E52]">{t?.bankNameLabel || "Bank"}:</span>
                            <span className="font-medium text-[#1C2921] truncate max-w-[150px]">
                              {config.bank_name}
                            </span>
                          </div>
                        )}
                        {config.instructions_ur && (
                          <div className="pt-1 text-[11px] text-[#4A5E52] line-clamp-2">
                            {config.instructions_ur}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[#4A5E52] py-3 text-center italic">
                        {isRtl
                          ? "یہ اکاؤنٹ ابھی مرتب نہیں کیا گیا۔ برائے مہربانی کھاتے کی تفصیلات درج فرمائیں۔"
                          : "This payment method is not configured yet."}
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Action */}
                <div className="pt-2">
                  <Button
                    variant={isConfigured ? "outline" : "primary"}
                    size="md"
                    className="w-full justify-center text-xs"
                    onClick={() => openEditModal(method)}
                    icon={isConfigured ? <Edit3 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  >
                    {isConfigured
                      ? t?.editConfig || "Edit Configuration"
                      : t?.configureMethod || "Configure Account"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Configuration Modal */}
      {editingMethod && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          dir={isRtl ? "rtl" : "ltr"}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE6D8] w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-6">
            {/* Header */}
            <div className="px-6 py-4 bg-[#F7FAF5] border-b border-[#DCE6D8] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-[#DCE6D8] flex items-center justify-center">
                  {editingMethod.icon}
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#1C2921]">
                    {editingMethod.defaultTitle} — {t?.accountsTitle || "Account Configuration"}
                  </h3>
                  <span className="text-xs font-mono text-[#4A5E52]">
                    CODE: {editingMethod.code}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setEditingMethod(null)}
                disabled={isSaving}
                className="text-[#4A5E52] hover:text-[#1C2921] p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveAccount} className="p-6 space-y-4 text-xs">
              {/* Account Title */}
              <div className="space-y-1">
                <label className="font-semibold text-[#1C2921]">
                  {t?.accountTitleLabel || "Account Title"} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.account_title}
                  onChange={(e) =>
                    setFormData({ ...formData, account_title: e.target.value })
                  }
                  placeholder="e.g. Noorul Huda Academy Trust"
                  disabled={isSaving}
                  className="w-full rounded-xl border border-[#DCE6D8] p-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors"
                />
              </div>

              {/* Masked Account Number */}
              <div className="space-y-1">
                <label className="font-semibold text-[#1C2921]">
                  {t?.maskedNumberLabel || "Masked Account Number (Public)"}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.account_number_masked}
                  onChange={(e) =>
                    setFormData({ ...formData, account_number_masked: e.target.value })
                  }
                  placeholder="e.g. 0300****123 or PK**MEZN****0101"
                  disabled={isSaving}
                  className="w-full font-mono rounded-xl border border-[#DCE6D8] p-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors"
                />
              </div>

              {/* Full Account Identifier (Optional internal reference) */}
              <div className="space-y-1">
                <label className="font-semibold text-[#1C2921]">
                  {t?.accountIdentifierLabel || "Full Account Identifier / IBAN (Internal)"}
                </label>
                <input
                  type="text"
                  value={formData.account_identifier || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, account_identifier: e.target.value })
                  }
                  placeholder="e.g. 03001234567 or PK44MEZN0001234567890101"
                  disabled={isSaving}
                  className="w-full font-mono rounded-xl border border-[#DCE6D8] p-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors"
                />
              </div>

              {/* Bank Name (conditional) */}
              {editingMethod.requiresBankName && (
                <div className="space-y-1">
                  <label className="font-semibold text-[#1C2921]">
                    {t?.bankNameLabel || "Bank Name"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.bank_name || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, bank_name: e.target.value })
                    }
                    placeholder="e.g. Meezan Bank Limited"
                    disabled={isSaving}
                    className="w-full rounded-xl border border-[#DCE6D8] p-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42] transition-colors"
                  />
                </div>
              )}

              {/* Multilingual Instructions */}
              <div className="space-y-3 pt-2 border-t border-[#DCE6D8]/60">
                <span className="font-bold text-[#0A5F42] block">
                  {isRtl ? "طالب علم کے لیے چیک آؤٹ ہدایات" : "Checkout Instructions for Students"}
                </span>

                <div className="space-y-1">
                  <label className="font-medium text-[#4A5E52]">
                    {t?.instructionsUrLabel || "Urdu Checkout Instructions"}
                  </label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={formData.instructions_ur || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, instructions_ur: e.target.value })
                    }
                    placeholder="مندرجہ بالا نمبر پر رقم منتقل فرما کر رسید اپ لوڈ کریں۔"
                    disabled={isSaving}
                    className="w-full rounded-xl border border-[#DCE6D8] p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-[#4A5E52]">
                    {t?.instructionsArLabel || "Arabic Checkout Instructions"}
                  </label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={formData.instructions_ar || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, instructions_ar: e.target.value })
                    }
                    placeholder="يرجى تحويل الرسوم للحساب أعلاه ورفع إيصال السداد."
                    disabled={isSaving}
                    className="w-full rounded-xl border border-[#DCE6D8] p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-[#4A5E52]">
                    {t?.instructionsEnLabel || "English Checkout Instructions"}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={formData.instructions_en || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, instructions_en: e.target.value })
                    }
                    placeholder="Please transfer the payable tuition to this account and upload proof below."
                    disabled={isSaving}
                    className="w-full rounded-xl border border-[#DCE6D8] p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-[#0A5F42]/30 focus:border-[#0A5F42]"
                  />
                </div>
              </div>

              {/* Active Toggle & Warning */}
              <div className="pt-2 border-t border-[#DCE6D8]/60 space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) =>
                      setFormData({ ...formData, is_active: e.target.checked })
                    }
                    disabled={isSaving}
                    className="w-4 h-4 rounded text-[#0A5F42] focus:ring-[#0A5F42] border-[#DCE6D8]"
                  />
                  <span className="font-bold text-[#1C2921]">
                    {t?.isActiveLabel || "Enable this payment method for students during checkout"}
                  </span>
                </label>

                {!formData.is_active && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                    {t?.deactivationWarning ||
                      "Notice: Deactivating this account will hide it from students during checkout. Historical transactions remain unaffected."}
                  </p>
                )}
              </div>

              {/* Form Error */}
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#DCE6D8]">
                <button
                  type="button"
                  onClick={() => setEditingMethod(null)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#4A5E52] hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  {t?.cancelBtn || "Cancel"}
                </button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSaving}
                  icon={
                    isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )
                  }
                >
                  {isSaving
                    ? t?.savingAccountBtn || "Saving..."
                    : t?.saveAccountBtn || "Save Account Details"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
