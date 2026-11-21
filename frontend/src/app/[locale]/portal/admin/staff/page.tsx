"use client";

import React, { use, useEffect, useState, useCallback } from "react";
import { Locale } from "../../../../../lib/types";
import { apiFetch, ApiError } from "../../../../../lib/api-client";
import {
  Users,
  UserPlus,
  ShieldCheck,
  GraduationCap,
  Mail,
  Lock,
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  BadgeCheck,
} from "lucide-react";

interface StaffUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  roles: string[];
  created_at: string | null;
}

export default function StaffManagementPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const isRtl = locale === "ur" || locale === "ar";

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("TEACHER");
  const [designation, setDesignation] = useState("استاذ عربی و قرآنی علوم");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const t = {
    ur: {
      pageTitle: "اساتذہ و انتظامی عملہ",
      pageSubtitle: "اکیڈمی کے اساتذہ اور انتظامی اراکین کے اکاؤنٹس کا باقاعدہ انتظام اور نئی تخلیق۔",
      addStaffBtn: "نیا استاد / اسٹاف شامل کریں",
      searchPlaceholder: "نام یا ای میل سے تلاش کریں...",
      tableColName: "نام و عہدہ",
      tableColEmail: "ای میل ایڈریس",
      tableColRole: "کردار (Role)",
      tableColStatus: "حیثیت",
      tableColDate: "شمولیت کی تاریخ",
      activeBadge: "فعال (Active)",
      inactiveBadge: "معطل (Inactive)",
      noStaffFound: "کوئی اکاؤنٹ نہیں ملا۔",
      modalTitle: "نیا تدریسی / انتظامی اکاؤنٹ بنائیں",
      modalSubtitle: "استاد کی بنیادی معلومات اور لاگ ان تفصیلات درج کریں۔",
      nameLabel: "مکمل نام (Full Name)",
      namePlaceholder: "مثال: مولانا احمد فاروق",
      emailLabel: "ای میل ایڈریس (Email)",
      emailPlaceholder: "teacher@noorulhuda.academy",
      passwordLabel: "ابتدائی پاسورڈ (Password)",
      passwordHelp: "کم از کم 10 حروف پر مشتمل پاسورڈ درج کریں۔",
      designationLabel: "تدریسی عہدہ (Designation)",
      designationPlaceholder: "مثال: استاذ علم النحو و الصرف",
      roleLabel: "اکاؤنٹ کا کردار (Role)",
      roleTeacher: "استاد (Teacher - کورسز اور امتحانات بنانے کی اجازت)",
      roleAdmin: "ایڈمن (Admin - مکمل انتظامی اختیارات)",
      submitBtn: "اکاؤنٹ تخلیق کریں",
      cancelBtn: "منسوخ کریں",
      successMsg: "اکاؤنٹ کامیابی سے تخلیق کر دیا گیا ہے۔ استاد اس ای میل اور پاسورڈ سے لاگ ان کر سکتے ہیں۔",
    },
    ar: {
      pageTitle: "هيئة التدريس والإدارة",
      pageSubtitle: "إدارة وإنشاء حسابات المعلمين وأعضاء الإدارة في الأكاديمية.",
      addStaffBtn: "إضافة مدرس / موظف جديد",
      searchPlaceholder: "البحث بالاسم أو البريد...",
      tableColName: "الاسم والمسمى",
      tableColEmail: "البريد الإلكتروني",
      tableColRole: "الدور",
      tableColStatus: "الحالة",
      tableColDate: "تاريخ الإنشاء",
      activeBadge: "نشط",
      inactiveBadge: "معطل",
      noStaffFound: "لم يتم العثور على أي حساب.",
      modalTitle: "إنشاء حساب مدرس / إداري جديد",
      modalSubtitle: "أدخل معلومات المدرس وبيانات تسجيل الدخول.",
      nameLabel: "الاسم الكامل",
      namePlaceholder: "مثال: الشيخ أحمد فاروق",
      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "teacher@noorulhuda.academy",
      passwordLabel: "كلمة المرور الأولية",
      passwordHelp: "يجب ألا تقل عن 10 خانات.",
      designationLabel: "المسمى الأكاديمي",
      designationPlaceholder: "مثال: أستاذ النحو والصرف",
      roleLabel: "الدور والصلاحيات",
      roleTeacher: "مدرس (صلاحية إعداد المقررات والاختبارات)",
      roleAdmin: "إدارة (صلاحيات إدارية كاملة)",
      submitBtn: "إنشاء الحساب",
      cancelBtn: "إلغاء",
      successMsg: "تم إنشاء الحساب بنجاح. يمكن للمدرس تسجيل الدخول الآن.",
    },
    en: {
      pageTitle: "Faculty & Staff Management",
      pageSubtitle: "Manage and provision verified teacher and administrative accounts.",
      addStaffBtn: "Add New Teacher / Staff",
      searchPlaceholder: "Search by name or email...",
      tableColName: "Name & Designation",
      tableColEmail: "Email Address",
      tableColRole: "Role",
      tableColStatus: "Status",
      tableColDate: "Created Date",
      activeBadge: "Active",
      inactiveBadge: "Inactive",
      noStaffFound: "No staff accounts found.",
      modalTitle: "Provision New Faculty/Staff Account",
      modalSubtitle: "Enter the user's information and initial credentials.",
      nameLabel: "Full Name",
      namePlaceholder: "e.g. Ustadh Ahmad Farooq",
      emailLabel: "Email Address",
      emailPlaceholder: "teacher@noorulhuda.academy",
      passwordLabel: "Initial Password",
      passwordHelp: "Minimum 10 characters required.",
      designationLabel: "Academic Designation",
      designationPlaceholder: "e.g. Senior Arabic Grammar Instructor",
      roleLabel: "Assigned Role",
      roleTeacher: "Teacher (Course Authoring & Examination Privileges)",
      roleAdmin: "Administrator (Full Institutional Management)",
      submitBtn: "Create Account",
      cancelBtn: "Cancel",
      successMsg: "Account provisioned successfully. The teacher can now sign in.",
    },
  }[locale];

  const fetchStaff = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<StaffUser[]>("/api/v1/admin/staff");
      setStaffList(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load staff list");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (password.length < 10) {
      setFormError(locale === "ur" ? "پاسورڈ کم از کم 10 حروف کا ہونا لازمی ہے۔" : "Password must be at least 10 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/api/v1/admin/staff", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          full_name: fullName.trim(),
          role,
          designation: designation.trim(),
        }),
      });

      setFormSuccess(t.successMsg);
      setFullName("");
      setEmail("");
      setPassword("");
      await fetchStaff();
      setTimeout(() => {
        setIsModalOpen(false);
        setFormSuccess(null);
      }, 1500);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Failed to create staff account.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredStaff = staffList.filter((u) => {
    const q = searchTerm.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.roles?.some((r) => r.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-xl border border-[#DCE6D8] shadow-xs">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#EAF2E7] text-xs font-semibold text-[#0A5F42] mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>{locale === "ur" ? "اکیڈمک فیکلٹی" : "Academic Faculty"}</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0A5F42]">{t.pageTitle}</h1>
          <p className="text-sm text-[#4A5E52] mt-1">{t.pageSubtitle}</p>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setFormSuccess(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A5F42] text-white text-sm font-semibold hover:bg-[#084D35] transition-all shadow-xs shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.addStaffBtn}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#DCE6D8]">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute top-1/2 -translate-y-1/2 right-3 w-4 h-4 text-[#4A5E52]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] focus:outline-none focus:ring-2 focus:ring-[#0A5F42] text-[#1C2921]"
          />
        </div>
        <button
          onClick={fetchStaff}
          title="Refresh"
          className="p-2 rounded-lg border border-[#DCE6D8] text-[#4A5E52] hover:text-[#0A5F42] hover:bg-[#F7FAF5] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Staff Table */}
      <div className="bg-white rounded-xl border border-[#DCE6D8] overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="py-16 text-center text-[#4A5E52] flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#0A5F42]" />
            <span className="text-sm">{locale === "ur" ? "فہرست لوڈ ہو رہی ہے..." : "Loading staff..."}</span>
          </div>
        ) : error ? (
          <div className="py-12 text-center text-red-600 flex flex-col items-center gap-2">
            <AlertCircle className="w-8 h-8" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="py-16 text-center text-[#4A5E52]">
            <Users className="w-10 h-10 mx-auto text-[#DCE6D8] mb-2" />
            <p className="text-sm">{t.noStaffFound}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-[#F7FAF5] text-xs font-semibold text-[#4A5E52] border-b border-[#DCE6D8]">
                <tr>
                  <th className="px-6 py-3.5">{t.tableColName}</th>
                  <th className="px-6 py-3.5">{t.tableColEmail}</th>
                  <th className="px-6 py-3.5">{t.tableColRole}</th>
                  <th className="px-6 py-3.5">{t.tableColStatus}</th>
                  <th className="px-6 py-3.5">{t.tableColDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D8]">
                {filteredStaff.map((u) => {
                  const isTeacher = u.roles.includes("TEACHER");
                  const isAdminRole = u.roles.includes("ADMIN") || u.roles.includes("SUPER_ADMIN");
                  return (
                    <tr key={u.id} className="hover:bg-[#F7FAF5]/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            isTeacher ? "bg-[#EAF2E7] text-[#0A5F42]" : "bg-blue-50 text-blue-700"
                          }`}>
                            {isTeacher ? <GraduationCap className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1C2921]">{u.full_name}</p>
                            <span className="text-xs text-[#4A5E52]">
                              {isTeacher ? "مدرس معتمد" : "انتظامی عملہ"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-[#4A5E52]">
                        {u.email}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-1.5 flex-wrap">
                          {u.roles.map((r) => (
                            <span
                              key={r}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                                r === "TEACHER"
                                  ? "bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8]"
                                  : "bg-blue-50 text-blue-700 border border-blue-200"
                              }`}
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-gray-100 text-gray-600 border border-gray-200"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? "bg-emerald-500" : "bg-gray-400"}`} />
                          {u.is_active ? t.activeBadge : t.inactiveBadge}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-[#4A5E52]">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString(locale === "ur" ? "ur-PK" : "en-US") : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#DCE6D8] animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-[#DCE6D8] mb-4">
              <div>
                <h3 className="text-lg font-bold text-[#0A5F42]">{t.modalTitle}</h3>
                <p className="text-xs text-[#4A5E52] mt-0.5">{t.modalSubtitle}</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[#4A5E52] hover:text-[#1C2921] p-1 rounded-lg hover:bg-[#F7FAF5]"
              >
                ✕
              </button>
            </div>

            {formSuccess && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                  {t.nameLabel} *
                </label>
                <div className="relative">
                  <User className="absolute top-1/2 -translate-y-1/2 right-3 w-4 h-4 text-[#4A5E52]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#DCE6D8] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                  {t.emailLabel} *
                </label>
                <div className="relative">
                  <Mail className="absolute top-1/2 -translate-y-1/2 right-3 w-4 h-4 text-[#4A5E52]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#DCE6D8] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                  {t.passwordLabel} *
                </label>
                <div className="relative">
                  <Lock className="absolute top-1/2 -translate-y-1/2 right-3 w-4 h-4 text-[#4A5E52]" />
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#DCE6D8] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                </div>
                <p className="text-xs text-[#4A5E52] mt-1">{t.passwordHelp}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                    {t.roleLabel}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE6D8] bg-white focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  >
                    <option value="TEACHER">استاد (TEACHER)</option>
                    <option value="ADMIN">ایڈمن (ADMIN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C2921] mb-1">
                    {t.designationLabel}
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder={t.designationPlaceholder}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE6D8] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE6D8]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm text-[#4A5E52] hover:bg-[#F7FAF5] transition-colors cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#0A5F42] text-white text-sm font-semibold hover:bg-[#084D35] transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t.submitBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
