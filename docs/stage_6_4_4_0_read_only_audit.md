# Stage 6.4.4.0 — Read-Only Technical Audit
## Admin Course Review & Publishing Workflow

**Date:** 2026-11-19  
**Status:** AUDIT COMPLETE (Strictly Read-Only)  
**Stage:** 6.4.4.0 (Admin Course Review & Publishing Workflow Technical Audit)  
**Project:** Noorul Huda Academy LMS  

---

## 1. Executive Summary

This technical audit performs a rigorous, evidence-based, read-only inspection of the existing architecture, backend APIs, role-based access control (RBAC) rules, frontend components, and automated test coverage for **Stage 6.4.4: Admin Review & Publishing Interface**.

### Key Audit Findings
1. **Backend Review Core is Robust:** The backend workflow APIs (`submit-review`, `review`, and `status`) are already implemented in `backend/app/api/v1/endpoints/lms_admin.py`, with atomic row-level locks (`with_for_update()`), audit logging (`AuditLog`), strict server-side validation (completeness checks, mandatory review feedback), and RBAC role gating.
2. **Major Frontend Gaps:** The frontend currently has **zero** admin review interface. There is no admin review portal, no pending review queue, no course review detail page, no curriculum review inspection view, and no approve/request changes/publish controls in the UI. Furthermore, the teacher portal lacks a "Submit for Review" action button.
3. **API Listing Optimization Needed:** `GET /api/v1/lms/admin/courses` lacks a `review_status` filter parameter and does not return localized course titles, which will complicate rendering an efficient admin pending review queue unless addressed.
4. **Test Status:** Backend review workflows are heavily tested (100% pass on SQLite, 96 passed, 2 concurrency tests safely skipped on PostgreSQL). Frontend has 59 passing tests for teacher curriculum and resource management, but 0 tests for admin review.

---

## 2. Existing APIs and Services Audit

### 2.1 Course Review & Lifecycle Endpoints

| HTTP Method | Endpoint | Implementation Location | Authentication / RBAC Guard | Observed Behavior |
|---|---|---|---|---|
| `POST` | `/api/v1/lms/admin/courses/{id}/submit-review` | `lms_admin.py:663-744` | `require_permission(PermissionEnum.COURSES_SUBMIT_REVIEW)` + Teacher Ownership | Validates completeness (at least 1 localized title, at least 1 module, at least 1 lesson). Enforces atomic transition `DRAFT` or `CHANGES_REQUESTED` → `PENDING_REVIEW`. Locks teacher editing. Logs `COURSE_SUBMITTED_FOR_REVIEW`. |
| `POST` | `/api/v1/lms/admin/courses/{id}/review` | `lms_admin.py:746-822` | `require_permission(PermissionEnum.COURSES_REVIEW)` + Role guard (`SUPER_ADMIN`, `ADMIN`, `ACADEMIC_MANAGER`) | Requires course in `PENDING_REVIEW`. Supports `APPROVE` (sets `review_status="APPROVED"`, records reviewer ID/timestamp, does NOT publish) and `REQUEST_CHANGES` (validates mandatory non-empty feedback string, sets `review_status="CHANGES_REQUESTED"`). Logs audit entries. |
| `PATCH` | `/api/v1/lms/admin/courses/{id}/status` | `lms_admin.py:605-661` | `require_permission(PermissionEnum.COURSES_PUBLISH)` + Role guard (`SUPER_ADMIN`, `ADMIN`, `ACADEMIC_MANAGER`) | Enforces that `body.status == "PUBLISHED"` requires `course.review_status == "APPROVED"` (returns `400 Bad Request` if unapproved). Handles `PUBLISHED`, `UNPUBLISHED`, `ARCHIVED`, `DRAFT`. Logs `COURSE_STATUS_CHANGED`. |
| `GET` | `/api/v1/lms/admin/courses` | `lms_admin.py:457-491` | `require_permission(PermissionEnum.COURSES_READ)` | Lists courses with optional `status` (lifecycle) and `category_id` filters. **GAP:** Lacks `review_status` filter parameter and does not include localized titles. |
| `GET` | `/api/v1/lms/admin/courses/{id}` | `lms_admin.py:493-553` | `require_permission(PermissionEnum.COURSES_READ)` | Returns full course authoring detail: `review_status`, `review_feedback`, `reviewed_by_id`, `reviewed_at`, `translations`, and `modules` with ordered `lessons`. |
| `GET` | `/api/v1/lms/admin/lessons/{id}` | `lms_admin.py:1043-1118` | `require_permission(PermissionEnum.LESSONS_READ)` + Teacher ownership / Admin override | Returns detailed lesson content (`content_ur`, `content_ar`, `content_en`, `video_provider`, `video_id`, `resources`). Enables granular review inspection. |
| `GET` | `/api/v1/admin/audit-logs` | `admin.py:100-130` | `require_role(ADMIN, SUPER_ADMIN, FINANCE_MANAGER)` | Lists global audit logs. **GAP:** `ACADEMIC_MANAGER` is omitted from role guard; lacks `resource_id` query filtering. |

---

## 3. Role and Permission Matrix

The canonical mapping in `backend/app/core/rbac.py` was audited alongside route-level guards:

| Role | `COURSES_READ` | `COURSES_SUBMIT_REVIEW` | `COURSES_REVIEW` | `COURSES_PUBLISH` | Edit When `PENDING_REVIEW` | Edit When `APPROVED` / `PUBLISHED` | Audit Logs Access |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **SUPER_ADMIN** | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Override | ✅ Override | ✅ Full (`/audit-logs`) |
| **ADMIN** | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Override | ✅ Override | ✅ Full (`/audit-logs`) |
| **ACADEMIC_MANAGER** | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Override | ✅ Override | ❌ No (`/audit-logs` excludes role) |
| **TEACHER** | ✅ Own Courses | ✅ Own Courses (`DRAFT`/`CHANGES_REQ`) | ❌ No (`403 Forbidden`) | ❌ No (`403 Forbidden`) | ❌ Locked (`403 Forbidden`) | ❌ Locked (`403 Forbidden`) | ❌ No |
| **STUDENT** | ✅ Published only | ❌ No | ❌ No | ❌ No | ❌ No | ❌ No | ❌ No |

### Key Policy Verifications:
1. **Teacher Isolation:** Teachers cannot approve courses, request changes, or publish courses (`403 Forbidden` returned at both permission and role levels).
2. **Publishing Prerequisite:** Publishing strictly mandates `review_status == "APPROVED"`. Any attempt to publish a course in `DRAFT`, `PENDING_REVIEW`, or `CHANGES_REQUESTED` returns `400 Bad Request`.
3. **Decoupled Approval & Publishing:** Setting `review_status = "APPROVED"` leaves `status = "DRAFT"` and `is_published = False`. Approval is an academic sign-off; publishing is an independent administrative deployment step.

---

## 4. Workflow Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Teacher Creates Course
    
    state "DRAFT (Editable)" as DRAFT
    state "PENDING_REVIEW (Locked)" as PENDING_REVIEW
    state "CHANGES_REQUESTED (Editable)" as CHANGES_REQUESTED
    state "APPROVED (Draft, Locked)" as APPROVED
    state "PUBLISHED (Live, Locked)" as PUBLISHED
    state "UNPUBLISHED (Hidden)" as UNPUBLISHED
    state "ARCHIVED (Retired)" as ARCHIVED

    DRAFT --> PENDING_REVIEW : Teacher: submit-review (Requires titles, modules, lessons)
    
    PENDING_REVIEW --> CHANGES_REQUESTED : Admin/Academic Mgr: review (action=REQUEST_CHANGES + mandatory feedback)
    CHANGES_REQUESTED --> PENDING_REVIEW : Teacher: edits fixes and resubmits
    
    PENDING_REVIEW --> APPROVED : Admin/Academic Mgr: review (action=APPROVE)
    
    APPROVED --> PUBLISHED : Admin/Academic Mgr: status="PUBLISHED"
    
    PUBLISHED --> UNPUBLISHED : Admin/Academic Mgr: status="UNPUBLISHED"
    UNPUBLISHED --> PUBLISHED : Admin/Academic Mgr: status="PUBLISHED"
    
    PUBLISHED --> ARCHIVED : Admin/Academic Mgr: status="ARCHIVED"
    UNPUBLISHED --> ARCHIVED : Admin/Academic Mgr: status="ARCHIVED"
```

---

## 5. Frontend Audit: Existing Components & Gap Analysis

An exhaustive inspection of `frontend/src/app` and `frontend/src/components` reveals:

### 5.1 Existing Portal Routes
- `/[locale]/portal/student/*` — Student learning dashboard, active courses.
- `/[locale]/portal/teacher/*` — Teacher dashboard, course creation form, and course editing (`/[locale]/portal/teacher/courses/[courseId]`).
- **NO Admin Routes Exist:** There is no `/[locale]/portal/admin` or `/[locale]/portal/academic-manager` directory in `frontend/src/app`.

### 5.2 Component Gap Inventory

| Required Admin Review Component | Current Status | Details / Description |
|---|:---:|---|
| **Admin Review Dashboard** | ❌ **MISSING** | Central dashboard showing pending reviews, approved courses, and published statistics. |
| **Pending Review Queue Table** | ❌ **MISSING** | Filterable list displaying courses in `PENDING_REVIEW`, with teacher name, module/lesson count, submission date, and level. |
| **Course Review Detail View** | ❌ **MISSING** | Dedicated layout for reviewing course metadata, trilingual syllabus descriptions, and pricing. |
| **Curriculum Review Tree** | ❌ **MISSING** | Read-only inspection tree of all modules, lessons, ordering, types, and free-preview designations. |
| **Lesson Detail & Video Preview** | ❌ **MISSING** | Modal or drawer to inspect lesson content, markdown text, video provider/ID, and attached resources. |
| **Approve Action Modal / Button** | ❌ **MISSING** | Confirmation dialog invoking `POST /courses/{id}/review` with `{"action": "APPROVE"}`. |
| **Request Changes Form Modal** | ❌ **MISSING** | Dialog with required multiline feedback text area invoking `POST /courses/{id}/review` with `{"action": "REQUEST_CHANGES", "feedback": "..."}`. |
| **Publish / Unpublish / Archive Bar** | ❌ **MISSING** | Action bar for courses with `review_status === "APPROVED"` to toggle `PUBLISHED`, `UNPUBLISHED`, or `ARCHIVED` via `PATCH /courses/{id}/status`. |
| **Review History & Audit Trail** | ❌ **MISSING** | Component displaying timestamped review events, reviewer identity, and past feedback notes. |
| **Teacher "Submit for Review" Button** | ❌ **MISSING** | On the Teacher Course Editor (`/[locale]/portal/teacher/courses/[courseId]`), only a "Save" button exists. There is no trigger to submit the course for review (`POST /courses/{id}/submit-review`). |

---

## 6. Bilingual UI Requirement & Typography

Per Noorul Huda Academy standards:
- **Urdu (`ur`):**
  - Primary font: `font-nastaliq` (`Noto Nastaliq Urdu`), fallback `Gulzar`, `serif`.
  - Direction: `dir="rtl"`.
  - All status badges (`زیرِ جائزہ`, `منظور شدہ`, `تبدیلیاں مطلوب`), action buttons (`منظور فرمائیں`, `ترامیم تجویز کریں`, `شائع کریں`), modal labels, validation alerts, and feedback text areas must be localized.
- **English (`en`):**
  - Primary font: Plus Jakarta Sans / Inter, `sans-serif`.
  - Direction: `dir="ltr"`.
  - Clean operational terminology.
- **Arabic (`ar`):**
  - Direction: `dir="rtl"`.
  - Preserve compatibility across trilingual course data views.

---

## 7. Security and Integrity Findings

| Security Area | Verified Policy | Audit Result |
|---|---|:---:|
| **Cross-Role Encroachment** | Teachers cannot review courses or alter lifecycle statuses | **PASS** — Blocked by both permission checks and explicit `_has_role()` guards. |
| **Self-Review Prevention** | Teachers who are not admins cannot approve their own submissions | **PASS** — Returns `403 Forbidden`. |
| **Unapproved Publication Prevention** | Unapproved courses cannot be published | **PASS** — Server rejects with `400 Bad Request`. |
| **Data Integrity During Review** | Changing review status does not mutate curriculum or pricing | **PASS** — Review endpoint only mutates `review_status`, `review_feedback`, `reviewed_by_id`, `reviewed_at`. |
| **Existing Student Access** | Enrolled student progress and playback sessions are insulated | **PASS** — Review transitions do not touch `enrollments`, `lesson_progress`, or `video_tickets`. |
| **Audit Logging Completeness** | All successful review actions log to `audit_logs` | **PASS** — Verified for submission, changes requested, approval, and publication. |
| **Private Classroom Protection** | Classroom remains unindexed and student-gated | **PASS** — Classroom routes have `noindex`, require authentication / active enrollment. |

---

## 8. Test Coverage Audit

### 8.1 Backend Coverage
- **Passed Tests:** 96 passed in `test_lms_engine.py` + auth/RBAC suites.
- **Review Workflow Tests:**
  - `test_review_submission_completeness_validation` (Suite 31)
  - `test_full_administrative_review_and_approval_workflow` (Suite 32)
  - `test_publishing_unapproved_course_is_strictly_rejected` (Suite 33)
  - `test_super_admin_review_and_publishing_workflow` (Suite 34)
  - `test_academic_manager_approve_and_publish_workflow` (Suite 35)
  - `test_unpublish_and_archive_lifecycle_authorization` (Suite 36)
  - `test_audit_log_records_created_and_unauthorized_prevented` (Suite 37)
- **PostgreSQL Skipped Concurrency Tests:**
  - `test_concurrent_review_transitions_postgres` (Skipped when running on SQLite)
  - `test_concurrent_publishing_transitions_postgres` (Skipped when running on SQLite)

### 8.2 Frontend Coverage
- **Existing Tests:** 59 passing tests across 7 test suites.
- **Coverage for Admin Review:** **0 tests (GAP)**. Frontend test suites currently cover teacher course management, curriculum builder, lesson editor, lesson resources, API client, and redirect security.

---

## 9. Recommended Implementation Plan for Stage 6.4.4

To execute Stage 6.4.4 systematically and maintain architectural integrity, the following staged breakdown is recommended:

```
Stage 6.4.4.1 — Backend API Optimization & Teacher Submission Trigger
  ├── 1. Enhance GET /api/v1/lms/admin/courses with optional `review_status` filter parameter & localized titles
  ├── 2. Add "Submit for Review" button & confirmation modal to Teacher Course Editor
  └── 3. Automated backend tests for query filtering & frontend tests for teacher submission

Stage 6.4.4.2 — Admin Review Dashboard & Pending Queue UI
  ├── 1. Build Admin Review layout & navigation (bilingual Urdu/English)
  ├── 2. Implement Pending Review Queue table with status badges and metrics
  └── 3. Role-based routing protection (SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER)

Stage 6.4.4.3 — Course Review Detail & Curriculum Inspection UI
  ├── 1. Course inspection view: trilingual metadata, syllabus, and pricing
  ├── 2. Read-only Curriculum Tree preview with lesson detail modal
  └── 3. Reviewer action bar: Approve button & Request Changes form with mandatory feedback

Stage 6.4.4.4 — Publishing, Lifecycle Management & Final QA
  ├── 1. Publication controls (Publish, Unpublish, Archive) gated on review_status == APPROVED
  ├── 2. Review history & audit trail display
  ├── 3. Comprehensive bilingual QA, regression verification, and documentation
```

---

## 10. Audit Sign-Off

- **Audit Status:** COMPLETE  
- **Source Code Modified:** NONE (STRICT READ-ONLY)  
- **Migrations Created:** NONE  
- **Dependencies Added:** NONE  
- **Working Tree:** Clean  
