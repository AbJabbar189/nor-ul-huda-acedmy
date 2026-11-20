# Stage 6.4.4.4 Completion Report: Admin Course Publishing & Lifecycle Management UI

**Project:** Noorul Huda Academy LMS  
**Branch:** master  
**Stage:** 6.4.4.4 — Admin Course Publishing & Lifecycle Management UI  
**Preceding Stages Approved & Frozen:**  
- Stage 6.4.4.1 — Backend API Optimization & Teacher Submission Trigger (`883192b`)  
- Stage 6.4.4.2 — Admin Review Dashboard & Pending Queue UI (`b7bd474`)  
- Stage 6.4.4.3 — Admin Course Review Detail & Decision Workflow (`7ca7bff`)  

---

## 1. Executive Summary

Stage 6.4.4.4 has successfully implemented the Admin Course Publishing and Lifecycle Management UI within the Noorul Huda Academy LMS. Authorized administrators (`SUPER_ADMIN`, `ADMIN`, `ACADEMIC_MANAGER`) can now manage course availability, publication, unpublishing, archival, and reactivation with explicit consequences confirmation dialogs, duplicate submission protection, and complete trilingual support in Urdu (`ur`, Nastaliq RTL), Arabic (`ar`, Naskh RTL), and English (`en`, LTR).

The system strictly enforces the architectural requirement that **Review Approval and Course Publishing are separate, decoupled processes**: approving a course marks its `review_status` as `APPROVED`, but does not automatically publish it. A course can only be published through an explicit administrative action if `review_status === "APPROVED"`.

---

## 2. Technical Audit & Existing Backend Endpoints

### 2.1 Backend Lifecycle Endpoint
- **Endpoint:** `PATCH /api/v1/lms/admin/courses/{course_id}/status`
- **Controller:** `backend/app/api/v1/endpoints/lms_admin.py`
- **Request Schema:** `CourseStatusRequest(status: str)`
- **Valid Status Values:** `{"DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"}`
- **Permissions Required:** `PermissionEnum.COURSES_PUBLISH` AND role check requiring `SUPER_ADMIN`, `ADMIN`, or `ACADEMIC_MANAGER`.
- **Pre-condition Validation:**
  ```python
  if body.status == "PUBLISHED" and course.review_status != "APPROVED":
      raise HTTPException(
          status_code=status.HTTP_400_BAD_REQUEST,
          detail=f"Cannot publish course with review status '{course.review_status}'. Course must be 'APPROVED' before publication.",
      )
  ```
- **State Updates:**
  - `course.status = body.status`
  - `course.is_published = (body.status == "PUBLISHED")`
  - `course.is_draft = (body.status == "DRAFT")`
- **Audit Logging:** Automatically writes `AuditLog(action="COURSE_STATUS_CHANGED", payload=f"{old_status} → {body.status}")`.

### 2.2 Audit Trail Integration
The LMS maintains centralized security audit logging in the `AuditLog` table. While global system logs are restricted to finance/admin oversight at `GET /api/v1/admin/audit-logs`, the course lifecycle UI gracefully surfaces authoritative review and lifecycle state data (`status`, `review_status`, `reviewed_at`, `reviewed_by_id`, and `review_feedback`) in a dedicated Audit History card without inventing unauthorized endpoints.

---

## 3. UI Implementation Details

All user interface changes were integrated into:  
`frontend/src/app/[locale]/portal/admin/reviews/[courseId]/page.tsx`

### 3.1 Hero Card Quick Action Controls
- In the top hero header, depending on `course.review_status` and `course.status`:
  - When `review_status === "PENDING_REVIEW"`: Shows **Approve Course** and **Request Changes** buttons.
  - When `review_status === "APPROVED"`: Shows one-click **Publish Course** (if not published), **Unpublish Course** (if published), **Archive Course**, or **Restore Course** (if archived).
  - When `review_status !== "APPROVED"`: Disables publication with an explanatory notice badge.

### 3.2 Course Publishing & Lifecycle Management Card (Sidebar)
Positioned prominently in the sidebar:
- **Current Status Indicator:** Formatted badge with visual icon (`Globe` for Published, `Lock` for Unpublished, `Archive` for Archived, `FileText` for Draft) along with localized explanation of catalog visibility.
- **Approval Pre-condition Callout:** Displays whether the course is approved and eligible for publication, or clearly notifies that review approval is required first.
- **Action Buttons:**
  - `Publish Course` (enabled only if `review_status === "APPROVED"`).
  - `Unpublish Course` (enabled when `status === "PUBLISHED"`).
  - `Archive Course` (enabled when `status !== "ARCHIVED"`).
  - `Restore Course` (enabled when `status === "ARCHIVED"`).

### 3.3 Review & Lifecycle Audit History Card (Sidebar)
- Displays current `status` and `review_status` badges.
- Displays `reviewed_at` formatted with locale-sensitive date and time.
- Displays `reviewed_by_id` with monospaced truncated identifier.
- Surfaces reassurance notice that all lifecycle transitions are securely recorded in the central audit log.

### 3.4 Accessible Confirmation Dialog Modals
Each lifecycle action requires an explicit confirmation modal with full accessibility features (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, Escape key dismissal, backdrop blur, and in-flight loading indicators):
1. **Publish Modal (`showPublishModal`):** Explains that the course will immediately become live to enrolled students in the academy catalog.
2. **Unpublish Modal (`showUnpublishModal`):** Explains that the course will be removed from the public catalog and prevent new enrollments.
3. **Archive Modal (`showArchiveModal`):** Explains that archiving removes the course from active curricula while preserving all historical records.
4. **Restore Modal (`showRestoreModal`):** Explains that restoring reactivates the course into an unpublished state ready for republishing.

---

## 4. Role Authorization & Security Invariants

| Role | Access Admin Review Detail | Approve / Request Changes | Publish / Unpublish / Archive / Restore |
| :--- | :---: | :---: | :---: |
| **SUPER_ADMIN** | YES | YES | YES |
| **ADMIN** | YES | YES | YES |
| **ACADEMIC_MANAGER** | YES | YES | YES |
| **TEACHER** | NO (403) | NO (403) | NO (403) |
| **STUDENT** | NO (403) | NO (403) | NO (403) |

- **Duplicate Submission Protection:** `isSubmittingLifecycle` state flag prevents overlapping clicks or concurrent API calls.
- **Backend Authoritative:** Frontend validation mirrors backend business rules; any tampered client requests are rejected with `400 Bad Request` or `403 Forbidden` by FastAPI.

---

## 5. Trilingual Localization Verification

All dialog titles, bodies, buttons, statuses, tooltips, and feedback messages are fully localized across all three supported academy locales:

| Key | Urdu (`ur` - Nastaliq) | Arabic (`ar` - Naskh) | English (`en` - LTR) |
| :--- | :--- | :--- | :--- |
| `lifecycleHeading` | کورس نظم و اشاعت | إدارة النشر ودورة الحياة | Publishing & Lifecycle Management |
| `publishBtn` | کورس شائع کریں | نشر الدورة | Publish Course |
| `unpublishBtn` | کورس غیر شائع کریں | إلغاء نشر الدورة | Unpublish Course |
| `archiveBtn` | کورس آرکائیو کریں | أرشفة الدورة | Archive Course |
| `restoreBtn` | کورس بحال کریں | استعادة الدورة | Restore Course |
| `publishEligibleNotice` | یہ کورس تعلیمی جائزے میں منظور ہو چکا ہے... | تمت الموافقة الأكاديمية على هذه الدورة... | This course has been approved by academic reviewers... |
| `publishDisabledNotice` | اشاعت کے لیے تعلیمی جائزہ کار کی باقاعدہ منظوری لازمی ہے۔ | يتطلب النشر موافقة المراجعة الأكاديمية أولاً. | Publication requires academic review approval (APPROVED) first. |
| `publishModalTitle` | کورس کی اشاعت کی تصدیق؟ | تأكيد نشر الدورة التدريبية؟ | Confirm Course Publication? |
| `unpublishModalTitle` | کورس غیر شائع کرنے کی تصدیق؟ | تأكيد إلغاء نشر الدورة؟ | Confirm Unpublishing Course? |
| `archiveModalTitle` | کورس آرکائیو کرنے کی تصدیق؟ | تأكيد أرشفة الدورة؟ | Confirm Archiving Course? |
| `restoreModalTitle` | کورس بحال کرنے کی تصدیق؟ | تأكيد استعادة الدورة؟ | Confirm Restoring Course? |

---

## 6. Verification & Test Results

### 6.1 Unit Test Suite (`admin-course-lifecycle.test.mjs`)
Implemented 10 comprehensive unit tests covering all lifecycle business rules:
```bash
node --test "src/components/forms/admin-course-lifecycle.test.mjs"
```
**Results:**
- ✔ 1. Role Authorization — Only SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER can manage lifecycle
- ✔ 2. Publish Eligibility Gate — Course MUST have review_status === APPROVED
- ✔ 3. Approval vs Publishing Separation — Approval does NOT automatically publish
- ✔ 4. Lifecycle Transition API Payload Construction (PATCH /status)
- ✔ 5. Unpublishing Workflow & State Update
- ✔ 6. Archiving Workflow & State Update
- ✔ 7. Restore / Reactivation from Archive
- ✔ 8. Rejection of Publishing Unapproved Courses
- ✔ 9. Duplicate Submission Prevention (In-Flight Locking)
- ✔ 10. Trilingual Localization Completeness (Urdu, Arabic, English)
**Total:** 11 passed, 0 failed.

### 6.2 Full Frontend Regression Suite
```bash
node --test "src/**/*.test.mjs"
```
**Results:** 102 passed, 0 failed across 11 test suites.

### 6.3 Backend Test Suite
```bash
.\venv\Scripts\pytest.exe -v
```
**Results:** 97 passed, 2 skipped (Postgres concurrency on SQLite engine), 0 failed.

### 6.4 Next.js Production Build
```bash
npm run build
```
**Results:**
- TypeScript compilation: 0 errors
- Production routes generated: 108/108 static and dynamic pages
- Zero ESLint / Turbopack errors

---

## 7. Files Modified & Created

1. `frontend/src/app/[locale]/portal/admin/reviews/[courseId]/page.tsx` (Enhanced with lifecycle management UI, audit history card, quick action buttons, and 4 confirmation dialogs)
2. `frontend/src/components/forms/admin-course-lifecycle.test.mjs` (New unit test suite with 10 automated test cases)
3. `docs/stage_6_4_4_4_completion_report.md` (Stage completion documentation)
