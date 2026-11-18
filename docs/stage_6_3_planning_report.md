# Stage 6.3 Student Classroom Architecture & Implementation Plan

**Project**: Noorul Huda Academy (نور الہدیٰ اکیڈمی)  
**Stage**: 6.3 Student Classroom (Learning Environment, Lesson Viewers & Curriculum Navigation)  
**Mode**: Architectural Review & Implementation Proposal (No code changes executed yet)  
**Status**: Proposal Ready for Review  

---

## 1. Executive Summary & Objective

The objective of **Stage 6.3 — Student Classroom** is to build the dedicated student learning workspace for Noorul Huda Academy. The classroom serves as the primary environment where authenticated students consume curriculum content, watch video lectures, read lecture notes, download study resources, navigate modules, and record server-verified academic progress.

The classroom strictly integrates with:
- The existing student authentication and session context (`AuthProvider`).
- The backend lesson gating engine (`verify_lesson_access`).
- All 4 lesson types (`VIDEO`, `TEXT`, `HYBRID`, `RESOURCE_ONLY`).
- Progression modes (`SEQUENTIAL` locking and `FLEXIBLE` free navigation).
- Public Free Preview access for prospective students.
- Active enrollment and expiration gating.
- Stage 6.1 playback sessions, dual-baseline heartbeat accumulation, 1.5x playback speed formula, and 80% server-side completion validation.
- Protected resource download streaming and audit logging.
- Academy branding, typography, and RTL (Urdu/Arabic) / LTR (English) layouts.

---

## 2. Existing Architecture & Reusable Components

### 2.1 Backend LMS Engine ([`backend/app/api/v1/endpoints/lms_student.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/lms_student.py))
All core data contracts and security gating rules are already implemented, hardened, and verified:
1. **`GET /courses/{course_id}/curriculum`**:
   - Evaluates requesting user (`get_optional_current_user`).
   - Computes dynamic `is_unlocked` flags for every lesson:
     - Free preview lessons (`is_free_preview=True`) are unlocked for everyone.
     - Enrolled active students get all lessons unlocked in `FLEXIBLE` mode, or step-by-step in `SEQUENTIAL` mode.
     - Unenrolled or expired students see protected lessons as `is_unlocked=False`.
   - Computes `is_completed` flags from `LessonProgress`.
2. **`GET /lessons/{lesson_id}`**:
   - Gated by `verify_lesson_access()`.
   - Returns localized title, lesson type, duration, localized text body (`content_ur`, `content_ar`, `content_en`), existing student progress (`is_completed`, `last_second`, `completed_at`), and resource metadata list.
   - Raises `401 Unauthorized` for anonymous protected requests, `403 Forbidden` for sequential lock, prerequisite lock, or expired enrollment, and `404 Not Found` for unpublished lessons.
3. **`GET /lessons/{lesson_id}/video-ticket`**:
   - Generates signed 30-minute video playback ticket via `get_video_provider()`.
   - Binds `active_session_id` and enforces single-active-session policy.
   - Supports ticket refresh via `?session_id=<id>` without resetting heartbeat progress.
4. **`POST /lessons/{lesson_id}/progress`**:
   - Implements dual-baseline preservation on $\Delta t < 10\text{s}$, 1.5x speed cap formula `credited_seconds = min(Δpos, Δt * 1.5)`, 409 Conflict on concurrent tab takeover, and 80% duration server validation.
5. **`GET /resources/{resource_id}/download`**:
   - Verifies enrollment gating on protected files, increments download count, logs audit trail, and streams with `nosniff`.
6. **`GET /courses/{course_id}/progress`**:
   - Calculates aggregate course completion percentage against published lessons.

### 2.2 Reusable Frontend Components
- **`AuthProvider`** (`frontend/src/lib/auth-context.tsx`): Supplies user identity, role, and reactive session state.
- **`ProtectedRoute`** (`frontend/src/components/auth/ProtectedRoute.tsx`): UX route guarding and localized alerts.
- **Design System UI**: `Button`, `Badge`, `Breadcrumbs`, Lucide icons (`BookOpen`, `Clock`, `CheckCircle2`, `Lock`, `PlayCircle`, `FileText`, `Layers`, `Paperclip`, `Download`, `AlertCircle`, `ArrowRight`, `ArrowLeft`, `ChevronDown`, `ChevronUp`, `Menu`, `X`, `Maximize2`).

---

## 3. Proposed Classroom Page Structure & Navigation Flow

### 3.1 Route Architecture: Unified Classroom
We propose placing the classroom at:
```text
frontend/src/app/[locale]/classroom/[courseId]/page.tsx
```
**Rationale for Route Selection**:
- **Dual-Purpose Utility**: Both authenticated enrolled students AND prospective students sampling a Free Preview lesson can utilize the same high-quality classroom layout.
- **Backend Enforced**: All gating is performed on the server. If an unenrolled user accesses the route, `get_student_curriculum` returns `is_enrolled: false`, unlocking only free preview lessons while protected lessons display clear enrollment badges.
- **Seamless Portal Integration**: In the Student Portal (`/[locale]/portal/student`), clicking "Continue Learning" navigates directly to `/[locale]/classroom/[courseId]`.

### 3.2 Responsive 2-Column Classroom Layout

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ CLASSROOM HEADER                                                                       │
│ [← Back to Portal]  Course Title (Urdu/Ar/En)    [Progress: 45% ▓▓▓▓░░░░]  [Next Lesson]│
├─────────────────────────────────────────────────┬──────────────────────────────────────┤
│ MAIN LESSON WORKSPACE (70% Desktop / 100% Mob)  │ CURRICULUM SIDEBAR (30% / Drawer)    │
│                                                 │                                      │
│ • Lesson Title & Type Badge (VIDEO / TEXT / ...)│ ▾ Module 1: مخارج الحروف (3/3) ✓     │
│                                                 │   ✓ 1. تعارف (Free Preview) [10:00]  │
│ [ DYNAMIC LESSON VIEWER ]                       │   ✓ 2. مخرج الجوف           [15:20]  │
│   - VIDEO: Mock/Stream Player + Heartbeat Loop  │   ✓ 3. مخرج الحلق           [12:45]  │
│   - TEXT: Typography-rich Reader (RTL/LTR)      │ ▾ Module 2: صفات الحروف (1/4)        │
│   - HYBRID: Video + Structured Notes            │   ▶ 4. الصفات اللازمة (Active)       │
│   - RESOURCE_ONLY: Download Showcase            │   🔒 5. الهمس والجهر (Locked)        │
│                                                 │   🔒 6. الشدة والرخاوة (Locked)      │
│ • Lesson Resources Attachment Card              │                                      │
│ • Bottom Navigation: [← Prev] [Complete Lesson] │                                      │
└─────────────────────────────────────────────────┴──────────────────────────────────────┘
```

### 3.3 Student Navigation Flow
1. **Initial Load**:
   - The classroom fetches `GET /courses/{courseId}/curriculum`.
   - If `?lesson=<id>` query param is present, it loads that lesson.
   - If no lesson is specified, it automatically selects:
     1. The first unlocked lesson that is not yet completed; or
     2. The first lesson in the curriculum.
2. **Lesson Transition**:
   - Clicking an unlocked lesson in the sidebar updates the URL (`?lesson=<newId>`) and loads `GET /lessons/{newId}`.
   - If previous video was playing, the heartbeat timer stops cleanly and records final position.
3. **Sequential Progression**:
   - In `SEQUENTIAL` mode, completing Lesson $N$ immediately updates the local sidebar state and server progress, unlocking Lesson $N+1$.
   - Attempting to click a locked lesson renders a friendly localized modal: *"Please complete the previous lesson to continue"* (براہ کرم جاری رکھنے کے لیے پچھلا سبق مکمل کریں).
4. **Previous / Next Navigation**:
   - Bottom action bar features `[Previous Lesson]` and `[Next Lesson]`.
   - `Next Lesson` is disabled or shows a lock indicator if the current lesson is sequential and uncompleted.

---

## 4. Lesson Viewers Architecture (4 Lesson Types)

### 4.1 VIDEO Viewer
- **Component**: `frontend/src/components/classroom/VideoPlayer.tsx`
- **Playback Ticket Retrieval**: Requests `GET /lessons/{lessonId}/video-ticket`.
- **Player Modes**:
  - **Development / Test (`mock` provider)**: Fully interactive HTML5 custom simulation with play/pause, scrub slider, current time/duration display, and speed selector (1x, 1.25x, 1.5x).
  - **Production (`iframe` / `hls`)**: Embeds signed Bunny/Cloudflare player with event listeners.
- **Heartbeat Engine**:
  - Runs every 15 seconds while video is playing.
  - Submits `POST /lessons/{lessonId}/progress` with `{ session_id, last_second, is_completed: false }`.
  - Respects dual-baseline preservation on $\Delta t < 10\text{s}$.
  - Handles `409 Conflict`: If student opens another tab, player halts playback and alerts student.
- **Ticket Auto-Refresh**:
  - Background timer triggers ticket refresh (`?session_id=<current>`) at the 25-minute mark, preventing stream interruption during 1-hour lectures.
- **Completion Check**:
  - Displays watch progress indicator (`watched_seconds / required_seconds`).
  - At $\ge 80\%$, enables the "Mark Completed" trigger.

### 4.2 TEXT Viewer
- **Component**: `frontend/src/components/classroom/TextContentRenderer.tsx`
- **Rendering**:
  - Selects localized content based on active locale (`content_ur`, `content_ar`, or `content_en`).
  - Implements high-legibility Nastaliq/Naskh Arabic typography with comfortable line heights (`leading-relaxed`), dark text (`#1C2921`), and soft-white background (`#F7FAF5`).
  - Supports markdown-like formatting (headings, lists, Quranic quotation blocks).
- **Completion**:
  - Displays a clean "Mark as Completed" button at the foot of the lecture text.

### 4.3 HYBRID Viewer
- Combines the `VideoPlayer` at the top with the `TextContentRenderer` below.
- Allows students to watch lectures while following along with textual notes, references, and Arabic examples.

### 4.4 RESOURCE_ONLY Viewer
- **Component**: `frontend/src/components/classroom/ResourceViewer.tsx`
- Designed for exercise workbooks, Tajweed charts, syllabus PDFs, or audio recitation clips.
- Displays prominent resource cards with filename, type, size in KB/MB, and direct download action triggering `/resources/{id}/download`.
- Includes "Mark as Completed" button.

---

## 5. Security & Authorization Architecture

| Security Threat | Mitigation Strategy | Enforcement Point |
|---|---|---|
| **URL Tampering / IDOR** | Client submits only `lesson_id`. Backend queries enrollment strictly using `Enrollment.user_id == current_user.id`. | Backend `verify_lesson_access` |
| **Sequential Progress Bypass** | Prior lesson completion is verified on the backend before returning lesson content or accepting progress. | Backend `verify_lesson_access` & `update_lesson_progress` |
| **Video Duration Fast-Forwarding** | Dual-baseline formula `credited_seconds = min(Δpos, Δt * 1.5)` clamps progress to server real-time. | Backend `update_lesson_progress` |
| **Concurrent Session Hijacking** | Single active session enforced. Concurrent tabs trigger `409 Conflict`. | Backend `active_session_id` |
| **Premature Completion Submission** | Video/Hybrid lessons strictly enforce 80% duration server-side watch time. Zero-duration lessons rejected. | Backend `update_lesson_progress` |
| **Expired / Suspended Enrollment Access** | Server checks `status == "ACTIVE"` and `now <= expires_at`. Expired students receive `403 Forbidden`. | Backend `verify_lesson_access` |
| **Protected File Exfiltration** | Files stored outside web root, streamed via `/resources/{id}/download` with enrollment gating and audit logging. | Backend `download_resource` |
| **Cache Poisoning / Proxy Caching** | All curriculum, lesson, and progress responses include `Cache-Control: no-store, private`. | Backend endpoints |
| **CSRF Attacks on Progress Updates** | Double-submit HMAC-SHA256 user-bound cryptographic tokens validated on state-changing requests. | Backend `verify_csrf_token` |

---

## 6. Multilingual & Design System Alignment

### 6.1 Academy Color Palette
- Deep Forest Green: `#0A5F42` (Primary header, buttons, active states)
- Leaf Green: `#008102` (Completion badges, progress bars)
- Olive Green: `#68912B` (Sub-headers, secondary badges)
- Soft White: `#F7FAF5` (Workspace background, reading canvas)
- Pale Green: `#EAF2E7` (Sidebar backgrounds, pill tags)
- Deep Text: `#1C2921` (High-contrast typography)

### 6.2 RTL & Typography
- **Urdu (`ur`)**: Direction `rtl`, right-aligned text and sidebar, leftward navigation icons (`ArrowLeft`), Jameel Noori / Nastaliq font stack.
- **Arabic (`ar`)**: Direction `rtl`, Amiri / Traditional Arabic font stack.
- **English (`en`)**: Direction `ltr`, left-aligned text, rightward navigation icons (`ArrowRight`), Inter font stack.

### 6.3 Zero Fabrication Rule
- All lesson titles, module names, lecture notes, durations, and resources are queried directly from database models (`Module`, `Lesson`, `LessonResource`).
- No fake student counters, invented reviews, or synthetic completion metrics.

---

## 7. Required Files to Create and Modify

### 7.1 Frontend Files (New Components & Pages)
1. `frontend/src/app/[locale]/classroom/[courseId]/page.tsx` — Main Classroom Page & State Orchestrator.
2. `frontend/src/components/classroom/ClassroomHeader.tsx` — Sticky top bar with course title, progress bar, and portal return.
3. `frontend/src/components/classroom/ClassroomSidebar.tsx` — Module/lesson accordion with status icons and lock indicators.
4. `frontend/src/components/classroom/LessonViewer.tsx` — Dynamic switcher rendering Video, Text, Hybrid, or Resource viewer.
5. `frontend/src/components/classroom/VideoPlayer.tsx` — Video player with ticket management, heartbeat pinger, and session conflict handling.
6. `frontend/src/components/classroom/TextContentRenderer.tsx` — Reader component for Urdu/Arabic/English notes.
7. `frontend/src/components/classroom/ResourceList.tsx` — Attachment download card with audit-streaming triggers.
8. `frontend/src/components/classroom/LessonNavigationFooter.tsx` — Previous/Next navigation and "Mark as Completed" button.
9. `frontend/src/components/classroom/LockedNoticeModal.tsx` — Localized dialog for locked sequential lessons or expired access.

### 7.2 Frontend Files (Modifications)
1. `frontend/src/app/[locale]/portal/student/page.tsx` — Update "Continue Learning" link from public course page to `/[locale]/classroom/[course.course_id]`.
2. `frontend/src/content/translations/` — Add localized dictionary keys for classroom labels (e.g. `completeLesson`, `previousLesson`, `nextLesson`, `lockedLessonNotice`, `markComplete`, `watchProgress`, `resources`, `minutesLeft`).

### 7.3 Backend Files (Minor Non-Breaking Enhancement)
1. `backend/app/api/v1/endpoints/lms_student.py`:
   - In `get_student_curriculum`: include course title translations (`title_ur`, `title_ar`, `title_en`) in the response payload to allow the classroom header to display the localized course title without an extra request.
2. `backend/tests/test_lms_engine.py`:
   - Add integration tests verifying classroom data payload, course title localization, and curriculum navigation state.

### 7.4 Database Migrations
- **NONE**. Zero database changes required.

---

## 8. Comprehensive Test Plan

1. **Curriculum Navigation & Access Gating**:
   - Verify `GET /courses/{course_id}/curriculum` returns correct `is_unlocked` flags under `SEQUENTIAL` mode (Lesson 1 unlocked, Lesson 2 locked until Lesson 1 completed).
   - Verify `FLEXIBLE` mode unlocks all published lessons for active students.
   - Verify non-enrolled visitor sees only `is_free_preview=True` lessons unlocked.
   - Verify expired enrollment locks all protected lessons.
2. **Lesson Content Authorization**:
   - Accessing unlocked lesson returns text content, resources, and progress.
   - Accessing locked sequential lesson returns `403 Forbidden`.
   - Accessing unpublished lesson returns `404 Not Found`.
3. **Playback & Heartbeat Validation**:
   - Initial playback request returns signed ticket and `session_id`.
   - 15s heartbeat pings credit progress under 1.5x cap.
   - Rapid pings (<10s) preserve both baselines without credit.
   - Opening lesson in second tab returns `409 Conflict` on the first tab.
   - Reaching 80% allows video lesson completion; <80% rejects completion with `400 Bad Request`.
4. **Text & Resource Lessons**:
   - TEXT and RESOURCE_ONLY lessons allow completion without playback session.
   - Protected resource download increments counter and logs audit.
5. **Frontend Production Build**:
   - Next.js Turbopack production build compiles all routes with 0 errors.

---

## 9. Decision Items for User Approval

Before implementation, please provide guidance on these two architectural preferences:

1. **Classroom Route Path**:
   - **Recommendation (Option A)**: `/[locale]/classroom/[courseId]` — Accessible to enrolled students for full learning, and to visitors for Free Preview lessons.
   - **Alternative (Option B)**: `/[locale]/portal/student/classroom/[courseId]` — Strictly behind student route guard; separate viewer for public previews.
2. **Next Lesson Auto-Advance**:
   - Should completing a lesson automatically navigate the student to the next lesson, or simply unlock it and present a prominent "Next Lesson →" button? (We recommend unlocking and highlighting the button to give the student control).

---

## 10. Implementation Proposal Summary

Stage 6.3 is ready for implementation following your review and explicit approval:
- **Zero Database Changes**: Existing verified models support 100% of requirements.
- **Zero Paid Subscriptions**: Mock video provider and existing Bunny/Cloudflare abstractions used.
- **Strict Server Security**: Gating, heartbeats, and completion remain 100% server-enforced.
- **Brand & Multilingual Fidelity**: Pure Urdu (RTL), Arabic (RTL), and English (LTR) support.
