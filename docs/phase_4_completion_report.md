# Noorul Huda Academy — Phase 4 Completion Report

**Document Version:** 1.0.0  
**Phase Completed:** Phase 4 (Public Website Dedicated Pages)  
**Status:** Successfully Designed, Implemented & Verified  
**Date:** November 17, 2026  

---

## 1. Executive Summary

Phase 4 has delivered a complete suite of dedicated, production-grade, multilingual public website pages for **Noorul Huda Academy** across Urdu (`/ur`, default RTL), Arabic (`/ar`, RTL), and English (`/en`, LTR). Every requirement and constraint was strictly honored:
- **Zero Fabrication:** No invented instructor bios, stock headshots, fake student reviews, fake prices, or fictitious PDF downloads.
- **Institutional Philosophy:** The four pedagogical pillars (*Asalah & Sanad*, *Tadrij*, *Direct Quranic Comprehension*, *Individual Mentorship*) are clearly designated as proposed concepts pending academy-owner confirmation.
- **Faculty Standards:** Published a transparent honesty commitment, documented selection standards (Dars-e-Nizami / Arabic degrees, Makharij precision), and placed an honest cohort review placeholder.
- **Course Integrity:** The three approved launch programs (*Spoken Arabic*, *Arabic Grammar (Nahw)*, *Arabic Morphology (Sarf)*) feature detailed syllabus modules and learning outcomes, with fees and schedules marked as pending academy launch.
- **Course Structured Data:** Schema.org `Course` JSON-LD contains only verified data with zero fabricated offers, prices, or instructor names.
- **Configurable Channels:** WhatsApp, official email, advising hours, and response commitments are dynamically read from environment variables with graceful fallback text.
- **Inquiry Engine & Pre-Registration:** Built a backend-persisted inquiry engine (`POST /api/v1/inquiries`) with sliding-window rate limiting (5 req/10 min), honeypot anti-spam bot trap, Pydantic validation, and audit logging.
- **FAQ & Legal Pages:** Grouped accordion FAQ with Schema.org `FAQPage` JSON-LD; Privacy Policy and Terms of Service drafted to accurately reflect platform data handling.
- **Verification:** **76 of 76 static pages successfully compiled in Next.js Turbopack in 11.5s with zero errors**; **23 of 23 backend Pytest tests passed in 3.63s**.

---

## 2. Dedicated Pages & Route Architecture

| Route | Locales | Page Description | Structured Data (Schema.org) |
| :--- | :--- | :--- | :--- |
| `/[locale]/about` | `ur`, `ar`, `en` | Institutional history, vision, mission, 4 proposed pillars, governance | `BreadcrumbList` |
| `/[locale]/teachers` | `ur`, `ar`, `en` | Academic honesty commitment, faculty selection criteria, cohort review notice | `BreadcrumbList` |
| `/[locale]/courses` | `ur`, `ar`, `en` | Filterable course directory (search, category, level) with draft notices | `BreadcrumbList` |
| `/[locale]/courses/[slug]` | `ur`, `ar`, `en` | Dynamic syllabus modules, outcomes, prerequisites, pre-registration CTA | `Course`, `BreadcrumbList` |
| `/[locale]/resources` | `ur`, `ar`, `en` | Free learning center with upcoming placeholders (no fake downloads) | `BreadcrumbList` |
| `/[locale]/blog` | `ur`, `ar`, `en` | Classical linguistics editorial articles catalog | `BreadcrumbList` |
| `/[locale]/blog/[slug]` | `ur`, `ar`, `en` | Long-form article reader view with reading time and course links | `Article`, `BreadcrumbList` |
| `/[locale]/contact` | `ur`, `ar`, `en` | Configurable direct channels + server-validated inquiry & pre-reg form | `BreadcrumbList` |
| `/[locale]/faq` | `ur`, `ar`, `en` | Expandable Q&A on curriculum, prerequisites, fees, and certificates | `FAQPage`, `BreadcrumbList` |
| `/[locale]/privacy` | `ur`, `ar`, `en` | Data privacy draft reflecting Argon2id, HttpOnly cookies, and inquiries | `BreadcrumbList` |
| `/[locale]/terms` | `ur`, `ar`, `en` | Terms of service draft reflecting academic conduct & IP rights | `BreadcrumbList` |

---

## 3. Backend Inquiry & Pre-Registration Engine

To satisfy the requirement that client-side validation alone is insufficient:

### 3.1 Architecture & Endpoints
- **Database Model:** `Inquiry` in `backend/app/models/inquiry.py` with indexed email, status, inquiry type, and audit log foreign key.
- **Alembic Migration:** `233c859571b7_add_inquiries_table.py` generated and applied.
- **Endpoint `POST /api/v1/inquiries`:**
  - **Rate Limiting:** Guarded by `check_inquiry_rate_limit` (max 5 submissions per 10-minute sliding window per IP).
  - **Honeypot Anti-Spam Trap:** Hidden `website` field traps automated bots; bot submissions are acknowledged with a sanitized response without database persistence.
  - **Validation:** Pydantic `InquiryCreateRequest` validates full name (min 2 chars), valid RFC email, message length (min 5, max 3000 chars), and inquiry type.
  - **Audit Logging:** Every genuine inquiry logs an `INQUIRY_SUBMITTED` record to `audit_logs`.
- **Endpoint `GET /api/v1/inquiries`:**
  - Administrative queue protected by zero-trust RBAC (`RoleEnum.ADMIN`, `RoleEnum.SUPER_ADMIN`).

### 3.2 Automated Test Coverage (`backend/tests/test_inquiries.py`)
- `test_submit_inquiry_success`: Verifies database persistence, PENDING status, and 201 response.
- `test_submit_inquiry_honeypot_trap`: Verifies that bot submissions with filled honeypot fields are safely dropped.
- `test_submit_inquiry_validation_error`: Verifies 422 Unprocessable Entity on malformed payloads.
- `test_inquiry_rate_limiting`: Verifies 429 Too Many Requests after exceeding window limit.

---

## 4. Reusable Frontend Component Architecture

1. **`Breadcrumbs.tsx`:**
   - Provides accessible breadcrumb trails in RTL and LTR with inline Schema.org `BreadcrumbList` microdata.
2. **`CourseFilter.tsx`:**
   - Client-side search query, category dropdown, and proficiency level filters. Displays course badges, status notices, and direct links.
3. **`SyllabusAccordion.tsx`:**
   - Interactive, accessible accordion for course modules detailing module numbers, core concepts, and topic lists.
4. **`FaqAccordion.tsx`:**
   - Smooth toggle accordion displaying questions and answers with categorization.
5. **`ContactForm.tsx`:**
   - Connected directly to `${siteConfig.apiBaseUrl}/api/v1/inquiries`.
   - Reads query parameters (`?course=...&type=...`) seamlessly wrapped in `<Suspense>`.
   - Distinctly communicates that the form registers pre-registration interest and academic inquiries without claiming confirmed enrollment or initiating billing.

---

## 5. Verification & Test Results

### 5.1 Next.js Production Build (`next build`)
- Result: **0 errors, 76 static pages compiled in 11.5s**.

### 5.2 Backend Pytest Test Suite
- Result: **23/23 tests passed in 3.63s**.

---

## 6. Remaining Placeholders & Known Boundaries

1. **Tuition & Cohort Schedules:** All course fees, start dates, and weekly meeting hours remain explicitly marked as draft outlines under review by academy leadership.
2. **Faculty Profiles:** Instructor bios and photographs will only be added upon receipt of verified appointments.
3. **Downloadable Files:** Grammar summaries and vocabulary PDFs remain clearly labeled as "In Preparation" / "Coming Soon" until official PDFs are provided.
4. **Contact Channels:** Real WhatsApp numbers and advising email addresses are left blank in `.env.example` and will automatically activate once provided by the academy owner.
