# Stage 6.4.5.0 — Student Course Catalog, Discovery & Enrollment Technical Audit

**Project:** Noorul Huda Academy LMS  
**Stage:** Stage 6.4.5.0 — Student Course Catalog, Discovery & Enrollment Read-Only Audit  
**Audit Commit Reference:** `cb7f5b1` (`feat(lms): implement Stage 6.4.4.4 admin course lifecycle management`)  
**Timestamp:** 2026-11-20T18:30:00+05:00  
**Inspection Type:** Strict Read-Only Technical Audit (Zero source modifications, zero migrations, zero dependency installations, zero Git commits)

---

## 1. Executive Summary

This read-only technical audit inspects the complete student discovery, course catalog, course detail, enrollment, student dashboard, and classroom consumption workflows in the Noorul Huda Academy LMS.

### Overall Verdict: **SIGNIFICANT ARCHITECTURAL DISCONNECT IDENTIFIED**
While backend course authoring, review approval, publishing, and student **classroom consumption** (`/classroom/[courseId]` & `/api/v1/lms/student/*`) are robust, hardened, and test-covered, the **upstream discovery and enrollment workflows** remain in a legacy static/pre-registration state:

1. **Disconnected Public Catalog:** The public course catalog (`/[locale]/courses`) and course detail page (`/[locale]/courses/[slug]`) are purely static landing pages rendering hardcoded items from `frontend/src/content/translations.ts`. Courses created, approved, and `PUBLISHED` via Stage 6.4.1–6.4.4 **do not appear** on the catalog page.
2. **Missing Public Catalog & Course Detail APIs:** There is no public backend endpoint (`GET /api/v1/lms/courses` or `GET /api/v1/lms/courses/{slug}`) allowing anonymous visitors or students to browse dynamically published courses. Existing course listing endpoints (`GET /api/v1/lms/admin/courses`) require staff permissions (`COURSES_READ`).
3. **No Self-Service Enrollment Workflow:** There is **no enrollment creation endpoint** (`POST /enroll`) in the backend API, and no enrollment UI in the frontend. While the database schema (`Enrollment`, `Payment`, `PaymentAccountConfig`) exists and is strictly enforced by the classroom, enrollments currently can only be created via direct database insertion in test fixtures or manual administrative database entry.
4. **Isolated Student Dashboard & Classroom:** The Student Dashboard (`/[locale]/portal/student`) and Classroom (`/[locale]/classroom/[courseId]`) **do connect to real backend APIs** (`/api/v1/lms/student/enrolled-courses`, `/curriculum`, `/lessons/{id}`, `/video-ticket`, `/progress`), but because there is no enrollment trigger on the catalog/detail pages, students have no self-service path from discovering a course to entering the classroom.

---

## 2. Architecture Inventory

### 2.1 Backend Architecture Components

| Module / Layer | File Path | Existing Capabilities | Missing / Disconnected Elements |
| :--- | :--- | :--- | :--- |
| **Course Models** | `backend/app/models/course.py` | `Course`, `CourseCategory`, `CourseTranslation`, `price_pkr`, `level`, `status`, `review_status`, `unlock_mode`. | No public query helper for published catalog. |
| **Enrollment Model** | `backend/app/models/enrollment.py` | `Enrollment` table, `status` (`PENDING_PAYMENT`, `ACTIVE`, `SUSPENDED`, `COMPLETED`), `enrolled_at`, `expires_at`, `UniqueConstraint(user_id, course_id)`. | No self-service enrollment service or endpoint. |
| **Payment Models** | `backend/app/models/payment.py` | `Payment` (`amount_pkr`, `payment_method`, `receipt_image_path`, `status`), `PaymentAccountConfig`. | No payment submission or verification API endpoints. |
| **Student Consumption API** | `backend/app/api/v1/endpoints/lms_student.py` | `GET /courses/{id}/curriculum`, `GET /lessons/{id}`, `GET /lessons/{id}/video-ticket`, `GET /resources/{id}/download`, `POST /lessons/{id}/progress`, `GET /courses/{id}/progress`, `GET /enrolled-courses`. | Missing `GET /courses` (public catalog) and `POST /courses/{id}/enroll`. |
| **Admin LMS API** | `backend/app/api/v1/endpoints/lms_admin.py` | Full course authoring, review, module/lesson editing, lifecycle publishing/unpublishing/archiving. | Accessible only to staff (`TEACHER`, `ADMIN`, `SUPER_ADMIN`). |
| **Inquiries API** | `backend/app/api/v1/endpoints/inquiries.py` | `POST /inquiries` (supports `PRE_REGISTRATION` and `GENERAL` inquiry types). | Saves contact lead; does not create an `Enrollment` record. |

### 2.2 Frontend Architecture Components

| Component / Page | File Path | Existing Capabilities | Missing / Disconnected Elements |
| :--- | :--- | :--- | :--- |
| **Public Catalog** | `frontend/src/app/[locale]/courses/page.tsx` | Renders `CourseFilter` with breadcrumbs and draft notice. | Static only; does not fetch from backend. |
| **Course Filter UI** | `frontend/src/components/courses/CourseFilter.tsx` | Substring search, category filter, level filter over static dictionary. | No API fetching, no pagination, no pricing display. |
| **Course Detail** | `frontend/src/app/[locale]/courses/[slug]/page.tsx` | Schema.org JSON-LD, highlights, syllabus accordion, WhatsApp / Inquiry CTA. | Hardcoded `generateStaticParams` (3 slugs); no backend fetch; no enrollment CTA. |
| **Student Portal Layout** | `frontend/src/app/[locale]/portal/student/layout.tsx` | `ProtectedRoute` (`STUDENT`, `SUPER_ADMIN`, `ADMIN`), navigation header, logout. | Fully implemented and verified. |
| **Student Dashboard** | `frontend/src/app/[locale]/portal/student/page.tsx` | Fetches `enrolled-courses`, displays real stats, progress bars, validity, links to classroom. | Fully implemented against backend. |
| **Classroom Page** | `frontend/src/app/[locale]/classroom/[courseId]/page.tsx` | Dynamic curriculum tree, free preview banner, locked modal, video player, progress heartbeat. | Fully implemented against backend; requires `courseId` (UUID). |

---

## 3. Student Route Inventory

| Route | Access Type | Role Protection | Implementation Status | Data Source |
| :--- | :---: | :---: | :---: | :---: |
| `/[locale]/courses` | Public | None (Anonymous allowed) | Static | Hardcoded dictionary (`dict.coursesSection.courses`) |
| `/[locale]/courses/[slug]` | Public | None (Anonymous allowed) | Static | Hardcoded dictionary (limited to 3 static slugs) |
| `/[locale]/portal/student` | Protected | `STUDENT`, `ADMIN`, `SUPER_ADMIN` | Dynamic | Real Backend API (`/api/v1/lms/student/enrolled-courses`) |
| `/[locale]/classroom/[courseId]` | Hybrid | Optional Auth (Free preview) / Strict Enrolled (Protected) | Dynamic | Real Backend API (`/api/v1/lms/student/courses/{id}/curriculum`) |
| `/[locale]/contact?type=PRE_REGISTRATION` | Public | None (Anonymous allowed) | Dynamic | Backend API (`/api/v1/inquiries`) |

---

## 4. Course Catalog Audit (Part 2 & Part 3)

### 4.1 Discovery Capabilities
- **Dedicated Course Catalog:** Exists at `/[locale]/courses`.
- **Anonymous Browsing:** Supported without authentication.
- **Search:** Client-side substring search in `CourseFilter.tsx` matching `course.title` and `course.description`.
- **Category Filter:** Populated dynamically from unique categories found in the static dictionary.
- **Level Filter:** Populated dynamically from unique levels in the static dictionary.
- **Sorting:** **MISSING**. Courses render strictly in dictionary declaration order.
- **Pagination:** **MISSING**. All courses are rendered on a single page.
- **Empty States:** Implemented in `CourseFilter.tsx` when filters match zero courses.
- **Loading / Error States:** **MISSING** on `/courses` because no network requests are issued.

### 4.2 Backend Lifecycle Visibility Enforcement
- **Inspection of Database vs. Catalog:**
  The frontend catalog does not call any API. Consequently:
  - `DRAFT`: Not displayed (correct).
  - `PENDING_REVIEW`: Not displayed (correct).
  - `APPROVED` (Unpublished): Not displayed (correct).
  - `PUBLISHED`: **NOT DISPLAYED** unless hardcoded into `translations.ts`!
  - `UNPUBLISHED`: Not displayed.
  - `ARCHIVED`: Not displayed.
- **Backend Visibility Gating:**
  When querying curriculum directly via `GET /api/v1/lms/student/courses/{course_id}/curriculum`:
  ```python
  if course.status != "PUBLISHED" and not is_staff:
      raise HTTPException(status_code=404, detail="Course not found.")
  ```
  The backend strictly returns `404 Not Found` for any course that is not `PUBLISHED`. However, because there is no `GET /api/v1/lms/courses` catalog endpoint, students cannot discover published courses without having their exact UUID.

### 4.3 Catalog Card UI Fields
| Catalog Field | Displayed? | Data Source / Behavior |
| :--- | :---: | :--- |
| **Course Title** | **YES** | Static dictionary |
| **Thumbnail / Banner Image** | **NO** | Missing; cards show colored badges only |
| **Short Description** | **YES** | Static dictionary (`course.description`) |
| **Instructor Name** | **NO** | Not displayed on catalog card |
| **Category** | **YES** | Static badge |
| **Difficulty / Level** | **YES** | Static badge |
| **Duration** | **NO** | Defined in dictionary but omitted from card layout |
| **Module / Lesson Count** | **NO** | Not calculated or displayed |
| **Price / Tuition** | **NO** | Not displayed on card |
| **Free Preview Badge** | **NO** | Not displayed on card |
| **Enrollment Status** | **NO** | Unaware of authenticated user enrollment status |

---

## 5. Course Detail Page Audit (Part 4)

### 5.1 Route & Static Parameter Constraint
- File: `frontend/src/app/[locale]/courses/[slug]/page.tsx`
- `generateStaticParams()` explicitly hardcodes:
  ```typescript
  const slugs = ["spoken-arabic", "arabic-grammar-nahw", "arabic-morphology-sarf"];
  ```
- **Major Finding:** If an admin creates and publishes a course with slug `tajweed-ul-quran` or `arabic-for-beginners`, navigating to `/[locale]/courses/tajweed-ul-quran` triggers `notFound()` because the route is locked to the 3 hardcoded static slugs.

### 5.2 Content & Structure Inspection
- **Course Description:** Displayed from static dictionary.
- **Learning Objectives:** Displayed (`course.learningOutcomes`).
- **Instructor Information:** **MISSING**. No instructor bio, profile, or designation.
- **Curriculum Structure:** Rendered via static `SyllabusAccordion` using `course.syllabusModules`. It does **not** reflect real modules or lessons created in the LMS curriculum builder.
- **Lesson Metadata (Durations, Types):** **MISSING** in static syllabus accordion.
- **Free Preview Lessons:** **MISSING** on detail page (cannot preview or play from here).
- **Pricing:** No pricing is shown; text states: *"حتمی فیس کی تفصیلات کے بعد ہی داخلہ مکمل ہوگا"*.
- **Enrollment CTA:** Only "Inquire / Pre-register" (`/contact?type=PRE_REGISTRATION`) and WhatsApp link.
- **Visitor vs. Student vs. Enrolled User Differentiation:** **NONE**. The page is completely static and unauthenticated. An enrolled student viewing this page is shown the pre-registration inquiry form rather than a "Go to Classroom" button.

---

## 6. Enrollment Workflow Audit (Part 5)

### 6.1 Backend Enrollment Model Audit
The database schema for enrollments is complete and well-structured in `backend/app/models/enrollment.py`:
- `id`: UUID (String 36, primary key)
- `user_id`: ForeignKey (`users.id`)
- `course_id`: ForeignKey (`courses.id`)
- `status`: String(50), default `PENDING_PAYMENT` (supports `ACTIVE`, `SUSPENDED`, `COMPLETED`)
- `enrolled_at`: DateTime (nullable)
- `expires_at`: DateTime (nullable, supports Lifetime Access when `NULL`)
- `UniqueConstraint("user_id", "course_id", name="uq_user_course_enrollment")` ensures duplicate enrollments are prevented at the database level.

### 6.2 Missing Workflow Capabilities
1. **No Student Enrollment Endpoint:** There is no endpoint such as `POST /api/v1/lms/courses/{course_id}/enroll` or `POST /api/v1/lms/student/enroll`.
2. **No Free Course Auto-Enrollment:** If a course has `price_pkr == 0`, there is no mechanism for an authenticated student to self-enroll.
3. **No Payment Submission Endpoint:** While `Payment` and `PaymentAccountConfig` models exist, there are no endpoints to submit proof of payment (JazzCash / EasyPaisa / Bank Transfer transaction ID, receipt image upload) for an enrollment.
4. **No Admin Enrollment Assignment:** There is no administrative UI or endpoint for staff to enroll a student into a course.

---

## 7. Student Dashboard Audit (Part 6)

### 7.1 Real Backend Data Verification
File: `frontend/src/app/[locale]/portal/student/page.tsx`
Unlike the catalog, the Student Dashboard **connects to real backend data**:
- **API Endpoint:** `GET ${siteConfig.apiBaseUrl}/api/v1/lms/student/enrolled-courses`
- **Authentication:** `credentials: "include"` sends session cookies.
- **Exclusion Filters:** The backend strictly filters out expired, suspended, and pending-payment enrollments.
- **Dashboard Displays:**
  1. Total active enrolled courses count (`totalCourses = courses.length`).
  2. Total completed lessons across all enrolled courses (`totalCompletedLessons`).
  3. Overall progress percentage (`Math.round((totalCompletedLessons / totalLessons) * 100)`).
  4. Course cards with:
     - Localized titles (`title_ur`, `title_ar`, `title_en`).
     - Course difficulty level and progression model (`SEQUENTIAL` vs `FLEXIBLE`).
     - Progress bar with completion percentage and fraction (`X / Y lessons completed`).
     - Validity status: Lifetime access or expiration date (`accessValidUntil`).
     - "Continue Learning" button linking directly to `/${locale}/classroom/${course.course_id}`.
  5. Empty state: Rendered cleanly with zero data fabrication when `courses.length === 0`.
  6. Loading & Error states: Animated spinner (`Loader2`) and error banner (`AlertCircle`).

---

## 8. Student Classroom Integration Audit (Part 7)

### 8.1 Workflow Progression Analysis
```
Catalog (Static /courses)
       │
       ▼ [DISCONNECT: Links to Inquiry Form /contact, NOT to Classroom]
Course Detail (Static /courses/[slug])
       │
       ▼ [DISCONNECT: No Enrollment Endpoint or Checkout]
Enrollment (MISSING — Only exists via manual DB fixture)
       │
       ▼ [PASS: Backend returns active enrollments]
Student Dashboard (/portal/student)
       │
       ▼ [PASS: Direct link to /classroom/[courseId]]
Classroom (/classroom/[courseId])
       │
       ├─► Unregistered / Free Preview: Accesses free lessons; protected lessons locked [PASS]
       │
       ├─► Enrolled Student: Unlocks full curriculum [PASS]
       │
       ├─► Sequential Mode: Subsequent lessons locked until current lesson completed [PASS]
       │
       ├─► Video Playback: 80% threshold required to mark video lessons complete [PASS]
       │
       └─► Resource Downloads: Protected attachments require active enrollment [PASS]
```

### 8.2 Identified Classroom Disconnects
1. **Slug vs. Course ID Disconnect:**
   The catalog and course detail pages use alphanumeric `slug` (e.g. `spoken-arabic`). The classroom route requires UUID `courseId` (`/[locale]/classroom/12ea81d2-f71a-4889-8eba-6c2327ec50b9`). There is no public endpoint or frontend mapping to convert a slug into a course ID.
2. **Dead-End "Enroll Now" CTA in Free Preview:**
   When an unregistered visitor views a free preview lesson in the classroom, a banner prompts: *"You are viewing a Free Preview lesson. Enroll to unlock the complete syllabus"*, with an "Enroll Now" button. Clicking this button navigates to `/${locale}/courses/${curriculum.slug}`, which leads back to the static inquiry page with no enrollment option.

---

## 9. Localization Audit (Part 8)

| Area | Urdu (`ur`) | Arabic (`ar`) | English (`en`) | RTL / Direction |
| :--- | :---: | :---: | :---: | :---: |
| **Catalog (`/courses`)** | Verified | Verified | Verified | `dir="rtl"` applied |
| **Course Filter UI** | Verified | Verified | Verified | RTL Arrow icons inverted |
| **Course Detail** | Verified | Verified | **Minor Defect** | Hardcoded Urdu text at line 240 |
| **Student Dashboard** | Verified | Verified | Verified | RTL layout verified |
| **Classroom Player** | Verified | Verified | Verified | RTL sidebar & header verified |
| **Video Player & Modals** | Verified | Verified | Verified | Fully trilingual |

### Localization Defect Noted:
In `frontend/src/app/[locale]/courses/[slug]/page.tsx` line 240:
```html
<p>
  <strong>نوٹ:</strong> پیشگی اندراج سے آپ کی نشست محفوظ کرنے میں ترجیح دی جائے گی۔ حتمی فیس کی تفصیلات کے بعد ہی داخلہ مکمل ہوگا۔
</p>
```
This admissions note is hardcoded in Urdu without reading from `dict.courseDetailPage`, resulting in Urdu text appearing on English and Arabic pages.

---

## 10. Security & Access Control Audit (Part 9)

### 10.1 Backend API Security Matrix
| Security Gate | Enforcement Location | Test Verification | Status |
| :--- | :--- | :--- | :---: |
| **Unpublished Course Concealment** | `lms_student.py:284` | Non-staff querying draft/unpublished course returns `404 Not Found`. | **PASS** |
| **Protected Lesson Access** | `lms_student.py:174` | Anonymous / Unenrolled student querying non-preview lesson returns `401`/`403`. | **PASS** |
| **Expired Enrollment Gating** | `lms_student.py:188` | Expired student returns `403 Forbidden` (`Course enrollment has expired`). | **PASS** |
| **Sequential Unlocking** | `lms_student.py:214` | Accessing lesson out of order in `SEQUENTIAL` course returns `403 Forbidden`. | **PASS** |
| **Protected File Downloads** | `lms_student.py:616` | Downloading protected attachment without enrollment returns `403 Forbidden`. | **PASS** |
| **Cross-Student Progress Isolation** | `lms_student.py:715` | Progress queries match `enrollment.id == user.enrollment.id` (IDOR proof). | **PASS** |
| **Student Profile IDOR Protection** | `students.py:40` | Students querying another student's profile receive `403 Forbidden`. | **PASS** |

### 10.2 Frontend Route Protection
- `StudentPortalLayout`: Guarded by `ProtectedRoute allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]}`.
- Unauthenticated users attempting to access `/portal/student` are redirected to `/{locale}/login`.
- Teachers attempting to access `/portal/student` are redirected to `/portal/teacher/courses`.

---

## 11. Existing Test Coverage (Part 10)

### 11.1 Test Execution Statistics
- **Backend Test Suite (`pytest`):**
  - **97 tests PASSED**, 2 skipped (PostgreSQL staging instance unset), 0 failed (42.69s).
  - ~15 tests specifically verify student curriculum, free preview, sequential locking, enrolled courses list, and resource download gating in `test_lms_engine.py`.
- **Frontend Test Suite (`node --test`):**
  - **102 tests PASSED** across 11 suites, 0 failed (1.72s).
  - **Zero frontend tests exist** for `/courses`, `/courses/[slug]`, `/portal/student`, or `/classroom/[courseId]`.

---

## 12. Gap Analysis

| Finding ID | Priority | Classification | Component | Detailed Description |
| :--- | :---: | :---: | :--- | :--- |
| **GAP-01** | **P0** | **Missing Backend API** | `backend/lms_student` | **Missing Public Catalog API:** No endpoint exists (`GET /api/v1/lms/courses`) to return published courses with localized titles, pricing, and thumbnails for public discovery. |
| **GAP-02** | **P0** | **Missing Backend API** | `backend/lms_student` | **Missing Public Course Detail API:** No endpoint exists (`GET /api/v1/lms/courses/{slug}`) to fetch a published course's public details, curriculum outline, and enrollment eligibility. |
| **GAP-03** | **P0** | **Missing Feature** | `backend/enrollment` | **Missing Enrollment Workflow & API:** No endpoint exists (`POST /enroll`) for a student to enroll in a course (free or paid). Enrollments cannot be created via the application. |
| **GAP-04** | **P1** | **Architectural Disconnect** | `frontend/courses` | **Static Catalog Disconnect:** `/[locale]/courses` renders hardcoded dictionary items; does not display newly published courses from the LMS database. |
| **GAP-05** | **P1** | **Architectural Disconnect** | `frontend/courses/[slug]` | **Static Course Detail Disconnect:** `generateStaticParams` hardcoded to 3 legacy slugs; navigating to any newly published course slug returns 404. |
| **GAP-06** | **P1** | **Dead-End UX** | `frontend/classroom` | **Free Preview Dead-End:** Classroom free preview "Enroll Now" links to static inquiry page instead of an enrollment flow. |
| **GAP-07** | **P2** | **Missing UI Elements** | `frontend/courses` | **Incomplete Catalog Card UI:** Catalog cards lack thumbnails, instructor names, duration, lesson counts, pricing, and free preview badges. |
| **GAP-08** | **P2** | **Test Coverage Gap** | `frontend/tests` | **Zero Frontend Student Tests:** No automated tests for catalog filtering, student dashboard rendering, or classroom playback controls. |
| **GAP-09** | **P3** | **Localization Bug** | `frontend/courses/[slug]` | **Hardcoded Urdu String:** Line 240 of course detail page contains hardcoded Urdu text on English and Arabic pages. |

---

## 13. Suggested Future Roadmap

To address these gaps systematically while preserving the frozen LMS architecture, the following logical stages are recommended:

```
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 6.4.5.1: Backend Public Course Catalog & Detail API Endpoints    │
│ • GET /api/v1/lms/courses (filtering by status=PUBLISHED)              │
│ • GET /api/v1/lms/courses/{slug} (with curriculum outline & preview)   │
│ • Trilingual localization resolution and pricing formatting            │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 6.4.5.2: Frontend Dynamic Course Catalog & Discovery UI          │
│ • Connect /[locale]/courses to backend public catalog API              │
│ • Dynamic category, level, search, and pagination controls             │
│ • Course cards with thumbnails, lesson counts, and pricing badges      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 6.4.5.3: Frontend Dynamic Course Detail Page                     │
│ • Connect /[locale]/courses/[slug] to dynamic backend endpoint         │
│ • Dynamic curriculum preview showing free preview badges               │
│ • "Go to Classroom" CTA for enrolled students                          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 6.4.5.4: Student Enrollment & Payment Initiation Workflow        │
│ • POST /api/v1/lms/courses/{course_id}/enroll backend endpoint         │
│ • Free course instant enrollment; paid course manual payment details   │
│ • Frontend Enrollment Modal & duplicate enrollment prevention          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 6.4.5.5: End-to-End Discovery, Enrollment & Classroom QA        │
│ • Full integration verification from discovery to classroom completion │
│ • Automated frontend and backend regression test suites                │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 14. Verification Limitations

1. **Read-Only Inspection:** In strict adherence to Stage 6.4.5.0 rules, no code changes, migrations, or database alterations were made.
2. **No Real Financial Transactions:** Payment accounts and transactions were audited at the schema and configuration level without processing live currency.
3. **PostgreSQL Live Concurrency:** Local execution utilized in-memory SQLite; true multi-threaded PostgreSQL row-locking remains unverified in this local environment due to the absence of a live PostgreSQL staging instance.
