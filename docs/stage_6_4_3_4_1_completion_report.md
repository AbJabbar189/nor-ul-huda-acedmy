# Stage 6.4.3.4.1 Completion Report — Backend Resource Management Hardening

**Project:** Noorul Huda Academy — Custom LMS  
**Stage:** 6.4.3.4.1 — Backend Resource Management Hardening  
**Date:** 2026-11-19  
**Status:** COMPLETED & VERIFIED  

---

## 1. Executive Summary

In Stage 6.4.3.4.1, the backend resource management subsystem of the Noorul Huda Academy LMS was hardened in accordance with the findings of the Stage 6.4.3.4 Technical Audit and Addendum.

Key accomplishments:
1. **Implemented `PATCH /api/v1/lms/admin/resources/{resource_id}`** for in-place title and `is_protected` status updates without re-uploading files.
2. **Resolved Storage Leak on Lesson Deletion**: `DELETE /api/v1/lms/admin/lessons/{lesson_id}` now safely collects all child resource storage references prior to database cascade deletion, commits the database transaction first, and cleans up all physical files on disk afterward.
3. **Hardened Filesystem Safety & Error Handling**: `delete_resource_file` safely catches unexpected filesystem exceptions, logs warnings without leaking internal absolute filesystem paths, and prevents any path traversal outside `STORAGE_BASE`.
4. **Comprehensive Automated Test Coverage**: Added 5 new end-to-end test suites (tests 47–51 in `test_lms_engine.py`) verifying upload, deletion, lesson cascade cleanup, failure paths, and resource update permissions.
5. **Zero Schema Migrations**: All operations use existing database columns on `LessonResource`.

---

## 2. APIs Added & Modified

### 2.1 Added: `PATCH /api/v1/lms/admin/resources/{resource_id}`
- **Purpose:** Update the metadata of an existing lesson resource without modifying its stored file.
- **Payload Schema (`ResourceUpdateRequest`):**
  ```python
  class ResourceUpdateRequest(BaseModel):
      title: Optional[str] = Field(None, min_length=1, max_length=255)
      is_protected: Optional[bool] = None
  ```
- **Validation:**
  - Non-empty, non-whitespace title validation via `@field_validator("title")` (rejects empty/spaces with HTTP 422).
  - Empty payload `{}` rejected with HTTP 400 Bad Request.
  - Strict field allowlist: only `title` and `is_protected` can be modified. Attempts to inject `file_path`, `file_type`, `file_size_bytes`, or `lesson_id` are ignored and discarded.
- **Authorization:** Requires `PermissionEnum.LESSONS_MANAGE`. Verified via `_assert_course_edit_access`:
  - Teachers can edit resources only on their own assigned courses in `DRAFT` status with review status `DRAFT` or `CHANGES_REQUESTED`.
  - Locked courses (`PENDING_REVIEW`, `PUBLISHED`, etc.) reject teacher mutations with HTTP 403 Forbidden.
  - Super Admin, Admin, and Academic Manager roles have management access according to RBAC.
- **Audit Logging:** Emits `AuditLog(action="RESOURCE_UPDATED", resource_type="lesson_resource", ...)`.
- **Response:** HTTP 200 OK with updated metadata:
  ```json
  {
    "id": "uuid",
    "lesson_id": "uuid",
    "title": "Updated Lecture Handout",
    "file_type": "application/pdf",
    "file_size_bytes": 1024,
    "is_protected": false,
    "download_count": 0,
    "updated_fields": ["is_protected", "title"]
  }
  ```

### 2.2 Modified: `DELETE /api/v1/lms/admin/lessons/{lesson_id}`
- **Storage Leak Fix:**
  - Before cascade deletion: queries `select(LessonResource.file_path).where(LessonResource.lesson_id == lesson_id)`.
  - Database deletion and audit logging occur first: `await db.delete(lesson); await db.commit()`.
  - Physical file cleanup occurs after successful transaction commit: iterates over `resource_file_paths` and unlinks each file via `delete_resource_file`.
  - AuditLog payload records `resource_count` for auditing.

### 2.3 Hardened: `delete_resource_file` in `storage_service.py`
- Updated signature: `delete_resource_file(relative_path: str) -> bool`.
- Catches `FileNotFoundError` (returns `False`), unexpected `Exception` (logs warning with basename only, returns `False`), and returns `True` upon successful unlinking.
- Private server paths are never leaked in log output or exception messages.

---

## 3. Security Hardening Summary

| Protection Area | Enforcement Mechanism | Verification Status |
|---|---|:---:|
| **Teacher Course Boundaries** | `_assert_course_edit_access` validates `course.instructor_id == current_user.id`. | **PASS (HTTP 403)** |
| **Locked Course Mutation Block** | Rejects mutations if `course.status != 'DRAFT'` or review status is locked. | **PASS (HTTP 403)** |
| **Protected Download Gating** | Active, unexpired student enrollment strictly required for `is_protected=True`. | **PASS (HTTP 403)** |
| **Free-Preview Attachment Isolation** | Protected attachments cannot be downloaded by visitors on free-preview lessons. | **PASS (HTTP 403)** |
| **Path Traversal Defense** | `resolve_resource_path` enforces `.relative_to(STORAGE_BASE.resolve())`. | **PASS** |
| **Max Upload Size (50 MB)** | Streaming byte counter unlinks partial write and aborts with HTTP 422 if > 50 MB. | **PASS (HTTP 422)** |
| **Dangerous Extension Blocklist** | Explicitly rejects 21 script/binary extensions (`.exe`, `.sh`, `.bat`, `.py`, etc.). | **PASS (HTTP 422)** |
| **Immutable File Attributes on PATCH** | `file_path`, `file_type`, `file_size_bytes`, `lesson_id` cannot be modified via PATCH. | **PASS** |

---

## 4. Tests Added & Execution Results

### 4.1 New Backend Tests Added (`backend/tests/test_lms_engine.py`)

1. **`test_resource_upload_comprehensive_matrix` (Test 47):**
   - Anonymous upload -> 401 Unauthorized.
   - Student upload -> 403 Forbidden.
   - Teacher cross-course upload -> 403 Forbidden (`"Teachers can only manage their own assigned courses"`).
   - Assigned teacher PDF upload -> 201 Created with disk file and AuditLog created.
   - Allowed-image upload (PNG) -> 201 Created with `file_type="image/png"`.
   - Admin upload on any course -> 201 Created.
   - Academic Manager upload on any course -> 201 Created.
   - Upload exceeding size limit (> 50 MB) -> 422 Unprocessable Content with partial file cleaned up from disk.
2. **`test_resource_deletion_and_disk_cleanup` (Test 48):**
   - Anonymous deletion -> 401 Unauthorized.
   - Student deletion -> 403 Forbidden.
   - Teacher cross-course deletion -> 403 Forbidden.
   - Locked course deletion -> 403 Forbidden (`"Course must be in 'DRAFT' status"`).
   - Assigned teacher deletion -> 204 No Content, DB record removed, disk file unlinked, AuditLog created.
   - Repeated deletion -> 404 Not Found.
   - Admin and Academic Manager deletion -> 204 No Content and disk file unlinking.
3. **`test_lesson_deletion_cascades_and_cleans_physical_files` (Test 49):**
   - Lesson with multiple attached resources deleted -> 204 No Content.
   - Database cascade removes lesson and resources.
   - Physical files on disk are verified completely removed.
   - AuditLog records `action="LESSON_DELETED", payload="...resource_count=2"`.
4. **`test_lesson_deletion_filesystem_cleanup_error_handling_safety` (Test 50):**
   - Simulates filesystem I/O permission error during unlinking.
   - Confirms database transaction commits cleanly without throwing 500 error.
5. **`test_resource_patch_update_api` (Test 51):**
   - Anonymous patch -> 401.
   - Student patch -> 403.
   - Empty/whitespace title -> 422.
   - Empty body -> 400.
   - Teacher cross-course patch -> 403.
   - Teacher locked-course patch -> 403.
   - Assigned teacher patch -> 200 OK, title and `is_protected` updated, AuditLog created.
   - Admin and Academic Manager patch -> 200 OK.
   - Attempt to modify `file_path`, `file_type`, `file_size_bytes`, `lesson_id` -> ignored, original values preserved.

### 4.2 Test Suite Execution Results

- **Backend Pytest (`.\venv\Scripts\pytest.exe -q`):**
  - **96 passed, 2 skipped** (in 28.43s).
  - Skipped: 2 PostgreSQL concurrency tests (`test_postgres_concurrency.py`) which skip by design when `POSTGRES_TEST_URL` is unset.
  - Zero failures, zero regressions.
- **Frontend Test Suite (`node --test "src/**/*.test.mjs"`):**
  - **45 passed, 0 failed, 0 skipped** across all 6 suites (in 692ms).
- **Frontend Production Build (`npm run build`):**
  - **96/96 routes compiled cleanly** with zero TypeScript or Turbopack errors.

---

## 5. Migration Status

**No database migrations required.**  
The `LessonResource` table in `app/models/curriculum.py` already includes all required columns (`title`, `is_protected`, `file_path`, `file_type`, `file_size_bytes`, `download_count`, `created_at`). The `PATCH` endpoint updates only `title` and `is_protected`.

---

## 6. Remaining Scope (Stage 6.4.3.4.2 Frontend UI)

Per strict instructions, no frontend UI was implemented in Stage 6.4.3.4.1.

When Stage 6.4.3.4.2 is approved:
1. Create frontend `LessonResourceSection` component inside `LessonEditorModal.tsx`.
2. Add attachment list with file icons, formatted file sizes, and download links.
3. Add drag-and-drop file upload drawer with client-side pre-validation (rejecting files > 50 MB and blocked extensions).
4. Add resource deletion confirmation dialog.
5. Add resource editing (title / `is_protected` toggle) calling `PATCH /api/v1/lms/admin/resources/{id}`.
6. Enforce `!isEditable` read-only mode for locked courses.
7. Localize all strings in Urdu, Arabic, and English.
8. Create frontend unit tests in `frontend/src/components/curriculum/lesson-resources.test.mjs`.

---

## 7. Git & Working Tree Status

- **Commit Hash:** `2cb707a` (`feat(lms): implement Stage 6.4.3.4.1 Backend Resource Management Hardening`)
- **Working Tree:** Clean (all files committed).

