# Stage 6.4.6.0 — Examination System Architecture & Implementation Audit

**Project**: Noorul Huda Academy LMS  
**Stage**: 6.4.6.0 — Examination System Architecture & Implementation Audit  
**Type**: Read-Only Architectural Audit & Incremental Implementation Planning  
**Date**: November 21, 2026  
**Auditor**: Antigravity Pair Programming Agent  

---

## 1. Overall Examination System Status

### **CURRENT STATUS: NOT IMPLEMENTED (CLEAN SLATE)**

A thorough, repository-wide search across backend models, database migrations, API routes, schemas, core services, RBAC definitions, frontend portal layouts, classroom pages, React components, translations, and test suites confirms that **no functional examination, quiz, question bank, or student assessment system currently exists** in the Noorul Huda Academy LMS codebase.

- **Backend**: `0` database models, `0` database tables/migrations, `0` API endpoints, `0` Pydantic schemas, and `0` RBAC permissions related to examinations or assessments.
- **Frontend**: `0` exam routes, `0` exam components, `0` interactive question widgets, and `0` exam dictionaries. (The only occurrences in the repository are static marketing phrases in `translations.ts` and general user authentication attempt rate limiting).
- **Foundation Readiness**: The prerequisite LMS infrastructure is **100% complete, verified, and rock-solid**:
  - Course authoring, review, and publishing lifecycle (`DRAFT → PENDING_REVIEW → APPROVED → PUBLISHED`).
  - Hierarchical curriculum structure (`Course → Module → Lesson → LessonResource`).
  - Lesson progression and sequential classroom access gating (`lms_student.py: verify_lesson_access`).
  - Student authentication, session tokens, and CSRF protection (`apiFetch`).
  - Active student enrollment verification (`EnrollmentStatus.ACTIVE`).
  - Trilingual architecture across Urdu (`ur` - RTL), Arabic (`ar` - RTL), and English (`en` - LTR).
  - Production-verified build (120 Next.js routes, 152 frontend unit tests, 120 backend pytest tests).

---

## 2. Existing Functionality Inventory & Feature Matrix

Below is the verified inventory of all examination and assessment capabilities requested by the audit:

| Feature Area | Feature Description | Existing Status | File Evidence / Endpoint |
|---|---|---|---|
| **Question Management** | Question Bank creation & organization | **NOT IMPLEMENTED** | None |
| | Multiple-Choice Questions (MCQs - single/multi select) | **NOT IMPLEMENTED** | None |
| | True/False Questions | **NOT IMPLEMENTED** | None |
| | Short-Answer Questions | **NOT IMPLEMENTED** | None |
| | Descriptive / Essay Questions | **NOT IMPLEMENTED** | None |
| | Question Categories, Topics, and Difficulty Levels | **NOT IMPLEMENTED** | None |
| | Marks and Negative Marking Allocation | **NOT IMPLEMENTED** | None |
| | Reusable Question Pool across courses | **NOT IMPLEMENTED** | None |
| **Exam Configuration** | Exam creation linked to Course, Module, or Lesson | **NOT IMPLEMENTED** | None |
| | Exam Scheduling (Start Date, End Date, Time Window) | **NOT IMPLEMENTED** | None |
| | Duration limits and real-time countdown timer | **NOT IMPLEMENTED** | None |
| | Instructions and Honor Code rules (trilingual) | **NOT IMPLEMENTED** | None |
| | Pass/Fail criteria, passing percentage, total marks | **NOT IMPLEMENTED** | None |
| | Question shuffling & option randomization | **NOT IMPLEMENTED** | None |
| | Attempt limits (e.g. 1 attempt, 3 attempts, unlimited) | **NOT IMPLEMENTED** | None |
| **Student Taking Workflow** | Available exams list in Student Portal / Classroom | **NOT IMPLEMENTED** | None |
| | Exam start pre-flight & instruction confirmation | **NOT IMPLEMENTED** | None |
| | Active attempt timer with auto-submit on expiry | **NOT IMPLEMENTED** | None |
| | Interactive question navigation & answer bookmarking | **NOT IMPLEMENTED** | None |
| | Intermediate answer auto-saving | **NOT IMPLEMENTED** | None |
| | Final submission confirmation & review dialog | **NOT IMPLEMENTED** | None |
| **Grading & Results** | Automatic grading engine for objective questions (MCQ, T/F) | **NOT IMPLEMENTED** | None |
| | Manual grading queue for teachers (Descriptive answers) | **NOT IMPLEMENTED** | None |
| | Partial marks and teacher feedback per question | **NOT IMPLEMENTED** | None |
| | Result publication status (`PUBLISHED` vs `PENDING_REVIEW`)| **NOT IMPLEMENTED** | None |
| | Student result breakdown and score card | **NOT IMPLEMENTED** | None |
| | Examination history in Student Portal | **NOT IMPLEMENTED** | None |
| **Classroom Integration** | Prerequisite exam gating for sequential lesson unlocking | **PARTIALLY PREPARED** | Gating service `verify_lesson_access` supports sequential progression, but only checks lesson progress, not exam results. |
| | Course completion certificate requirement | **NOT IMPLEMENTED** | None |

---

## 3. Backend Architecture Findings

### 3.1 Database Models
The existing models are strictly limited to core LMS functionality:
- `app/models/course.py`: `Course`, `CourseTranslation`, `Category`
- `app/models/curriculum.py`: `Module`, `Lesson`, `LessonResource`, `LessonProgress`, `VideoPlaybackSession`, `VideoHeartbeat`
- `app/models/enrollment.py`: `Enrollment` (`user_id`, `course_id`, `status`)
- `app/models/payment.py`: `Payment`, `PaymentAccountConfig`
- `app/models/audit.py`: `AuditLog`
- `app/models/user.py`: `User`, `Role`, `UserRole`, `Profile`

### 3.2 Architectural Gaps
To support robust examinations without degrading current LMS capabilities, the backend requires a dedicated, decoupled assessment data model:
1. `QuestionBank` & `QuestionBankItem`: Decoupled question repository for authoring, categorization, and reuse.
2. `Exam`: First-class entity representing an assessment.
   - Associations: Associated with a `Course` (required) and optionally a `Module` or `Lesson`.
   - Settings: `duration_minutes`, `passing_percentage`, `total_marks`, `max_attempts`, `is_published`, `shuffle_questions`, `shuffle_options`, `requires_manual_grading`.
   - Lifecycle: `DRAFT → PUBLISHED → ARCHIVED`.
3. `ExamQuestion`: Associative model linking an `Exam` to a `Question` with question-specific point weighting (`marks`) and presentation `order_index`.
4. `ExamAttempt`: Represents a student's sitting for an exam.
   - Fields: `user_id`, `exam_id`, `attempt_number`, `status` (`IN_PROGRESS`, `SUBMITTED`, `EVALUATED`, `EXPIRED`, `ABANDONED`), `started_at`, `submitted_at`, `evaluated_at`, `score_obtained`, `percentage`, `is_passed`.
5. `StudentAnswer`: Individual response to each question within an attempt.
   - Fields: `attempt_id`, `question_id`, `selected_option_ids` (JSON for MCQs), `text_response` (for descriptive), `awarded_marks`, `teacher_feedback`, `is_graded`.

---

## 4. Frontend Architecture Findings

### 4.1 Existing Portals
- **Student Portal**:
  - `/[locale]/portal/student`: My Courses list with enrolled courses and completion percentage.
  - `/[locale]/portal/student/enrollments`: Course enrollments, payment status tracking, and receipt viewing.
  - `/[locale]/classroom/[courseId]`: Interactive lesson player (Video, Text, Resources, and sequential next/previous lesson progression).
  - **Gap**: No "Exams" or "Assessments" tab in the student portal, and no exam viewing/taking screen inside the classroom.
- **Teacher Portal**:
  - `/[locale]/portal/teacher`: Assigned courses dashboard.
  - `/[locale]/portal/teacher/courses/[courseId]`: Course metadata and Curriculum Builder.
  - `LessonEditorModal.tsx`: Supports lesson types `VIDEO`, `TEXT`, `HYBRID`, `RESOURCE_ONLY`.
  - **Gap**: No question authoring interface, no exam builder, and no submission grading queue for instructors.
- **Admin Portal**:
  - `/[locale]/portal/admin`: Academic review queue for courses.
  - `/[locale]/portal/admin/payments`: Financial verification console.
  - **Gap**: No institutional examination oversight, grade verification, or exam policy settings.

---

## 5. Database & Migration Findings

- Alembic migrations (`backend/migrations/versions/`) currently stand at revision `b8c2d5e55e01` (`add_account_identifier_to_payment_account_configs`).
- None of the 7 existing migration scripts contain tables or columns for exams, questions, attempts, or grades.
- **Integrity Requirement**: Any new examination tables must use standard UUID string primary keys (`String(36)`), explicit foreign key cascading (`ondelete="CASCADE"` for child exam questions/attempts when an exam is deleted), and compound unique constraints (`uq_exam_attempt: (exam_id, user_id, attempt_number)`).

---

## 6. API Inventory

There are currently **0 examination endpoints** in `backend/app/api/v1/endpoints/`.
All existing routes belong to:
- Auth (`/api/v1/auth/*`)
- Inquiries (`/api/v1/inquiries/*`)
- Public Catalog (`/api/v1/lms/courses/*`)
- Student Classroom & Progress (`/api/v1/lms/student/*`)
- Enrollments & Payments (`/api/v1/lms/enrollments`, `/payments`, `/payment-accounts`)
- Admin Reviews & Publishing (`/api/v1/lms/admin/*`)

---

## 7. RBAC and Permission Findings

In `backend/app/core/rbac.py`, `PermissionEnum` does NOT contain examination permissions.
To maintain least privilege and prevent unauthorized exam authoring or grading:
- New permissions required:
  - `EXAMS_READ = "exams:read"` (Student reading allowed exams, staff reading all)
  - `EXAMS_CREATE = "exams:create"` (Teacher, Academic Manager, Admin)
  - `EXAMS_UPDATE = "exams:update"` (Teacher, Academic Manager, Admin)
  - `EXAMS_DELETE = "exams:delete"` (Academic Manager, Admin, Super Admin)
  - `EXAMS_PUBLISH = "exams:publish"` (Academic Manager, Admin, Super Admin)
  - `EXAMS_ATTEMPT = "exams:attempt"` (Enrolled Student)
  - `EXAMS_GRADE = "exams:grade"` (Teacher, Academic Manager, Admin)
  - `QUESTION_BANK_MANAGE = "question_bank:manage"` (Teacher, Academic Manager, Admin)

### Role Mapping Strategy:
- **`SUPER_ADMIN`**: All permissions.
- **`ADMIN`**: All examination permissions (`EXAMS_*`, `QUESTION_BANK_MANAGE`).
- **`ACADEMIC_MANAGER`**: All examination permissions (`EXAMS_*`, `QUESTION_BANK_MANAGE`).
- **`TEACHER`**: `EXAMS_READ`, `EXAMS_CREATE`, `EXAMS_UPDATE`, `EXAMS_GRADE`, `QUESTION_BANK_MANAGE` (strictly scoped to courses where `course.instructor_id == teacher.id`).
- **`STUDENT`**: `EXAMS_READ`, `EXAMS_ATTEMPT` (strictly scoped to courses where student has an `ACTIVE` enrollment).
- **`FINANCE_MANAGER`**: None (no examination responsibilities).

---

## 8. Security and Integrity Findings

The audit identified critical examination security invariants that must be guaranteed in future stages:

1. **Zero Answer Leakage to Students**:
   - When a student requests an active exam (`GET /api/v1/lms/student/exams/{id}/take`), the Pydantic schema must strictly omit `is_correct`, `answer_explanation`, `correct_option_ids`, and point rubrics.
   - Correct answers must remain exclusively on the server.
2. **Server-Authoritative Timing & Expiry**:
   - The exam countdown timer in the frontend is a UI helper only.
   - The authoritative attempt timer must be tracked in the database: `started_at` + `duration_minutes`.
   - Submissions received after `started_at + duration_minutes + grace_period` (e.g. 60 seconds for network latency) must be rejected or auto-submitted with `is_expired=True`.
3. **Attempt Concurrency & State Locking**:
   - A student can only have **one** `IN_PROGRESS` attempt per exam at any given time.
   - Starting a new attempt while an attempt is already active must be rejected with HTTP 409 Conflict.
   - Once submitted (`status="SUBMITTED"` or `"EVALUATED"`), the attempt is permanently frozen; no further answers can be accepted.
4. **Active Enrollment Enforcement**:
   - Students cannot view or take exams for courses in which they are not actively enrolled.
   - `PENDING_PAYMENT`, `PAYMENT_SUBMITTED`, `PAYMENT_REJECTED`, or `EXPIRED` enrollments must receive HTTP 403 Forbidden.
5. **Teacher Isolation**:
   - Instructors can only author, edit, or grade exams for courses assigned directly to them. Cross-instructor exam tampering must be rejected with HTTP 403.

---

## 9. Student Workflow Findings

Currently, students have no assessment workflow:
- **Missing**:
  - Viewing pending exams or quizzes linked to course modules.
  - An exam pre-flight modal explaining rules, attempt limits, duration, and pass marks.
  - Interactive test runner with clear question layout, option selectors, question jump list, answered/unanswered badges, and a sticky countdown timer.
  - Intermediate answer draft saving so network blips do not cause data loss.
  - Post-submission result screen showing score obtained, pass/fail badge, and question-by-question review (if permitted by exam settings).

---

## 10. Teacher & Admin Workflow Findings

Currently, teachers and administrators have no exam builder or evaluation workflow:
- **Missing for Teachers**:
  - An "Assessments" or "Exams" tab inside the course authoring studio (`/portal/teacher/courses/[id]`).
  - Question creator modal (MCQ with multiple options, True/False, Short Answer, Descriptive).
  - Exam builder allowing questions to be selected from a Question Bank or created directly.
  - Manual grading console to review pending student descriptive answers and award marks with feedback.
- **Missing for Admins**:
  - Global assessment oversight across all academy courses.
  - Grade distribution and performance reports.
  - Review and publish controls for formal examinations.

---

## 11. Localization Findings

No examination strings currently exist in `frontend/src/content/translations.ts`.
Future implementation must provide complete, authentic trilingual terminology across Urdu, Arabic, and English:
- **Urdu (`ur` - RTL)**:
  - "امتحانات و ٹیسٹ" (Examinations & Tests)
  - "کثیر الانتخابی سوالات" (MCQs)
  - "صحیح / غلط" (True / False)
  - "امتحان شروع کریں" (Start Examination)
  - "باقی وقت" (Time Remaining)
  - "امتحان جمع کروائیں" (Submit Examination)
  - "حاصل کردہ نمبر" (Marks Obtained)
  - "کامیاب / نا کام" (Pass / Fail)
- **Arabic (`ar` - RTL)**:
  - "الاختبارات والتقييمات" (Examinations & Assessments)
  - "أسئلة الاختيار من متعدد" (MCQs)
  - "صح / خطأ" (True / False)
  - "بدء الاختبار" (Start Exam)
  - "الوقت المتبقي" (Time Remaining)
  - "تسليم الاختبار" (Submit Exam)
  - "الدرجة المستحقة" (Score)
  - "ناجح / راسب" (Pass / Fail)
- **English (`en` - LTR)**:
  - "Examinations & Quizzes", "Multiple Choice", "True/False", "Start Exam", "Time Remaining", "Submit Exam", "Passing Score", "Graded".

---

## 12. Existing Test Coverage

- **Existing Tests**: 152 frontend unit tests, 120 backend pytest tests.
- **Examination Test Coverage**: **0% (None exist)**.
- **Regression Impact**: Because no examination code exists, introducing the examination system incrementally in dedicated modules will have **zero regression risk** on existing catalog, review, payment, and video playback suites, provided existing models are not destructively refactored.

---

## 13. Critical Issues & Blockers

1. **No Existing Schema**: The system cannot store exams, questions, or attempts until dedicated tables and Alembic migrations are designed and applied.
2. **No Role Permissions**: `PermissionEnum` lacks exam-specific capabilities.
3. **No Classroom Player Support**: The classroom page (`/[locale]/classroom/[courseId]`) only handles `VIDEO`, `TEXT`, `HYBRID`, and `RESOURCE_ONLY` lessons. It must be extended to recognize and launch quizzes/exams.
4. **Environment Constraints**: As identified in Stage 6.4.5.4.5 QA, local Windows host lacks Docker/PostgreSQL for concurrency stress testing and lacks Playwright/Puppeteer for browser automation. Local development will rely on SQLite for unit/integration tests and Next.js Turbopack for production builds.

---

## 14. Recommended Incremental Implementation Roadmap

To deliver a secure, production-grade Examination System without disrupting existing LMS functionality, the work should be broken down into five distinct, sequential, and verifiable stages:

```mermaid
flowchart TD
    A["Stage 6.4.6.1: Backend Examination Data Architecture & Core APIs"] --> B["Stage 6.4.6.2: Teacher Question Bank & Exam Builder UI"]
    B --> C["Stage 6.4.6.3: Student Examination Taking & Classroom Integration UI"]
    C --> D["Stage 6.4.6.4: Backend Auto-Grading & Teacher Evaluation Console"]
    D --> E["Stage 6.4.6.5: Final Examination Integration QA & Audit"]
```

### **Stage 6.4.6.1: Backend Examination Data Architecture, Models & Core APIs**
- **Objective**: Implement database models, Alembic migrations, RBAC permissions, and secure REST APIs for question banks, exam configurations, and student attempts.
- **Scope**: Backend only.
- **Deliverables**:
  - Models: `QuestionBank`, `Question`, `QuestionOption`, `Exam`, `ExamQuestion`, `ExamAttempt`, `StudentAnswer`.
  - Migration: Clean Alembic revision creating assessment tables with indices and foreign key cascades.
  - RBAC: Add `EXAMS_*` and `QUESTION_BANK_MANAGE` permissions to `PermissionEnum` and `RoleEnum` mappings.
  - Endpoints:
    - Teacher/Admin CRUD for Question Banks and Questions.
    - Teacher/Admin CRUD for Exams (linking to Course/Module).
    - Student exam discovery and pre-flight detail API (with correct answers stripped).
    - Student attempt lifecycle APIs (start attempt, save intermediate answer, submit attempt).
  - Pytest test suite verifying permissions, question security, attempt locking, and answer strip integrity.
- **Estimated Complexity**: High (Core schema & security boundary).

### **Stage 6.4.6.2: Teacher Question Bank & Exam Builder UI**
- **Objective**: Build teacher and administrator authoring tools in the Teacher Portal.
- **Scope**: Frontend only.
- **Deliverables**:
  - Question Bank Manager: Create/edit MCQs (single/multi), True/False, Short Answer, and Descriptive questions with points, difficulty, and trilingual prompts.
  - Exam Builder: Compose exams, reorder questions, set time limits, passing scores, attempt limits, and randomize options.
  - Course Curriculum integration: Allow linking an exam to a course or module from the Curriculum Builder.
  - Trilingual translation support (`ur`, `ar`, `en`).
  - Automated frontend component test suite.
- **Estimated Complexity**: Medium-High (Rich interactive form builders).

### **Stage 6.4.6.3: Student Examination Taking & Classroom Integration UI**
- **Objective**: Build the student-facing examination experience inside the Student Portal and Classroom.
- **Scope**: Frontend only.
- **Deliverables**:
  - Classroom Integration: Extend `ClassroomSidebar` and navigation to display quizzes/exams alongside lessons.
  - Exam Pre-Flight View: Instructions, duration, passing percentage, attempt count, and honor code agreement.
  - Interactive Exam Player:
    - Live countdown timer with visual urgency styling.
    - Question navigation rail (answered, unanswered, flagged for review).
    - Smooth MCQ single/multi selection and clean text inputs.
    - Auto-save indicator.
    - Modal confirmation on submission and auto-submit on timer expiry.
  - Trilingual RTL/LTR layouts.
  - Automated frontend test suite.
- **Estimated Complexity**: Medium-High (Timer, state management, resilience).

### **Stage 6.4.6.4: Automated Grading Engine & Teacher Evaluation Console**
- **Objective**: Implement instant automatic grading for objective questions and a manual grading console for descriptive answers.
- **Scope**: Full-stack (Backend grading service + Frontend evaluation console).
- **Deliverables**:
  - Backend: Deterministic grading service that scores MCQs and True/False questions immediately upon submission. Marks attempts as `EVALUATED` (if fully objective) or `PENDING_MANUAL_GRADING` (if descriptive answers present).
  - Backend: Teacher manual grading endpoint (`POST /api/v1/lms/exams/attempts/{attempt_id}/grade`) with feedback and score overrides.
  - Frontend: Teacher evaluation console displaying student submissions, rubrics, input fields for awarded marks, and feedback notes.
  - Frontend: Student Result Breakdown component displaying overall score, pass/fail status, performance summary, and question review.
  - Integration with Course Sequential Progression: Unlocking next lesson once passing score is achieved.
- **Estimated Complexity**: High (Grading logic & sequential gating integration).

### **Stage 6.4.6.5: Final Examination Integration QA & System Audit**
- **Objective**: Comprehensive, read-only verification of the entire examination lifecycle across all roles, devices, localizations, and security boundaries.
- **Scope**: Verification only.
- **Deliverables**:
  - Full end-to-end audit: Question creation → Exam building → Student attempt → Auto/manual grading → Result publication → Classroom progression.
  - Anti-cheat audit: Verify zero answer leakage in network payloads, timer enforcement, and attempt idempotency.
  - Complete regression audit across existing courses, video playback, and payments.
  - Final QA Report.
- **Estimated Complexity**: Medium (Rigorous verification).

---

## 15. Stage Complexity & Dependency Matrix

| Stage | Focus | Estimated Complexity | Dependencies | Risk Level |
|---|---|---|---|---|
| **6.4.6.1** | Backend Data Architecture & Core APIs | **High** | None (Builds on existing Course/Enrollment models) | Low (New isolated tables) |
| **6.4.6.2** | Teacher Question Bank & Exam Builder UI | **Medium-High** | Stage 6.4.6.1 | Low (Frontend authoring) |
| **6.4.6.3** | Student Examination Taking & Classroom UI | **Medium-High** | Stage 6.4.6.1 | Low (Frontend student runner) |
| **6.4.6.4** | Auto-Grading Engine & Teacher Evaluation | **High** | Stages 6.4.6.1, 6.4.6.2, 6.4.6.3 | Medium (Classroom progression gating) |
| **6.4.6.5** | Final Integration QA & System Verification | **Medium** | All preceding stages | Very Low (Read-only QA) |

---

## 16. Confirmation of Non-Interference & Read-Only Audit

- **Files Changed**: **0 files modified**.
- **Database Schema**: **0 tables or migrations modified**.
- **Source Code**: **0 lines of application code altered**.
- **Commits**: **0 commits created**.
- **Integrity**: Existing video classroom, course catalog, teacher authoring, and payment systems remain completely unaffected and verified.
