# Stage 6.4.3.4 — Read-Only Technical Audit: Lesson Resource Management

**Project:** Noorul Huda Academy — Custom LMS  
**Stage:** 6.4.3.4 — Lesson Resource Management  
**Audit Date:** 2026-11-19  
**Audit Mode:** STRICT READ-ONLY (No code, test, migration, package, or Git modifications)  

---

## 1. Executive Summary

This technical audit examines the existing backend architecture, file storage subsystem, security gating, and frontend interfaces for **Lesson Resource Management** (file attachments, lecture slides, worksheets, PDFs) in the Noorul Huda Academy LMS.

The backend storage service and authorization matrix are exceptionally robust, featuring streaming uploads, strict MIME/extension allowlists, 50 MB file limits, atomic download counters, path traversal defenses, and row-level audit logging. However, there is a complete absence of a teacher-facing resource management interface in the frontend (upload forms, attachment lists, and deletion controls), along with several backend mutation test gaps (successful upload, size limit verification, and resource deletion unlinking).

---

## 2. Audit Findings: PASS vs. GAP Summary

| Item | Area | Evaluation | Details |
|---|---|---|---|
| **Storage Architecture** | File Storage | **PASS** | Files reside in a dedicated protected directory outside the public web root (`STORAGE_BASE`). |
| **Path Traversal Defense** | File Storage | **PASS** | `resolve_resource_path` validates `abs_path.relative_to(STORAGE_BASE.resolve())` and raises `FileNotFoundError("Path traversal attempt detected.")`. |
| **MIME & Extension Security** | File Storage | **PASS** | Allowlist of 16 document/image MIME types; explicit blocklist of 21 executable/script extensions (`.exe`, `.sh`, `.bat`, `.py`, `.js`, etc.). |
| **Max Upload Size (50 MB)** | File Storage | **PASS** | Enforced during streaming read in `save_resource_file`; partial writes are unlinked and HTTP 422 is raised. |
| **Protected Download Gating** | Backend API | **PASS** | Enforces active, unexpired course enrollment for protected resources; un-enrolled, expired, suspended, and pending students receive HTTP 403. |
| **Free-Preview Attachment Isolation** | Security | **PASS** | Even on public free-preview lessons, protected attachments strictly require active enrollment. |
| **Teacher Ownership on Upload** | Security | **PASS** | `upload_lesson_resource` enforces `_assert_course_edit_access`; unassigned teachers receive HTTP 403. |
| **Teacher Ownership on Delete** | Security | **PASS** | `delete_lesson_resource` enforces `_assert_course_edit_access`; unassigned teachers receive HTTP 403. |
| **Locked Course Protection** | Security | **PASS** | Resource upload and deletion are blocked (HTTP 403) when course is in `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, or `ARCHIVED`. |
| **Resource Metadata Retrieval** | Backend API | **PASS** | `GET /api/v1/lms/admin/lessons/{id}` returns attached resources array without exposing internal filesystem paths. |
| **Student Download Interface** | Frontend | **PASS** | `ResourceList.tsx` exists in the student classroom, displaying file icons, formatted sizes, and download links. |
| **Teacher Resource Upload UI** | Frontend | **GAP** | **Missing**. No file upload dropzone, file picker, title input, or `is_protected` toggle exists in `LessonEditorModal` or `CurriculumBuilder`. |
| **Teacher Resource List & Delete UI** | Frontend | **GAP** | **Missing**. `LessonEditorModal` receives `resources` in lesson detail but does not render the attached files or provide a delete action. |
| **Resource Update Endpoint** | Backend API | **GAP** | No endpoint exists to update resource title or toggle `is_protected` (must delete and re-upload if title or protection flag changes). |
| **Resource Deletion Automated Test** | Testing | **GAP** | `DELETE /api/v1/lms/admin/resources/{resource_id}` exists in code but is not tested in `test_lms_engine.py`. |
| **Successful Upload Automated Test** | Testing | **GAP** | Existing test only verifies rejection of `.exe` files; valid file upload (`.pdf`/`.png`) is not tested via HTTP endpoint. |
| **Lesson Deletion Cascade Cleanup** | File Storage | **GAP** | Deleting a lesson cascades DB records via foreign key, but does not unlink the physical files on disk. |

---

## 3. Backend Resource APIs

### 3.1 Resource Upload Endpoint
- **Route:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`
- **Parameters:**
  - `lesson_id` (path, UUID string)
  - `title` (query, min 1, max 255)
  - `is_protected` (query, boolean, default `True`)
  - `file` (form-data, `UploadFile`)
- **Authorization:** `require_permission(PermissionEnum.LESSONS_MANAGE)` + `_assert_course_edit_access(current_user, course)`.
- **Response:** HTTP 201 Created with `{ "id", "title", "file_type", "file_size_bytes", "is_protected" }`.
- **Audit Logging:** Logs `AuditLog(action="RESOURCE_UPLOADED", resource_type="lesson_resource")`.

### 3.2 Resource Listing Endpoint
- **Admin/Teacher Detail:** `GET /api/v1/lms/admin/lessons/{lesson_id}`
  - Serializes `resources` with `{ "id", "lesson_id", "title", "file_type", "file_size_bytes", "is_protected", "download_count", "created_at" }`.
  - Security check: Internal filesystem paths (`file_path`) are never returned.
- **Student Lesson Detail:** `GET /api/v1/lms/student/lessons/{lesson_id}`
  - Serializes `resources` for enrolled or authorized students.

### 3.3 Resource Deletion Endpoint
- **Route:** `DELETE /api/v1/lms/admin/resources/{resource_id}`
- **Authorization:** `require_permission(PermissionEnum.LESSONS_MANAGE)` + `_assert_course_edit_access(current_user, course)`.
- **Behavior:**
  - Deletes database row (`LessonResource`).
  - Calls `delete_resource_file(file_path)` to unlink file from disk.
  - Logs `AuditLog(action="RESOURCE_DELETED", resource_type="lesson_resource")`.
- **Response:** HTTP 204 No Content.

### 3.4 Protected Download Endpoint
- **Route:** `GET /api/v1/lms/student/resources/{resource_id}/download`
- **Authorization:**
  - Public resources (`is_protected=False`): Accessible to visitors on published free-preview lessons.
  - Protected resources (`is_protected=True`): Requires either:
    1. Authorized staff (Super Admin, Admin, Academic Manager, or assigned Instructor).
    2. Active, unexpired student enrollment (`Enrollment.status == 'ACTIVE'` and `now <= expires_at`).
- **Response:** `StreamingResponse` using `stream_file(abs_path)` in 64 KB chunks.
- **Headers:** `Content-Disposition: attachment; filename="{safe_filename}"`, `X-Content-Type-Options: nosniff`.
- **Side Effects:** Atomically increments `resource.download_count` and records `AuditLog(action="RESOURCE_DOWNLOADED")`.

---

## 4. File Storage and Security

### 4.1 Storage Location & Separation
- Base path: `backend/storage/protected/courses/{course_id}/`.
- Directory is strictly separated from static assets and is never served directly by any web server or static route.
- Filename format: `{unique_hex_8}_{safe_filename}` (e.g. `a1b2c3d4_Lecture_Notes.pdf`).
- Name sanitization: Stem sanitized via `[^a-zA-Z0-9_.\-] -> _`, truncated to 100 characters.

### 4.2 MIME Type & Extension Allowlist
- **Allowed MIME Types (`ALLOWED_MIME_TYPES`):**
  - Documents: `application/pdf`, `text/plain`, `text/html`, Word (`.doc`, `.docx`), Excel (`.xls`, `.xlsx`), PowerPoint (`.ppt`, `.pptx`).
  - Archives: `application/zip`, `application/x-zip-compressed`.
  - Images: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/svg+xml`.
- **Explicit Blocklist (`BLOCKED_EXTENSIONS`):**
  - Rejects `.exe`, `.sh`, `.bat`, `.cmd`, `.ps1`, `.py`, `.rb`, `.php`, `.js`, `.ts`, `.jar`, `.class`, `.dll`, `.so`, `.dylib`, `.bin`, `.msi`, `.dmg`, `.apk`, `.deb`, `.rpm`.

### 4.3 Upload Size Enforcement
- Maximum size: `50 * 1024 * 1024` bytes (50 MB).
- Implemented as a streaming check: if cumulative bytes exceed 50 MB, writing aborts, the partial file is unlinked immediately, and HTTP 422 is raised.

### 4.4 Path Traversal Defense
- `resolve_resource_path` resolves canonical paths:
  ```python
  abs_path = (STORAGE_BASE / relative_path).resolve()
  abs_path.relative_to(STORAGE_BASE.resolve())  # Raises ValueError if escaped
  ```
- Any relative path containing `../` or attempting to escape `STORAGE_BASE` triggers `FileNotFoundError("Path traversal attempt detected.")`.

### 4.5 Disk Cleanup
- `delete_lesson_resource`: Explicitly calls `abs_path.unlink(missing_ok=True)`.
- **Gap Identified:** When a parent `Lesson` or `Module` is deleted, SQLAlchemy cascades deletion to `lesson_resources` in the database, but physical files on disk are not automatically unlinked.

---

## 5. Frontend Resource Management Status

### 5.1 Existing Components
1. **`ResourceList.tsx` (`frontend/src/components/classroom/ResourceList.tsx`):**
   - Implemented for students.
   - Formats file size (`MB` / `KB`), shows file icons (`FileText`, `FileArchive`, `FileImage`, `File`), and provides download links to `/api/v1/lms/student/resources/{id}/download`.
2. **`LessonEditorModal.tsx` (`frontend/src/components/curriculum/LessonEditorModal.tsx`):**
   - TypeScript interface `LessonDetail` includes `resources: Array<{ id, title, file_type, file_size_bytes, is_protected }>`.
   - In `RESOURCE_ONLY` mode, displays an informational notice: *"Attached Resource Management (Stage 6.4.3.4)"*.

### 5.2 Confirmed Frontend Gaps
1. **No Attached Resources List in Lesson Editor:**
   - Teachers cannot view the files currently attached to a lesson.
2. **No File Upload Component:**
   - No drag-and-drop dropzone or file picker.
   - No title input for the resource.
   - No `is_protected` checkbox.
   - No upload progress indicator or loading state.
3. **No Resource Delete Action:**
   - Teachers cannot remove an attached file from a lesson.
4. **No Direct Teacher Download/Preview:**
   - Teachers cannot click to verify the uploaded file.
5. **No Resource Management in VIDEO / TEXT / HYBRID lessons:**
   - Teachers frequently need to attach supplementary PDF handouts or worksheets to video and text lessons; the resource section should be accessible across all lesson types in edit mode.

---

## 6. Course and Lesson Security Verification

1. **Teacher Course Boundaries:**
   - Verified in `_assert_course_edit_access`: Teachers can upload and delete resources only on courses where `course.instructor_id == current_user.id`.
   - Any attempt by an unassigned teacher returns HTTP 403 Forbidden.
2. **Locked Course Enforcement:**
   - When course status is `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, or `ARCHIVED`:
     - Backend rejects `POST .../resources` and `DELETE .../resources/{id}` with HTTP 403 Forbidden.
     - Frontend must disable upload and delete actions when `!isEditable`.
3. **Student Download Protection:**
   - Verified across 11 test scenarios in `test_protected_resource_download_authorization_matrix`.
   - Active, unexpired enrollment is mandatory for protected files.
   - Public attachments on published free-preview lessons download without authentication.

---

## 7. Testing Audit: Existing vs. Missing Tests

### 7.1 Existing Passing Tests
- `test_protected_resource_download_gating` (Unenrolled student 403 check).
- `test_malicious_file_upload_rejection` (Dangerous `.exe` upload 422 check).
- `test_protected_resource_download_authorization_matrix` (11 scenarios covering anonymous, enrolled, expired, suspended, pending, admin, academic manager, assigned teacher, unassigned teacher, finance manager).
- `test_get_admin_lesson_detail` (Verifies attached resources are serialized in lesson detail response).

### 7.2 Missing Backend Tests
1. **Successful File Upload:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources` with valid `.pdf` or `.png`, verifying 201 Created and `AuditLog`.
2. **File Size Limit (>50 MB):** Verifying streaming rejection and HTTP 422.
3. **Upload on Locked Course:** Verifying HTTP 403 Forbidden when course status is not editable.
4. **Upload by Unauthorized Teacher:** Verifying HTTP 403 Forbidden when instructor does not own course.
5. **Resource Deletion Endpoint:** `DELETE /api/v1/lms/admin/resources/{resource_id}` verifying 204 No Content and disk file unlinking.
6. **Delete on Locked Course:** Verifying HTTP 403 Forbidden.
7. **Delete by Unauthorized Teacher:** Verifying HTTP 403 Forbidden.

### 7.3 Missing Frontend Tests
1. File size validation (> 50 MB client-side rejection).
2. File extension validation (blocking `.exe`, `.sh`, `.bat`).
3. Upload payload construction (`FormData`, query params `title` and `is_protected`).
4. Resource deletion confirmation dialog and API invocation.
5. Locked-course read-only behavior for resource attachments.
6. Trilingual localized labels and file size formatters.

---

## 8. Recommended Implementation Sequence for Stage 6.4.3.4

When Stage 6.4.3.4 implementation is approved, execute in the following structured sequence:

1. **Step 1: Backend Test & Hardening Suite**
   - Add backend pytest tests for:
     - Valid file upload (`.pdf`, `.png`) via `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`.
     - 50 MB size limit rejection.
     - Resource deletion via `DELETE /api/v1/lms/admin/resources/{resource_id}` with file unlinking verification.
     - Teacher ownership and locked-course access restrictions on upload and delete.

2. **Step 2: Frontend Resource Management UI (`LessonResourceList.tsx` / `LessonEditorModal.tsx`)**
   - Integrate a dedicated **Attached Resources (تعلیمی وسائل و فائلز)** section in `LessonEditorModal.tsx`.
   - Render existing attached resources with file icon, title, formatted size (`MB`/`KB`), protected badge, and download link.
   - Implement an **Upload Resource** drawer/form:
     - File input with drag-and-drop support.
     - Title field (auto-populating from filename).
     - `is_protected` checkbox (default: `True`).
     - Client-side pre-validation: rejects files > 50 MB and blocked extensions (`.exe`, `.sh`, etc.) before making network request.
     - In-flight upload spinner and error handling.
   - Implement **Delete Resource**:
     - Confirmation modal before calling `DELETE /api/v1/lms/admin/resources/{resource_id}`.
     - Refresh resource list upon deletion.
   - Enforce `!isEditable` read-only mode (upload form hidden, delete button disabled).

3. **Step 3: Frontend Unit Tests**
   - Create `frontend/src/components/curriculum/lesson-resources.test.mjs` verifying file validation, upload payload construction, deletion confirmations, and localized states.

4. **Step 4: End-to-End Verification**
   - Run complete frontend test suite (`node --test`).
   - Run backend test suite (`pytest -q`).
   - Run Next.js production build (`npm run build`).

---

## 9. Final Read-Only Verification Addendum

**Audit Mode:** STRICT READ-ONLY EVIDENCE-BASED AUDIT  
**Verification Date:** 2026-11-19  
**Execution Status:** Graphical Browser Verification: **NOT VERIFIED** (Static code analysis & pytest test suite inspection)

---

### 9.1 Exact API Inventory: Lesson Resource Endpoints

| HTTP Method | Route | Purpose | Authentication | Authorization / Permissions | Implementation Location |
|---|---|---|---|---|---|
| `POST` | `/api/v1/lms/admin/lessons/{lesson_id}/resources` | Upload file attachment to protected storage; create `LessonResource` record. | Required (Bearer token / cookie) | `PermissionEnum.LESSONS_MANAGE` + `_assert_course_edit_access(user, course)` | `backend/app/api/v1/endpoints/lms_admin.py:1199` |
| `GET` | `/api/v1/lms/admin/lessons/{lesson_id}` | Authoring lesson detail; serializes lesson metadata & attached resources array (hiding physical paths). | Required (Bearer token / cookie) | `PermissionEnum.LESSONS_MANAGE` + `_assert_course_lesson_read_access(user, course)` | `backend/app/api/v1/endpoints/lms_admin.py:1027` |
| `GET` | `/api/v1/lms/student/lessons/{lesson_id}` | Student lesson detail; serializes lesson data & attached resources metadata for enrolled/preview users. | Optional (Bearer token / cookie) | Handled by `verify_lesson_access(lesson_id, user, db)` | `backend/app/api/v1/endpoints/lms_student.py:270` |
| `DELETE` | `/api/v1/lms/admin/resources/{resource_id}` | Delete `LessonResource` DB row, log audit, and physically unlink file from storage. | Required (Bearer token / cookie) | `PermissionEnum.LESSONS_MANAGE` + `_assert_course_edit_access(user, course)` | `backend/app/api/v1/endpoints/lms_admin.py:1248` |
| `GET` | `/api/v1/lms/student/resources/{resource_id}/download` | Stream protected/public file in 64 KB chunks with `Content-Disposition` & `nosniff`. Increments download count. | Optional (Bearer token / cookie) | Gated: `verify_lesson_access` + `is_protected` gating (enrolled active or authorized staff) | `backend/app/api/v1/endpoints/lms_student.py:595` |
| **`PUT/PATCH`** | `/api/v1/lms/admin/resources/{resource_id}` | **NONE — GAP**. No endpoint exists to edit resource title or update `is_protected` status. | N/A | N/A | **MISSING** |

---

### 9.2 Authorization Verification by Operation

1. **Upload Authorization (`POST .../resources`):**
   - Requires valid session authenticated user with `PermissionEnum.LESSONS_MANAGE`.
   - Passes `course` through `_assert_course_edit_access`:
     - Teachers are strictly verified against `course.instructor_id == user.id`.
     - Teachers are rejected if `course.status != "DRAFT"` or `review_status not in ("DRAFT", "CHANGES_REQUESTED")`.
     - Admins, Super Admins, and Academic Managers bypass instructor and lifecycle checks.
2. **Authoring Listing Authorization (`GET .../lessons/{id}`):**
   - Requires `PermissionEnum.LESSONS_MANAGE`.
   - Passes `course` through `_assert_course_lesson_read_access`:
     - Teachers are restricted to courses where `course.instructor_id == user.id`.
     - Super Admins, Admins, Academic Managers, and Content Managers have global read access.
3. **Student Listing Authorization (`GET .../student/lessons/{id}`):**
   - Handled via `verify_lesson_access`:
     - Conceals unpublished courses (`course.status != "PUBLISHED"`) and unpublished lessons with HTTP 404 for non-staff.
     - Allows free-preview lessons to be listed anonymously or for students without enrollment.
4. **Update Authorization:**
   - **GAP**: No update endpoint exists. Modifying title or protection requires deleting and re-uploading the file.
5. **Delete Authorization (`DELETE .../resources/{id}`):**
   - Requires `PermissionEnum.LESSONS_MANAGE`.
   - Resolves resource -> lesson -> module -> course and enforces `_assert_course_edit_access`.
   - Only assigned teachers on `DRAFT` courses (or Admins/Academic Managers) can execute deletion.
6. **Download Authorization (`GET .../student/resources/{id}/download`):**
   - Evaluated in two distinct stages:
     - Stage 1 (`verify_lesson_access`): Hides drafts/unpublished content with 404 for non-staff.
     - Stage 2 (`is_protected` evaluation):
       - If `is_protected == False`: Accessible if user/visitor has access to lesson (enrolled or published free preview).
       - If `is_protected == True`: Requires `is_staff == True` OR active, unexpired enrollment (`status == "ACTIVE"`, `now_utc <= expires_at`).

---

### 9.3 Role Permission Matrix

Defined in [`backend/app/core/rbac.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/core/rbac.py#L57-L128):

| Permission / Capability | `SUPER_ADMIN` | `ADMIN` | `ACADEMIC_MANAGER` | `TEACHER` |
|---|:---:|:---:|:---:|:---:|
| `PermissionEnum.LESSONS_MANAGE` | **YES** | **YES** | **YES** | **YES** |
| `PermissionEnum.LESSONS_READ` | **YES** | **YES** | **YES** | **YES** |
| `PermissionEnum.COURSES_READ` | **YES** | **YES** | **YES** | **YES** |
| `PermissionEnum.COURSES_CREATE` | **YES** | **YES** | **YES** | NO |
| `PermissionEnum.COURSES_CREATE_DRAFT` | **YES** | **YES** | **YES** | **YES** |
| `PermissionEnum.COURSES_UPDATE` | **YES** | **YES** | **YES** | NO |
| `PermissionEnum.COURSES_DELETE` | **YES** | **YES** | NO | NO |
| `PermissionEnum.COURSES_REVIEW` | **YES** | **YES** | **YES** | NO |
| `PermissionEnum.COURSES_PUBLISH` | **YES** | **YES** | **YES** | NO |
| `PermissionEnum.ENROLLMENT_READ` | **YES** | **YES** | **YES** | NO |
| **Bypasses Instructor Assignment** | **YES** | **YES** | **YES** | NO (Own courses only) |
| **Mutates Locked Courses (`!DRAFT`)** | **YES** | **YES** | **YES** | NO (Rejected with 403) |
| **Bypasses Student Enrollment on Download** | **YES** | **YES** | **YES** | YES (Own courses only) |

---

### 9.4 Free-Preview Attachment Isolation Verification

**Question:** Can a free-preview lesson expose a protected attachment to a visitor without enrollment?  
**Evaluation:** **STRICT PASS (Guaranteed by Backend Architecture and Verified by Test)**

- **Backend Enforcement (`backend/app/api/v1/endpoints/lms_student.py:617-653`):**
  When an un-enrolled visitor requests `/api/v1/lms/student/resources/{resource_id}/download` on a free-preview lesson:
  1. `verify_lesson_access` acknowledges `lesson.is_free_preview == True` and returns `(lesson, course, enrollment=None)`.
  2. The endpoint checks `if resource.is_protected:`.
  3. Since the visitor is not staff (`is_staff = False`), it checks `if not enrollment:`.
  4. It immediately raises:
     ```python
     raise HTTPException(
         status_code=status.HTTP_403_FORBIDDEN,
         detail="Active course enrollment required to download protected resources.",
     )
     ```
  5. The streaming response is never initialized, and no bytes are transferred.
- **Executed Test Evidence:**
  Directly executed in [`backend/tests/test_lms_engine.py:2313-2316`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/tests/test_lms_engine.py#L2313-L2316) (`test_protected_resource_download_authorization_matrix`, Scenario 1):
  ```python
  r_anon_prot = await client.get(f"/api/v1/lms/student/resources/{prot_res.id}/download")
  assert r_anon_prot.status_code == 403
  assert "active course enrollment required" in r_anon_prot.json()["detail"].lower()
  ```

---

### 9.5 Teacher Cross-Course & Locked-Course Mutation Verification

1. **Cross-Course Isolation:**
   - Both `upload_lesson_resource` and `delete_lesson_resource` call `_assert_course_edit_access(current_user, course)`.
   - For `RoleEnum.TEACHER`:
     ```python
     if course.instructor_id != user.id:
         raise HTTPException(
             status_code=status.HTTP_403_FORBIDDEN,
             detail="Teachers can only manage their own assigned courses.",
         )
     ```
   - Verified: A teacher cannot upload or delete resources belonging to another teacher's course.
2. **Locked-Course Isolation:**
   - For `RoleEnum.TEACHER`:
     ```python
     if course.status != "DRAFT":
         raise HTTPException(
             status_code=status.HTTP_403_FORBIDDEN,
             detail=f"Teachers cannot edit courses in '{course.status}' status. Course must be in 'DRAFT' status.",
         )
     if course.review_status not in ("DRAFT", "CHANGES_REQUESTED"):
         raise HTTPException(
             status_code=status.HTTP_403_FORBIDDEN,
             detail=f"Teachers cannot edit courses in review status '{course.review_status}'. Must be 'DRAFT' or 'CHANGES_REQUESTED'.",
         )
     ```
   - Verified: When a course is in `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, or `ARCHIVED`, teachers receive HTTP 403 on resource mutations.

---

### 9.6 Physical File Deletion and Disk Cleanup

1. **Individual Resource Deletion (`DELETE /api/v1/lms/admin/resources/{resource_id}`):**
   - In `lms_admin.py:1268-1278`:
     1. Fetches `file_path = resource.file_path`.
     2. Deletes row: `await db.delete(resource)` and commits: `await db.commit()`.
     3. Unlinks file: `delete_resource_file(file_path)` invokes `abs_path.unlink(missing_ok=True)`.
   - **Verification:** Physical file deletion is confirmed via static inspection.
2. **Cascade Deletion Gap (`DELETE /api/v1/lms/admin/lessons/{lesson_id}`):**
   - When a lesson is deleted, SQLAlchemy DB cascades remove `LessonResource` table rows, but `delete_resource_file` is NOT called on the physical files. Files remain orphaned on disk.

---

### 9.7 Test Mapping: Executed Tests vs. Static Inspection Only

| Requirement / Scenario | Actual Test Status | Evidence / Location |
|---|---|---|
| **Student Download Without Enrollment** | **EXECUTED TEST** | `test_protected_resource_download_gating` (lines 436–468) & `test_protected_resource_download_authorization_matrix` (Scenario 1). |
| **Free-Preview Attachment Isolation** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenario 1 & 2, lines 2313–2322). |
| **Enrolled Student Download (Active/Expired/Suspended/Pending)** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenarios 3, 4, 5, 6, lines 2323–2354). |
| **Admin & Academic Manager Download Access** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenarios 7 & 8, lines 2355–2370). |
| **Teacher Assigned Download Access** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenario 9, lines 2372–2383). |
| **Teacher Unassigned Download Rejection** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenario 10, lines 2384–2392). |
| **Staff Without LESSONS_MANAGE Download Rejection** | **EXECUTED TEST** | `test_protected_resource_download_authorization_matrix` (Scenario 11, lines 2393–2401). |
| **Malicious File Rejection (`.exe`)** | **EXECUTED TEST** | `test_malicious_file_upload_rejection` (lines 474–500). |
| **Admin Lesson Authoring Detail Resources Serialization** | **EXECUTED TEST** | `test_get_admin_lesson_detail` (lines 3810–3844). |
| **Successful PDF Upload** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Valid `.pdf` upload via `POST .../resources` not tested in pytest. |
| **Successful Allowed-Image Upload (`.png`, `.jpg`)** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Valid image upload not tested in pytest. |
| **Maximum Upload Size (> 50 MB Rejection)** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Streaming 422 size rejection not tested in pytest. |
| **Unauthorized Upload (Anonymous or No Permission)** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Anonymous attempt to upload not tested explicitly on resource endpoint. |
| **Teacher Cross-Course Upload Rejection** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Calling `POST .../resources` with unassigned teacher token not tested. |
| **Teacher Cross-Course Delete Rejection** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Calling `DELETE .../resources/{id}` with unassigned teacher token not tested. |
| **Locked-Course Upload & Delete Rejection** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Mutating resources on locked course not tested. |
| **Resource Deletion & Disk File Unlink Verification** | **STATIC INSPECTION ONLY** | **MISSING TEST**. `DELETE .../resources/{id}` returning 204 and unlinking disk file not tested. |
| **Admin & Academic Manager Upload Authorization** | **PARTIAL** | Executed in `test_malicious_file_upload_rejection` (passed auth, failed MIME). Valid upload not tested. |
| **Admin & Academic Manager Delete Authorization** | **STATIC INSPECTION ONLY** | **MISSING TEST**. Deletion by Admin/Academic Manager not tested in pytest. |

---

### 9.8 Required Missing-Test Assessment

The following 10 automated backend tests must be implemented in `backend/tests/test_lms_engine.py` during Stage 6.4.3.4 Step 1:

1. **Successful PDF Upload:**
   - **Endpoint:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources?title=Syllabus&is_protected=true`
   - **Expected Behavior:** HTTP 201 Created; response contains `{ id, title, file_type, file_size_bytes, is_protected }`; physical file created on disk under `STORAGE_BASE/{course_id}/`; `AuditLog(action="RESOURCE_UPLOADED")` created.
2. **Successful Allowed-Image Upload:**
   - **Endpoint:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources?title=Diagram&is_protected=false`
   - **Expected Behavior:** HTTP 201 Created with `file_type="image/png"`; `is_protected=False`.
3. **Maximum Upload Size & Oversized-File Rejection (>50 MB):**
   - **Endpoint:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`
   - **Expected Behavior:** Uploading stream exceeding `MAX_FILE_SIZE_BYTES` raises HTTP 422 with `"exceeds maximum allowed size"`; partial file on disk is immediately unlinked.
4. **Unauthorized Upload (No Auth & Lacking Permission):**
   - **Endpoint:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`
   - **Expected Behavior:** Anonymous returns HTTP 401 Unauthorized; Student role returns HTTP 403 Forbidden (`LESSONS_MANAGE` missing).
5. **Teacher Cross-Course Upload Rejection:**
   - **Endpoint:** `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`
   - **Expected Behavior:** Teacher authenticated but not assigned to course returns HTTP 403 Forbidden (`"Teachers can only manage their own assigned courses"`).
6. **Teacher Cross-Course Delete Rejection:**
   - **Endpoint:** `DELETE /api/v1/lms/admin/resources/{resource_id}`
   - **Expected Behavior:** Teacher authenticated but not assigned to course returns HTTP 403 Forbidden.
7. **Locked-Course Resource Upload & Delete Rejection:**
   - **Endpoint:** `POST .../resources` and `DELETE .../resources/{id}`
   - **Expected Behavior:** When course status is `PENDING_REVIEW` or `PUBLISHED`, teacher receives HTTP 403 Forbidden (`"Teachers cannot edit courses in ... status"`).
8. **Resource Deletion & Physical Disk Cleanup:**
   - **Endpoint:** `DELETE /api/v1/lms/admin/resources/{resource_id}`
   - **Expected Behavior:** HTTP 204 No Content; database row deleted; physical file on disk unlinked (`abs_path.is_file() == False`); `AuditLog(action="RESOURCE_DELETED")` created.
9. **Admin & Academic Manager Authorization:**
   - **Endpoint:** `POST .../resources` and `DELETE .../resources/{id}`
   - **Expected Behavior:** Admin and Academic Manager succeed on any course regardless of instructor assignment.
10. **Student Download Without Enrollment (Regression Safety):**
    - **Endpoint:** `GET /api/v1/lms/student/resources/{resource_id}/download`
    - **Expected Behavior:** Re-verified to ensure existing 403 gating remains intact.

---

### 9.9 Remaining Security Concerns

1. **Storage Leak on Lesson Deletion:**
   When a lesson is deleted via `DELETE /api/v1/lms/admin/lessons/{lesson_id}`, database foreign keys cascade delete `LessonResource` rows, but physical files remain on disk. Recommend adding an explicit cleanup loop in `delete_lesson` to call `delete_resource_file(r.file_path)` for all child resources.
2. **Missing Update Endpoint:**
   Because there is no `PUT /resources/{id}`, teachers cannot edit a title typo or change `is_protected` without re-uploading the entire file (up to 50 MB).
3. **Client-Side File Pre-validation:**
   The frontend must enforce size (<50 MB) and extension allowlist pre-validation before initiating file transmission to avoid wasting student/teacher bandwidth and server I/O.
4. **Physical Path Concealment:**
   All APIs (`GET /lessons/{id}`, `POST /resources`) must strictly continue omitting `file_path` from JSON responses.

