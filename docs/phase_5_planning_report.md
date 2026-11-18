# Noorul Huda Academy — Phase 5: Course Management and LMS Engine
## Comprehensive Architectural Specification & Implementation Proposal

**Document Version:** 2.0.0 (Incorporating Academy Owner Decisions)  
**Status:** Architecture Blueprint Under Review — Planning Mode Active  
**Project:** Noorul Huda Academy (نور الہدیٰ اکیڈمی)  
**Current Milestone:** Phase 5 — Course Management and LMS Engine  

---

## 1. Executive Summary & Product Decisions

This revised specification incorporates all initial decisions confirmed by the academy leadership:

1. **Lesson Unlock Strategy:**
   - **Default:** `FLEXIBLE` access across all published lessons in an enrolled course.
   - **Optional:** `SEQUENTIAL` unlocking configurable at the course level by administrators.
   - **Mechanism:** Courses specify `unlock_mode: "FLEXIBLE" | "SEQUENTIAL"`. If sequential, the LMS verifies completion of lesson $N-1$ before unlocking lesson $N$.
2. **Video Provider Strategy:**
   - **Architecture:** 100% provider-independent abstraction layer (`IVideoProvider`).
   - **Providers:** Prepared for both **Bunny.net Stream** and **Cloudflare Stream**, with Bunny evaluated first for bandwidth and token security.
   - **Zero Vendor Lock-in & Zero Secrets:** No accounts or credentials added yet; local mock adapter used for development and automated testing.
   - **Public YouTube:** Strictly restricted to free preview lessons (`is_free_preview = True`).
3. **Resource Retention & Expiry:**
   - Protected PDFs and attachments remain accessible strictly while the student's enrollment is `ACTIVE` and unexpired.
   - Supports explicitly configured lifetime access (`expires_at IS NULL`).
   - Clear distinction: Server-side access termination blocks future downloads, API requests, and streaming tokens; files already downloaded by students to local disks cannot be revoked by the server.
4. **Implementation Gate:**
   - The project remains strictly in **planning mode**. No code, migrations, or git commits will be executed until this revised specification is formally reviewed and approved.

---

## 2. Course Management Architecture

```mermaid
flowchart LR
    subgraph Admin Management
        A1[Create Course: Starts in DRAFT] --> A2[Configure Unlock Mode: FLEXIBLE / SEQUENTIAL]
        A2 --> A3[Assign Instructor & Category]
        A3 --> A4[Add Trilingual Translations: ur, ar, en]
        A4 --> A5[Publish Course]
    end

    subgraph Lifecycle States
        DRAFT --> PUBLISHED
        PUBLISHED --> UNPUBLISHED
        UNPUBLISHED --> PUBLISHED
        PUBLISHED --> ARCHIVED
    end

    subgraph Student Discovery
        PUBLISHED --> S1[Public Course Catalog /courses]
        PUBLISHED --> S2[Dynamic Syllabus /courses/slug]
    end
```

### 2.1 Course Lifecycle State Machine
Courses operate under an explicit four-state lifecycle:
- **`DRAFT` (Initial State):** Course is invisible to students, omitted from the public catalog, search queries, and XML sitemaps. Fully editable by Admins, Academic Managers, and assigned Instructors.
- **`PUBLISHED`:** Publicly visible in `/[locale]/courses` and `/[locale]/courses/[slug]`. Students can submit pre-registration inquiries or enroll.
- **`UNPUBLISHED`:** Temporarily hidden from new public enrollments (e.g., cohort capacity reached). Enrolled students with active status retain access to completed content.
- **`ARCHIVED`:** Closed historical record. Content is read-only; new enrollments are rejected.

### 2.2 Course-Level Lesson Unlocking (`unlock_mode`)
- **`FLEXIBLE` (Default):** Students may jump between any published lesson within their enrolled course at their own pace.
- **`SEQUENTIAL` (Configurable by Admin):** Students must complete Lesson 1 before Lesson 2 unlocks.
  - Verification: When accessing Lesson $N$, the backend queries `lesson_progress` where `enrollment_id == student_enrollment.id` and `lesson_id == lesson_N_minus_1.id`. If `is_completed == False`, access is denied with `403 Forbidden` (`detail: "Please complete previous lesson before continuing"`).

### 2.3 Multilingual Translations & Categories
- Category model (`course_categories`) provides multilingual taxonomy (`title_ur`, `title_ar`, `title_en`).
- `CourseTranslation` stores trilingual titles, short descriptions, comprehensive overviews, and learning outcomes without duplicating core course metadata (slug, category, instructor, status, unlock mode).

---

## 3. Module & Lesson Management

### 3.1 Lesson Types
Each lesson specifies a `lesson_type`:
1. **`VIDEO`:** Accompanied by a protected video stream ticket and optional lecture notes.
2. **`TEXT`:** Rich reading lessons formatted in Markdown or HTML with full support for Arabic vowelization (Tashkeel).
3. **`HYBRID`:** Combines a video stream with comprehensive text explanations, vocabulary lists, and discussion prompts.
4. **`RESOURCE_ONLY`:** Supplementary study packets or reading charts without a lecture video.

### 3.2 Ordering & Prerequisites
- Modules are ordered by integer `order_index` within their parent course.
- Lessons are ordered by integer `order_index` within their parent module.
- Batch reordering endpoints (`PATCH /api/v1/courses/{id}/modules/reorder` and `PATCH /api/v1/modules/{id}/lessons/reorder`) accept ordered arrays of IDs, executing atomic database updates within a transaction.

---

## 4. Enrollment & Gating Engine

```mermaid
sequenceDiagram
    autonumber
    actor Student as Authenticated Student
    participant API as FastAPI Backend
    participant Auth as RBAC & Session Guard
    participant Gating as Enrollment & Access Service
    participant DB as Database

    Student->>API: GET /api/v1/student/lessons/{lesson_id}/video-ticket
    API->>Auth: Verify HttpOnly JWT & CSRF
    Auth-->>API: User Verified (STUDENT role)
    API->>Gating: check_lesson_access(user_id, lesson_id)
    
    Gating->>DB: Query Lesson, Course, and Enrollment
    alt Lesson is Free Preview
        Gating-->>API: Access Granted (Preview Mode)
    else No Enrollment Record
        Gating-->>API: 403 Forbidden ("Enrollment required")
    else Enrollment status != ACTIVE
        Gating-->>API: 403 Forbidden ("Payment verification pending")
    else Enrollment has Expired (now > expires_at)
        Gating-->>API: 403 Forbidden ("Course enrollment expired")
    else Course is SEQUENTIAL and Previous Incomplete
        Gating-->>API: 403 Forbidden ("Complete previous lesson first")
    else Access Validated
        Gating-->>API: Access Granted
        API->>API: Generate short-lived signed video ticket (TTL=2h)
        API-->>Student: 200 OK with Playback Manifest
    end
```

### 4.1 Enrollment Expiry & Lifetime Access Logic
- **`enrolled_at`:** Timestamp when student enrollment became `ACTIVE`.
- **`expires_at`:** 
  - Standard cohort enrollment: `enrolled_at + (course.duration_weeks * 7 days) + grace_period`.
  - **Lifetime Access:** If a course or student has lifetime access, `expires_at = NULL`. The gating engine treats `expires_at IS NULL` as perpetual access.
- **Immediate Server-Side Termination:** When `datetime.now(timezone.utc) > expires_at`, all subsequent calls to generate video stream tickets, fetch lesson texts, or download attachments immediately return `403 Forbidden`.

### 4.2 Payment Verification Linkage
- Public student enrollment requests create an `Enrollment` with `status = "PENDING_PAYMENT"`.
- Students in `PENDING_PAYMENT` state have zero access to protected lessons.
- In Phase 7 (Payment & Finance), upon administrator verification of a manual payment receipt (JazzCash/EasyPaisa/Bank), the enrollment status transitions to `ACTIVE`, activating access.

---

## 5. Provider-Independent Video Abstraction

To ensure complete independence from third-party streaming services, all video operations are decoupled behind `BaseVideoProvider`:

```mermaid
classDiagram
    class BaseVideoProvider {
        <<interface>>
        +generate_playback_ticket(video_id, user_id, client_ip, expiry_seconds) VideoPlaybackTicket
        +validate_provider_configuration() bool
    }
    class BunnyStreamProvider {
        -token_key: str
        -library_id: str
        +generate_playback_ticket() VideoPlaybackTicket
    }
    class CloudflareStreamProvider {
        -signing_key_id: str
        -jwk_private_key: str
        +generate_playback_ticket() VideoPlaybackTicket
    }
    class YouTubePublicProvider {
        +generate_playback_ticket() VideoPlaybackTicket
    }
    class LocalMockVideoProvider {
        +generate_playback_ticket() VideoPlaybackTicket
    }

    BaseVideoProvider <|-- BunnyStreamProvider
    BaseVideoProvider <|-- CloudflareStreamProvider
    BaseVideoProvider <|-- YouTubePublicProvider
    BaseVideoProvider <|-- LocalMockVideoProvider
```

### 5.1 Token Cryptography & Expiry

#### Bunny.net Stream Token Algorithm
- **Signature Formula:**
  $$\text{Token} = \text{SHA256}(\text{TokenKey} + \text{VideoID} + \text{ExpiresTimestamp} + \text{ClientIP})$$
- **Playback URL:** `https://iframe.mediadelivery.net/embed/{library_id}/{video_id}?token={Token}&expires={ExpiresTimestamp}`
- **Expiry:** Strict 2-hour window. Replaying expired tokens yields HTTP 403 at Bunny CDN edge.

#### Cloudflare Stream Signed JWT Algorithm
- **Signature Formula:** RS256 / HS256 signed JWT with claims `sub: video_id`, `exp: now + 7200`, `accessRules: [ip_restriction]`.
- **Playback URL:** `https://customer-{subdomain}.cloudflarestream.com/{signed_jwt}/manifest/video.m3u8`

#### YouTube Public Guard
- YouTube is used **only** when `lesson.is_free_preview == True`.
- Attempting to set `video_provider = "youtube"` on a paid/protected lesson triggers a validation error: `"YouTube cannot be used for protected course content."`

#### Development Mock Provider
- For testing before purchasing external services, emits signed local playback tickets with dummy HTML5 video fixtures.

---

## 6. Protected Resource & Attachment Security

### 6.1 Server-Side Gating vs. Client Storage
- **Server-Side Revocation:** When an enrollment expires or is suspended, the student can no longer request files or generate download streams from the platform.
- **Downloaded Files Boundary:** Files already saved to a student's personal computer or phone cannot be deleted or revoked by the server. This technical reality is documented honestly in academy policy.

### 6.2 Secure Delivery Engine
- **Private Storage:** Files reside in `backend/storage/protected/courses/{course_id}/`.
- **Zero Direct URLs:** The directory is never mounted publicly.
- **Endpoint:** `GET /api/v1/student/resources/{resource_id}/download`
  - Validates active enrollment and course access.
  - Validates file existence and MIME type (`application/pdf`, `application/zip`, images).
  - Streams file with `Content-Disposition: attachment; filename="..."` and `X-Content-Type-Options: nosniff`.
  - Increments `download_count` and creates an `AuditLog` entry.

---

## 7. Role-Based Access Control (RBAC) Permission Matrix

The 7 roles in Noorul Huda Academy interact with LMS features under strict backend authorization:

| LMS Operation | Super Admin | Admin | Academic Manager | Content Manager | Teacher | Student | Finance Manager |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Create Course** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Edit Course Settings** | ✅ | ✅ | ✅ | ❌ | ✅ (Own) | ❌ | ❌ |
| **Change Unlock Mode** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Publish / Archive Course** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create / Reorder Modules**| ✅ | ✅ | ✅ | ✅ (Drafts)| ✅ (Own) | ❌ | ❌ |
| **Create / Edit Lessons** | ✅ | ✅ | ✅ | ✅ (Drafts)| ✅ (Own) | ❌ | ❌ |
| **Upload Protected Files** | ✅ | ✅ | ✅ | ✅ | ✅ (Own) | ❌ | ❌ |
| **View Free Preview Lesson**| ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (Public)| ✅ |
| **View Protected Video Stream**| ✅ | ✅ | ✅ | ✅ | ✅ (Own) | ✅ (Active) | ❌ |
| **Download Protected PDF** | ✅ | ✅ | ✅ | ✅ | ✅ (Own) | ✅ (Active) | ❌ |
| **Track Own Lesson Progress**| ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (Active) | ❌ |
| **View Student Progress** | ✅ | ✅ | ✅ | ❌ | ✅ (Own) | ❌ | ❌ |

---

## 8. Database Schema Compatibility & Non-Destructive Migration

### 8.1 Existing Phase 2 Models Preserved
All existing columns, relationships, and foreign keys in `courses`, `course_translations`, `modules`, `lessons`, `lesson_resources`, `lesson_progress`, and `enrollments` are preserved with 100% backward compatibility.

### 8.2 Non-Destructive Column Additions

| Table | Added Column | Type | Default | Nullable | Rationale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `courses` | `status` | `String(30)` | `"DRAFT"` | No | Formalizes lifecycle (`DRAFT`, `PUBLISHED`, `UNPUBLISHED`, `ARCHIVED`). |
| `courses` | `unlock_mode` | `String(20)` | `"FLEXIBLE"` | No | Configurable lesson unlock strategy per academy owner decision. |
| `lessons` | `lesson_type` | `String(30)` | `"VIDEO"` | No | Distinguishes video, text, hybrid, and resource lessons. |
| `lessons` | `content_ur` | `Text` | `None` | Yes | Urdu lecture notes and text lesson body. |
| `lessons` | `content_ar` | `Text` | `None` | Yes | Arabic lecture notes with Tashkeel. |
| `lessons` | `content_en` | `Text` | `None` | Yes | English lecture notes and translation. |
| `lessons` | `is_published` | `Boolean` | `True` | No | Allows instructors to draft lessons inside active courses. |
| `lessons` | `prerequisite_lesson_id` | `String(36)` | `None` | Yes | FK to `lessons.id` for granular prerequisite chains. |
| `lesson_resources` | `is_protected` | `Boolean` | `True` | No | Distinguishes public handouts from enrollment-gated materials. |
| `lesson_resources` | `download_count` | `Integer` | `0` | No | Usage analytics for curriculum managers. |

### 8.3 Alembic Migration Strategy
- Migration script: `add_phase5_lms_curriculum_enhancements.py`
- All column additions supply safe default values or are nullable, ensuring zero data corruption and zero downtime.

---

## 9. API Design & Proposed Endpoints

### 9.1 Course & Curriculum Management Endpoints (Staff)

```
POST   /api/v1/courses                                # Create course (starts in DRAFT)
GET    /api/v1/courses                                # List courses with filter by status/category
GET    /api/v1/courses/{id}                           # Detailed course admin view
PUT    /api/v1/courses/{id}                           # Update course settings, instructor, unlock_mode
PATCH  /api/v1/courses/{id}/status                    # Transition lifecycle status (DRAFT/PUBLISHED/etc.)
POST   /api/v1/courses/{id}/translations              # Add or update localized translations
POST   /api/v1/courses/{id}/modules                   # Create module in course
PUT    /api/v1/modules/{id}                           # Edit module titles
PATCH  /api/v1/courses/{id}/modules/reorder           # Batch reorder modules (atomic)
POST   /api/v1/modules/{id}/lessons                   # Create lesson in module
PUT    /api/v1/lessons/{id}                           # Update lesson content, video ID, or preview flag
PATCH  /api/v1/modules/{id}/lessons/reorder           # Batch reorder lessons (atomic)
POST   /api/v1/lessons/{id}/resources                 # Upload protected attachment file
DELETE /api/v1/resources/{id}                         # Delete attached resource
```

### 9.2 Student Learning & LMS Consumption Endpoints

```
GET    /api/v1/student/courses/{id}/curriculum        # Fetch curriculum tree with locked/unlocked badges
GET    /api/v1/student/lessons/{id}                   # Get lesson text content and overview (gated)
GET    /api/v1/student/lessons/{id}/video-ticket      # Get signed 2h playback ticket (gated)
GET    /api/v1/student/resources/{id}/download        # Stream protected attachment file (gated)
POST   /api/v1/student/lessons/{id}/progress          # Update playback seconds or mark completed
GET    /api/v1/student/courses/{id}/progress          # Get overall course completion percentage
```

---

## 10. Security & Regression Testing Strategy

A dedicated test suite `backend/tests/test_lms_engine.py` will execute 12 automated verification scenarios:

1. **Anonymous Protected Lesson Block:** Anonymous request to `/video-ticket` yields `401 Unauthorized`.
2. **Unenrolled Student Block:** Authenticated student without enrollment yields `403 Forbidden`.
3. **Pending Payment Gating:** Student with `PENDING_PAYMENT` status yields `403 Forbidden`.
4. **Expired Enrollment Access Revocation:** Student with `expires_at < now` yields `403 Forbidden`.
5. **Lifetime Access Exemption:** Student with `expires_at = NULL` successfully receives video ticket.
6. **Sequential Lesson Lock:** In a `SEQUENTIAL` course, attempting to access Lesson 2 before Lesson 1 is completed yields `403 Forbidden`.
7. **Flexible Access Unlocking:** In a `FLEXIBLE` course, student accesses Lesson 2 without completing Lesson 1 $\rightarrow$ `200 OK`.
8. **Free Preview Public Access:** Anyone (including anonymous callers) accesses a lesson with `is_free_preview = True` $\rightarrow$ `200 OK`.
9. **Unpublished Course Concealment:** Student requests curriculum of a `DRAFT` course $\rightarrow$ `404 Not Found` (prevents information enumeration).
10. **Protected Resource Download Gating:** Unenrolled user attempting download of `LessonResource` $\rightarrow$ `403 Forbidden`.
11. **Malicious File Upload Rejection:** Staff uploads an executable file (`.exe` or `.sh`) $\rightarrow$ `422 Unprocessable Entity`.
12. **Teacher Cross-Course Isolation:** Teacher assigned to Course A cannot edit or reorder lessons in Course B $\rightarrow$ `403 Forbidden`.

Additionally, the existing 23 Pytest tests and the 76-page Next.js production build will be verified to guarantee zero regression.

---

## 11. Implementation Sequence

Upon receiving your explicit approval, implementation will proceed in 6 small, verified stages:

- **Stage 5.1:** Non-destructive Alembic migration for model enhancements (`unlock_mode`, `status`, `lesson_type`, text bodies).
- **Stage 5.2:** Provider-independent video abstraction engine (`BaseVideoProvider`, `BunnyStreamProvider`, `CloudflareStreamProvider`, `YouTubePublicProvider`, `LocalMockVideoProvider`).
- **Stage 5.3:** Protected storage and streaming attachment service.
- **Stage 5.4:** Staff & Admin course/module/lesson management endpoints with RBAC enforcement.
- **Stage 5.5:** Student curriculum consumption, enrollment gating, and progress tracking endpoints.
- **Stage 5.6:** Complete automated Pytest verification suite and report generation.
