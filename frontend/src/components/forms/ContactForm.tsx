"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Dictionary, Locale } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { Button } from "../ui/Button";
import { Send, CheckCircle2, AlertCircle, Clock } from "lucide-react";

interface ContactFormProps {
  dict: Dictionary;
  locale: Locale;
  initialCourseId?: string;
  initialInquiryType?: string;
}

export const ContactForm: React.FC<ContactFormProps> = ({
  dict,
  locale,
  initialCourseId = "",
  initialInquiryType = "GENERAL",
}) => {
  const searchParams = useSearchParams();
  const queryCourse = searchParams ? searchParams.get("course") || initialCourseId : initialCourseId;
  const queryType = searchParams ? searchParams.get("type") || initialInquiryType : initialInquiryType;

  const t = dict.contactPage;
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    inquiryType: queryType,
    courseId: queryCourse,
    subject: "",
    message: "",
    website: "", // Anti-spam honeypot
  });

  const [formStatus, setFormStatus] = useState<
    "idle" | "submitting" | "success" | "error" | "rate_limited"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormStatus("submitting");
    setStatusMessage("");

    try {
      const response = await fetch(`${siteConfig.apiBaseUrl}/api/v1/inquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: formData.fullName,
          email: formData.email,
          phone_number: formData.phoneNumber || null,
          inquiry_type: formData.inquiryType,
          course_id: formData.courseId || null,
          subject: formData.subject || null,
          message: formData.message,
          locale: locale,
          website: formData.website || null,
        }),
      });

      if (response.status === 201) {
        setFormStatus("success");
        setStatusMessage(t.successMessage);
        setFormData({
          fullName: "",
          email: "",
          phoneNumber: "",
          inquiryType: "GENERAL",
          courseId: "",
          subject: "",
          message: "",
          website: "",
        });
      } else if (response.status === 429) {
        setFormStatus("rate_limited");
        setStatusMessage(t.rateLimitMessage);
      } else {
        const errorData = await response.json().catch(() => null);
        setFormStatus("error");
        setStatusMessage(
          errorData?.detail
            ? typeof errorData.detail === "string"
              ? errorData.detail
              : t.errorMessage
            : t.errorMessage
        );
      }
    } catch {
      setFormStatus("error");
      setStatusMessage(t.errorMessage);
    }
  };

  return (
    <div className="rounded-2xl border border-[#DCE6D8] bg-white p-6 sm:p-8 shadow-sm">
      <div className="mb-6">
        <h3 className="text-xl font-bold text-[#0A5F42]">{t.formTitle}</h3>
        <p className="text-xs sm:text-sm text-[#4A5E52] mt-1.5 leading-relaxed bg-[#EAF2E7]/70 p-3 rounded-lg border border-[#DCE6D8]">
          {t.formSubtitle}
        </p>
      </div>

      {formStatus === "success" && (
        <div className="mb-6 p-4 rounded-xl bg-[#EAF2E7] border border-[#008102]/30 flex items-start gap-3 text-[#0A5F42] animate-in fade-in-50">
          <CheckCircle2 className="w-5 h-5 text-[#008102] shrink-0 mt-0.5" />
          <p className="text-sm font-medium leading-relaxed">{statusMessage}</p>
        </div>
      )}

      {formStatus === "rate_limited" && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-800 animate-in fade-in-50">
          <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm font-medium leading-relaxed">{statusMessage}</p>
        </div>
      )}

      {formStatus === "error" && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-700 animate-in fade-in-50">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm font-medium leading-relaxed">{statusMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Anti-spam Honeypot */}
        <div className="hidden" aria-hidden="true" style={{ display: "none" }}>
          <label htmlFor="website">Website</label>
          <input
            type="text"
            id="website"
            name="website"
            value={formData.website}
            onChange={handleChange}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <div>
            <label
              htmlFor="fullName"
              className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
            >
              {t.fullNameLabel}
            </label>
            <input
              type="text"
              id="fullName"
              name="fullName"
              required
              minLength={2}
              maxLength={100}
              value={formData.fullName}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
              placeholder="e.g. Tariq Ahmad"
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
            >
              {t.emailLabel}
            </label>
            <input
              type="email"
              id="email"
              name="email"
              required
              value={formData.email}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
              placeholder="name@example.com"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Phone */}
          <div>
            <label
              htmlFor="phoneNumber"
              className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
            >
              {t.phoneLabel}
            </label>
            <input
              type="tel"
              id="phoneNumber"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
              placeholder="+92 300 1234567"
            />
          </div>

          {/* Inquiry Type */}
          <div>
            <label
              htmlFor="inquiryType"
              className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
            >
              {t.typeLabel}
            </label>
            <select
              id="inquiryType"
              name="inquiryType"
              value={formData.inquiryType}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
            >
              <option value="GENERAL">{t.typeGeneral}</option>
              <option value="ADMISSIONS_INTEREST">{t.typeAdmissions}</option>
              <option value="PRE_REGISTRATION">{t.typePreReg}</option>
              <option value="TEACHING_APPLICATION">{t.typeTeacher}</option>
            </select>
          </div>
        </div>

        {/* Course Association */}
        <div>
          <label
            htmlFor="courseId"
            className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
          >
            {t.courseLabel}
          </label>
          <select
            id="courseId"
            name="courseId"
            value={formData.courseId}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors"
          >
            <option value="">{t.courseOptional}</option>
            {dict.coursesSection.courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>

        {/* Message */}
        <div>
          <label
            htmlFor="message"
            className="block text-xs sm:text-sm font-semibold text-[#1C2921] mb-1.5"
          >
            {t.messageLabel}
          </label>
          <textarea
            id="message"
            name="message"
            required
            rows={4}
            minLength={5}
            maxLength={3000}
            value={formData.message}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE6D8] bg-[#F7FAF5] text-sm text-[#1C2921] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A5F42] transition-colors resize-y"
            placeholder="..."
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={formStatus === "submitting"}
          icon={<Send className="w-4 h-4" />}
          className="w-full justify-center"
        >
          {formStatus === "submitting" ? t.submittingBtn : t.submitBtn}
        </Button>
      </form>
    </div>
  );
};
