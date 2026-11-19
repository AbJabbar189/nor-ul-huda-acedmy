# Stage 6.4.3 — Read-Only Technical Audit: Curriculum Builder & Lesson Editor

**Document Version:** 1.0.0  
**Status:** Read-Only Technical Audit Completed  
**Repository:** Noorul Huda Academy LMS  
**Branch / Commit:** `main` / `ac0a5cb88e666dff7a0f20b0b86a88c44f597a48`  
**Scope:** Stage 6.4.3 Read-Only Architecture & Implementation Readiness Audit  

---

## 1. Executive Summary

This document presents the comprehensive, read-only architectural and technical audit for **Stage 6.4.3: Curriculum Builder & Lesson Editor** of the Noorul Huda Academy LMS.

In accordance with strict project constraints:
- **No source code was modified.**
- **No database migrations were created or executed.**
- **No third-party packages were installed.**
- **Zero implementation changes were committed.**

The audit examined seven core technical domains:
1. **Backend APIs for Modules and Lessons**
2. **Curriculum Builder Frontend Architecture**
3. **Lesson Editor Frontend Architecture**
4. **Video Provider Abstraction & Security**
5. **Resource Storage & Download Gating**
6. **Security, Teacher Isolation & State Lock Enforcement**
7. **Test Coverage & Gap Analysis**

### Key Conclusion
The backend curriculum foundation (`Module`, `Lesson`, `LessonResource`, reordering logic, video provider abstraction, and storage services) is robust, secure, and production-ready. However, **the frontend Curriculum Builder and Lesson Editor are 0% implemented**, existing currently only as an informational placeholder tab on `courses/[courseId]/page.tsx`. Additionally, **one critical backend endpoint gap was discovered**: there is currently no administrative read endpoint (`GET /api/v1/lms/admin/lessons/{lesson_id}`) that returns complete lesson editing metadata (specifically `video_provider` and `video_id`) to an authorized teacher or admin.

---

## 2. Deep Dive: 7 Architectural Audit Areas

### 2.1 Backend APIs for Modules and Lessons

#### Existing Endpoints in `backend/app/api/v1/endpoints/lms_admin.py`:
- `POST /api/v1/lms/admin/courses/{course_id}/modules`:
  - Request: `ModuleCreateRequest(title_ur, title_ar, title_en, order_index)`
  - Creates a module scoped to `course_id`.
  - Automatically computes next `order_index` if omitted.
- `PUT /api/v1/lms/admin/modules/{module_id}`:
  - Request: `ModuleUpdateRequest(title_ur, title_ar, title_en, order_index)`
  - Updates module titles and order.
- `PATCH /api/v1/lms/admin/courses/{course_id}/modules/reorder`:
  - Request: `ReorderRequest(ordered_ids: list[int])`
  - Atomically validates all IDs belong to `course_id`, rejects duplicates/missing IDs, and updates `order_index` (0-indexed).
- `DELETE /api/v1/lms/admin/modules/{module_id}`:
  - Deletes module and cascades to all child lessons, resources, and progress records.
- `POST /api/v1/lms/admin/modules/{module_id}/lessons`:
  - Request: `LessonCreateRequest(title_ur, title_ar, title_en, lesson_type, content_ur, content_ar, content_en, video_provider, video_id, duration_seconds, is_free_preview, is_downloadable, prerequisite_lesson_id)`
  - Validates `lesson_type in {"VIDEO", "TEXT", "HYBRID", "RESOURCE_ONLY"}`.
  - Enforces YouTube security policy: rejects `video_provider == "youtube"` if `is_free_preview` is False.
- `PUT /api/v1/lms/admin/lessons/{lesson_id}`:
  - Request: `LessonUpdateRequest(...)`
  - Updates lesson metadata and content; re-enforces YouTube free-preview security restriction.
- `PATCH /api/v1/lms/admin/modules/{module_id}/lessons/reorder`:
  - Request: `ReorderRequest(ordered_ids: list[int])`
  - Atomically reorders lessons within `module_id`.
- `DELETE /api/v1/lms/admin/lessons/{lesson_id}`:
  - Deletes lesson and cascades to resources and student progress.
- `POST /api/v1/lms/admin/lessons/{lesson_id}/resources`:
  - Multipart upload (`title: str`, `is_protected: bool`, `file: UploadFile`).
- `DELETE /api/v1/lms/admin/resources/{resource_id}`:
  - Deletes resource record and removes physical file from disk via `storage_service.delete_file`.

#### Gating & Authorization Enforcement:
- Every single admin module/lesson/resource endpoint calls `_assert_course_edit_access(current_user, course)`.
- If user is `TEACHER`:
  - Must be course instructor: `course.instructor_id == current_user.id` (else `403 Forbidden`).
  - Course lifecycle status must be `DRAFT` (else `403 Forbidden`).
  - Course review status must be `DRAFT` or `CHANGES_REQUESTED` (else `403 Forbidden`).
- Super Admin, Admin, and Academic Manager bypass teacher ownership checks, but lifecycle rules apply.

#### Confirmed Backend Gaps:
1. **Missing Admin Lesson Retrieval Endpoint (`GET /api/v1/lms/admin/lessons/{lesson_id}`)**:
   - The student endpoint `GET /api/v1/lms/lessons/{lesson_id}` is tailored for student consumption: it omits `video_provider`, `video_id`, and `prerequisite_lesson_id` (providing a playback ticket instead).
   - An authoring teacher opening a Lesson Editor modal/page needs to retrieve the existing raw `video_provider`, `video_id`, `prerequisite_lesson_id`, and full multilingual content. Without an admin retrieval endpoint, the frontend must rely entirely on what is returned by the curriculum tree, or fetch an incomplete representation.
2. **Missing Resource Update Endpoint**:
   - Resources can be created and deleted, but there is no `PATCH/PUT /api/v1/lms/admin/resources/{resource_id}` to rename a resource title or toggle `is_protected`.
3. **Strict Trilingual Requirement on Create**:
   - Both `ModuleCreateRequest` and `LessonCreateRequest` have `title_ur`, `title_ar`, `title_en` marked with `min_length=1`. The frontend form must capture or supply fallbacks for all three languages.

---

### 2.2 Curriculum Builder Frontend Architecture

#### Existing Frontend Status:
- Located at `frontend/src/app/[locale]/portal/teacher/courses/[courseId]/page.tsx`.
- Currently contains tab navigation: `[metadata, translations, curriculum]`.
- The `curriculum` tab currently renders an empty state banner:
  > *"Curriculum Builder (Modules & Lessons) will be available in Stage 6.4.3."*

#### Design & UX Requirements for Stage 6.4.3:
1. **Zero External Dependencies**:
   - Strictly prohibit adding bulky drag-and-drop packages (e.g., `react-beautiful-dnd`, `@hello-pangea/dnd`, `dnd-kit`).
   - Implement drag-and-drop using standard **HTML5 Drag-and-Drop API** (`draggable`, `onDragStart`, `onDragOver`, `onDrop`), complemented by accessible **Move Up / Move Down** keyboard buttons for accessibility and mobile support.
2. **Module Management**:
   - Create Module modal (trilingual titles: Urdu, Arabic, English).
   - Inline or modal Module Edit.
   - Delete Module with explicit confirmation dialog displaying cascaded lesson counts.
   - Module list displaying order index and expandable/collapsible lesson container.
3. **Lesson List Display**:
   - Lesson items displaying:
     - Title in active locale with fallback.
     - Lesson type badge (`VIDEO`, `TEXT`, `HYBRID`, `RESOURCE_ONLY`).
     - Free preview indicator badge (`FREE PREVIEW`).
     - Video duration formatting (`mm:ss` or `hh:mm:ss`).
     - Attached resource count.
     - Action buttons: Edit, Delete, Move Up, Move Down.

---

### 2.3 Lesson Editor Frontend Architecture

#### Requirements & Specifications:
1. **Lesson Types**:
   - `VIDEO`: Video player config + lecture notes + optional resources.
   - `TEXT`: Multilingual rich text / markdown reading material + resources.
   - `HYBRID`: Video player config + extensive multilingual text + resources.
   - `RESOURCE_ONLY`: Downloadable/viewable resources with brief trilingual instructions.
2. **Multilingual Content Fields**:
   - Titles: `title_ur` (RTL, Nastaliq), `title_ar` (RTL, Arabic font), `title_en` (LTR, Sans).
   - Content / Lecture Notes: `content_ur`, `content_ar`, `content_en`.
3. **Video Configuration Controls**:
   - Dropdown for `video_provider`: `bunny`, `cloudflare`, `youtube`.
   - `video_id` input field (e.g., Bunny Video GUID, Cloudflare Video UID, YouTube Video ID).
   - `duration_seconds` numeric input with preview helper.
   - `is_free_preview` checkbox:
     - Real-time frontend validation: If `video_provider == "youtube"`, `is_free_preview` must be checked and cannot be unchecked without switching provider.

---

### 2.4 Video Provider Abstraction & Security

#### Backend Implementation in `backend/app/services/video/providers.py`:
- `BaseVideoProvider` defines the interface: `generate_playback_ticket(video_id, user_id, expires_in_seconds) -> PlaybackTicket`.
- Provider Registry:
  - `mock` / `independent`: `LocalMockVideoProvider`
    - Returns local mock ticket.
    - **Blocked in production**: Raises `VideoConfigError` if `APP_ENV == "production"`.
  - `bunny`: `BunnyStreamProvider`
    - Generates SHA-256 HMAC token with expiration and client IP restriction.
    - Embed URL: `https://iframe.mediadelivery.net/embed/{library_id}/{video_id}?token={token}&expires={expires}`.
  - `cloudflare`: `CloudflareStreamProvider`
    - Generates HS256 JWT signed with Cloudflare Stream signing key.
    - Manifest URL: `https://videodelivery.net/{signed_token}/manifest/video.m3u8`.
  - `youtube`: `YouTubePublicProvider`
    - Standard embed URL: `https://www.youtube-nocookie.com/embed/{video_id}`.
    - **Strict Security Policy**: Only allowed if `lesson.is_free_preview == True` and `course.is_published == True`.
    - Ticket issuance throws `403 Forbidden` if requested for a paid or unpublished lesson.
- **Frontend Security**:
  - **Zero video secrets exposed**: Video signing keys, API tokens, and library IDs reside exclusively in backend environment variables (`BUNNY_STREAM_API_KEY`, `CLOUDFLARE_STREAM_KEY_ID`, etc.).
  - The teacher only supplies the video ID (GUID / UID).

---

### 2.5 Resources & Storage Architecture

#### Implementation in `backend/app/services/storage_service.py`:
- **Storage Directory**: `backend/storage/protected/courses/{course_id}/`.
- **File Validation**:
  - Size check: Max 50 MB (`MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024`).
  - Extension blocklist: `.exe`, `.bat`, `.cmd`, `.sh`, `.php`, `.py`, `.js`, `.vbs`, etc.
  - Allowed MIME types: PDF, Word (`.doc`, `.docx`), Excel (`.xls`, `.xlsx`), PowerPoint (`.ppt`, `.pptx`), Plain text (`.txt`), ZIP archives (`.zip`).
  - Path traversal protection: `resolve_resource_path()` enforces that resolved absolute paths remain strictly within the designated storage root.
- **Secure Delivery & Access Control**:
  - Route: `GET /api/v1/lms/resources/{resource_id}/download`.
  - Access criteria:
    - If `resource.is_protected == True`: Requires active enrollment (`Enrollment.is_active == True`), OR authorized staff (`SUPER_ADMIN`, `ADMIN`, `ACADEMIC_MANAGER`, or course instructor `TEACHER`).
    - If `resource.is_protected == False`: Requires authenticated user.
  - Files are streamed via chunked transfer (`StreamingResponse`) with strict `Content-Disposition: attachment; filename="{filename}"` headers.

---

### 2.6 Security, Teacher Isolation & State Lock Enforcement

#### Backend Rules Enforced:
1. **Teacher Isolation**:
   - `course.instructor_id == current_user.id`.
   - A teacher attempting to modify another teacher's modules, lessons, or resources receives `403 Forbidden`.
2. **Review/Lifecycle State Lock**:
   - Modules and lessons can only be mutated when:
     - `course.status == "DRAFT"`
     - `course.review_status in ("DRAFT", "CHANGES_REQUESTED")`
   - If the course is in `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, or `ARCHIVED`, any mutation attempt returns `403 Forbidden`.
3. **Audit Logging**:
   - Mutations generate structured audit logs recording `action`, `user_id`, `resource_id`, and `details`.

---

### 2.7 Test Coverage & Gap Analysis

#### Current Test Status:
- Backend: **84 passing tests**, 2 skipped (PostgreSQL concurrency tests under SQLite).
- Frontend: **25 passing unit tests** across 4 test suites.
- Next.js build: **96/96 routes compiled cleanly**.

#### Identified Test Gaps for Stage 6.4.3:
1. **Backend Tests**:
   - Test teacher reordering modules and lessons (currently only admin role is tested for reordering).
   - Test teacher attempting to reorder another teacher's modules/lessons (ensure 403).
   - Test teacher attempting to reorder modules/lessons while course is `PENDING_REVIEW` (ensure 403).
   - Test admin lesson retrieval endpoint (`GET /api/v1/lms/admin/lessons/{lesson_id}`).
   - Test YouTube validation on lesson creation and update by teacher.
2. **Frontend Tests**:
   - Curriculum Builder component rendering.
   - Trilingual validation on Module and Lesson forms.
   - Move Up / Move Down reorder trigger logic.
   - YouTube provider toggle with `is_free_preview` constraint.

---

## 3. Findings Matrix: Pass vs Gap

| Area | Component | Status | Details |
|---|---|---|---|
| **Backend** | Module CRUD APIs | **PASS** | `POST`, `PUT`, `DELETE` present and protected. |
| **Backend** | Module Reorder API | **PASS** | Atomic `PATCH /reorder` with duplicate/missing ID validation. |
| **Backend** | Lesson CRUD APIs | **PASS** | `POST`, `PUT`, `DELETE` present and protected. |
| **Backend** | Lesson Reorder API | **PASS** | Atomic `PATCH /reorder` with duplicate/missing ID validation. |
| **Backend** | Admin Lesson Detail API | **GAP** | Missing `GET /api/v1/lms/admin/lessons/{lesson_id}` for authoring. |
| **Backend** | Resource Upload & Delete | **PASS** | File validation, path traversal guard, disk cleanup. |
| **Backend** | Video Provider Abstraction | **PASS** | Bunny, Cloudflare, YouTube, and Mock providers cleanly decoupled. |
| **Backend** | YouTube Policy Enforcement | **PASS** | Strictly rejected for non-free preview content. |
| **Backend** | Teacher Gating & Isolation | **PASS** | Enforced via `_assert_course_edit_access`. |
| **Frontend** | Curriculum Builder Tab | **GAP** | Placeholder only; UI not yet built. |
| **Frontend** | Module Modal (Add/Edit) | **GAP** | Form not yet implemented. |
| **Frontend** | Lesson Modal/Drawer | **GAP** | Form not yet implemented. |
| **Frontend** | Drag-and-Drop / Reordering | **GAP** | Reorder interactions not yet implemented. |
| **Frontend** | Resource Attachment Manager | **GAP** | Upload and file management UI not yet implemented. |
| **Frontend** | Trilingual Form Fields | **GAP** | Form inputs for Urdu, Arabic, English needed in curriculum UI. |

---

## 4. Recommended Implementation Sequence for Stage 6.4.3

To ensure smooth, bug-free implementation without regressions, the following 4-step sequence is recommended:

### Step 1: Backend Endpoint Hardening & Test Verification
1. Add `GET /api/v1/lms/admin/lessons/{lesson_id}` endpoint to `lms_admin.py` returning full authoring fields (`video_provider`, `video_id`, `prerequisite_lesson_id`, multilingual content, and attached resources) with `_assert_course_edit_access`.
2. Add comprehensive backend test suite in `test_lms_engine.py` verifying teacher module/lesson CRUD, teacher reordering, state lock enforcement, and YouTube restriction.

### Step 2: Frontend Curriculum Builder View & Module Management
1. Build `CurriculumBuilder` component in `frontend/src/components/curriculum/CurriculumBuilder.tsx`.
2. Implement Module Create/Edit modal with trilingual titles (`ur`, `ar`, `en`).
3. Implement Module deletion with confirmation dialog.
4. Implement Module Move Up / Move Down buttons calling `PATCH /reorder`.

### Step 3: Frontend Lesson Editor & Video Configuration
1. Build `LessonEditorModal` component supporting all 4 lesson types (`VIDEO`, `TEXT`, `HYBRID`, `RESOURCE_ONLY`).
2. Implement trilingual fields for titles and lecture notes/content.
3. Implement video configuration with real-time YouTube `is_free_preview` constraint validation.
4. Implement Lesson Move Up / Move Down buttons calling `PATCH /reorder`.

### Step 4: Frontend Resource Management & Final Verification
1. Build `LessonResourceManager` component for uploading and listing attachments.
2. Wire file upload with progress feedback and deletion with confirmation.
3. Validate complete localization across English, Urdu RTL (Nastaliq), and Arabic RTL.
4. Run full backend pytest suite, frontend unit tests, and Next.js Turbopack build.

---

## 5. Risk Assessment & Mitigations

| Risk | Severity | Mitigation Strategy |
|---|---|---|
| **Accidental Package Installation for DnD** | Medium | Strictly prohibit npm/yarn installs; implement native HTML5 Drag-and-Drop + accessible Move buttons. |
| **Video Credentials Leakage** | Critical | Never allow provider API keys or signing keys in frontend code; keep all signing server-side. |
| **Incomplete Lesson State on Edit** | High | Implement `GET /api/v1/lms/admin/lessons/{lesson_id}` before building the edit UI. |
| **Teacher Editing Locked Course** | Critical | Backend already strictly blocks mutations when review status != DRAFT/CHANGES_REQUESTED; frontend UI will disable edit actions when locked. |
| **RTL / Typography Misalignment** | Medium | Apply explicit `dir="rtl"` and Urdu Nastaliq font classes to Urdu content fields, and Arabic typography to Arabic fields. |

---

## 6. Audit Conclusion & Sign-Off

The architecture and backend services for Curriculum Management are sound and ready for frontend integration. Following approval of this audit, Stage 6.4.3 implementation may proceed according to the recommended sequence above.
