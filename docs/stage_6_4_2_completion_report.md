# Stage 6.4.2 Completion Report — Teacher Course Management & Course Information UI

**Date:** November 19, 2026  
**LMS Project:** Noorul Huda Academy  
**Status:** COMPLETE & VERIFIED  

---

## 1. Executive Summary

Stage 6.4.2 implements the **Teacher Course Management and Course Information UI** for Noorul Huda Academy LMS. Building on the frozen backend schema and RBAC workflow established in Stage 6.4.1, this frontend release provides teachers with a high-trust, production-ready interface to manage draft courses, review assigned curricula, and author bilingual course information.

All strict scope boundaries were adhered to:
- **No Curriculum/Lesson Editor implemented**: Dedicated curriculum editing (modules, lessons, video providers, and protected resources) is intentionally deferred to Stage 6.4.3.
- **No "Submit for Review" action**: The submission trigger and administrative review queue UI are deferred to Stage 6.4.4.
- **Zero Backend Tampering**: All backend models, migration files, and endpoints remained intact and frozen.

---

## 2. Implemented Components & Architecture

### 2.1 Standardized API Client (`frontend/src/lib/api-client.ts`)
- **CSRF Token Handling**: Implements `getCsrfToken()` to extract `csrf_token` from browser cookies and automatically injects the `X-CSRF-Token` header into state-mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Standardized Credentials**: Ensures `credentials: "include"` across all calls for cookie-based authentication.
- **Robust Error Parsing**: Converts FastAPI backend validation and HTTP errors into typed `ApiError` instances exposing HTTP status codes and detail messages.

### 2.2 Teacher Dashboard — My Courses (`frontend/src/app/[locale]/portal/teacher/page.tsx`)
- **Endpoint**: Consumes `GET /api/v1/lms/admin/assigned-courses`.
- **Primary Actions**: Prominent "+ Create New Course" button at the dashboard top and within empty states leading to `/[locale]/portal/teacher/courses/new`.
- **Dual Status Badging**:
  - *Lifecycle Status*: `DRAFT` (Neutral), `PUBLISHED` (Emerald), `UNPUBLISHED` (Amber), `ARCHIVED` (Stone).
  - *Review Status*: `DRAFT` (Unsubmitted, Slate), `PENDING_REVIEW` (Blue), `CHANGES_REQUESTED` (Rose), `APPROVED` (Emerald).
- **Reviewer Feedback Display**: If `review_status === "CHANGES_REQUESTED"` and `review_feedback` is present, a high-visibility alert banner renders the reviewer's exact feedback notes.
- **Strict Editability Rule**:
  $$\text{isEditable} = (\text{status} == \text{"DRAFT"}) \land (\text{review\_status} \in \{\text{"DRAFT"}, \text{"CHANGES\_REQUESTED"}\})$$
  - When editable: Provides "Edit Course Info" linking to `/[locale]/portal/teacher/courses/[courseId]`.
  - When locked: Displays a lock indicator explaining why editing is locked (e.g. pending review or published), while still allowing view-only inspection and public syllabus preview.
- **States**: Responsive layout with loading spinner, empty state with action prompt, and error state with retry button.

### 2.3 Course Creation Page (`frontend/src/app/[locale]/portal/teacher/courses/new/page.tsx`)
- **Route**: `/[locale]/portal/teacher/courses/new`
- **Fields**:
  - `slug`: Text input with client-side regex validation (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) and an automatic "Generate from English Title" slugifier helper.
  - `level`: Dropdown (`Foundational`, `Intermediate`, `Advanced`).
  - `unlock_mode`: Dropdown (`FLEXIBLE`, `SEQUENTIAL`).
  - `duration_weeks`: Positive integer input.
  - Multi-language titles: Urdu title (`title_ur`, RTL Nastaliq), English title (`title_en`, LTR), and Arabic title (`title_ar`, RTL).
- **Safe Sequential Submission**:
  1. Calls `POST /api/v1/lms/admin/courses` (the backend automatically binds `instructor_id = current_user.id`, `status = "DRAFT"`, and `review_status = "DRAFT"` for teachers).
  2. Submits non-empty initial translations via `POST /api/v1/lms/admin/courses/{id}/translations`.
  3. Redirects to `/[locale]/portal/teacher/courses/[id]`.
- **Anti-Double-Submission**: Submit button disabled and shows spinner during request processing; form data is preserved if an error occurs.

### 2.4 Course Information Editor (`frontend/src/app/[locale]/portal/teacher/courses/[courseId]/page.tsx`)
- **Route**: `/[locale]/portal/teacher/courses/[courseId]`
- **Endpoint**: Consumes `GET /api/v1/lms/admin/courses/{courseId}`.
- **Strict Lockdown Enforcement**:
  - Evaluates `isEditable`. If `false`, displays a prominent alert banner explaining why editing is disabled (e.g. under review, approved, or published).
  - All form controls (`select`, `input`, `textarea`) are disabled via `disabled={!isEditable}`.
  - The "Save Changes" button is hidden when locked.
- **Reviewer Feedback Banner**: When `review_status === "CHANGES_REQUESTED"`, renders the feedback box with instructions to address the comments before saving.
- **Metadata Editor**:
  - `level`: Foundational, Intermediate, Advanced.
  - `unlock_mode`: Flexible, Sequential.
  - `duration_weeks`: Integer weeks.
  - `price_pkr`: Course price in PKR (or 0/empty for free courses).
  - `discount_price_pkr`: Discounted price in PKR.
- **Multi-language Translation Tabs**:
  - Tabs for Urdu (`ur`), Arabic (`ar`), and English (`en`).
  - For each language: Title (required), Short Description (card teaser), and Full Description (comprehensive syllabus description).
  - Proper RTL / LTR direction and typography per tab.
- **Save Handler**:
  - Executes `PUT /api/v1/lms/admin/courses/{courseId}` with updated metadata.
  - Executes `POST /api/v1/lms/admin/courses/{courseId}/translations` for each populated language.
  - Displays green success toast and refreshes local state.
- **Curriculum Notice**: Informs the teacher that the Curriculum Builder (Modules & Lessons) will be available in Stage 6.4.3.

### 2.5 Next.js 16 Suspense Hardening (`frontend/src/components/auth/ProtectedRoute.tsx`)
- Wrapped `ProtectedRouteContent` with `<React.Suspense>` to ensure Turbopack Partial Prerendering (PPR) prerenders all portal routes without URL hook streaming blocking errors.

---

## 3. Verification & Test Evidence

### 3.1 Frontend Test Suite (`node --test frontend/src/components/forms/*.test.mjs`)
- **Total Tests**: 14 tests across 2 suites.
- **Result**: 14 passed, 0 failed, 0 skipped.
- **Key Assertions Verified**:
  - Course is editable when `(DRAFT, DRAFT)` and `(DRAFT, CHANGES_REQUESTED)`.
  - Course is strictly locked when `(DRAFT, PENDING_REVIEW)`, `(DRAFT, APPROVED)`, `(PUBLISHED, *)`, `(UNPUBLISHED, *)`, and `(ARCHIVED, *)`.
  - Slug validation enforces `^[a-z0-9]+(?:-[a-z0-9]+)*$` and rejects uppercase, underscores, special characters, spaces, and duplicate/trailing hyphens.
  - Auto-slugify correctly sanitizes title strings into valid slugs.
  - CSRF cookie extraction safely retrieves `csrf_token`.

### 3.2 Production Compilation (`npm run build`)
- **Framework**: Next.js 16.4.6 with Turbopack.
- **Static & Prerendered Pages**: 96/96 pages generated cleanly in 8.5s.
- **Portal Routes Compiled**:
  - `/[locale]/portal/teacher` (`/ur`, `/ar`, `/en`)
  - `/[locale]/portal/teacher/courses/new` (`/ur`, `/ar`, `/en`)
  - `/[locale]/portal/teacher/courses/[courseId]` (`/ur`, `/ar`, `/en`)
- **TypeScript**: 0 errors.

### 3.3 Backend Test Suite (`pytest backend/tests`)
- **Total Tests**: 86 collected (84 passed, 2 skipped for Postgres concurrency).
- **Status**: 100% pass rate with zero regressions across RBAC, LMS engine, payments, and security suites.

---

## 4. Deliverables Checklist

| Requirement | Status | Verification |
|---|---|---|
| Centralized API Client (`api-client.ts`) with CSRF support | Completed | Tested in frontend test suite & Next.js build |
| Teacher Dashboard with assigned courses & dual status badges | Completed | Verified in `/portal/teacher` |
| Reviewer feedback alert when changes requested | Completed | Displayed conditionally on card & editor |
| Locked vs. editable button behavior on cards | Completed | Verified with strict `isEditable` evaluation |
| Course creation page with slug validation & initial titles | Completed | Compiled cleanly in Next.js build |
| Auto-slug generator helper | Completed | Tested in `teacher-courses.test.mjs` |
| Course Information Editor with metadata & translation tabs | Completed | Verified in `/portal/teacher/courses/[courseId]` |
| Locked course banner with disabled inputs | Completed | Verified in editor page |
| Multi-language tabs (Urdu RTL, Arabic RTL, English LTR) | Completed | Built with responsive design system colors |
| Zero backend modifications or invented endpoints | Adhered to | Git status confirms backend was untouched |
| Strict exclusion of Curriculum Builder & Review Submit | Adhered to | Stage 6.4.3 and 6.4.4 scope preserved |

---

## 5. Next Steps — Stage 6.4.3

Stage 6.4.2 is complete, verified, and ready to be frozen. The codebase is prepared for **Stage 6.4.3: Curriculum Builder & Lesson Editor (Modules, Lessons, Media & Resources)**.
