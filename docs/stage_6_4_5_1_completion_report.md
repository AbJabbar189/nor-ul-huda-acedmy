# Stage 6.4.5.1 — Backend Public Course Catalog & Detail APIs Completion Report

**Project:** Noorul Huda Academy LMS  
**Stage:** Stage 6.4.5.1 — Backend Public Course Catalog & Detail APIs  
**Base Commit:** `cb7f5b1` (`feat(lms): implement Stage 6.4.4.4 admin course lifecycle management`)  
**Timestamp:** 2026-11-20T18:45:00+05:00  
**Status:** **COMPLETED & FULLY VERIFIED (108 Backend Tests Passing, 102 Frontend Tests Passing)**

---

## 1. Executive Summary

Stage 6.4.5.1 implements secure, high-performance, public backend APIs that bridge the existing Admin-managed course publishing lifecycle with public discovery.

Prior to this stage, published LMS courses existed in the database and could be consumed in the classroom (`/classroom/[courseId]`), but the public frontend catalog (`/[locale]/courses`) was limited to hardcoded static translations. This stage creates the secure backend foundation for dynamic public discovery and course inspection without exposing internal administrative metadata, unpublished drafts, or protected course contents.

---

## 2. API Endpoints Specification

### 2.1 Public Course Catalog Listing

`GET /api/v1/lms/courses`

Publicly accessible endpoint returning a paginated catalog of published courses.

#### Query Parameters:
| Parameter | Type | Required | Default | Validation / Constraints | Description |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `page` | `integer` | No | `1` | `ge=1` | Page number (1-indexed). |
| `page_size` | `integer` | No | `12` | `ge=1, le=50` | Items per page (max 50). |
| `search` | `string` | No | `None` | `max_length=100` | Substring search across course slug or localized titles. |
| `category_slug` | `string` | No | `None` | `max_length=100` | Filter by category slug. |
| `level` | `string` | No | `None` | `max_length=50` | Filter by course difficulty level (e.g. `Foundational`). |
| `locale` | `string` | No | `"ur"` | `pattern=r"^(ur\|ar\|en)$"` | Preferred response locale (`ur`, `ar`, or `en`). |

#### Response Schema (`CourseListResponse`):
```json
{
  "items": [
    {
      "id": "12ea81d2-f71a-4889-8eba-6c2327ec50b9",
      "slug": "spoken-arabic-foundations",
      "title": "عربی بول چال",
      "title_ur": "عربی بول چال",
      "title_ar": "المحادثة العربية",
      "title_en": "Spoken Arabic Foundations",
      "short_description": "روزمرہ گفتگو کی عملی مشق",
      "category": {
        "id": "cat-uuid",
        "slug": "arabic-language",
        "title_ur": "عربی زبان",
        "title_ar": "اللغة العربية",
        "title_en": "Arabic Language",
        "title": "عربی زبان"
      },
      "level": "Foundational",
      "duration_weeks": 12,
      "price_pkr": 5000.0,
      "discount_price_pkr": 4000.0,
      "currency": "PKR",
      "instructor_name": "Shaykh Abdullah",
      "modules_count": 4,
      "lessons_count": 24,
      "has_free_preview": true,
      "unlock_mode": "FLEXIBLE",
      "available_locales": ["ar", "en", "ur"],
      "created_at": "2026-11-20T12:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 12,
  "total_pages": 1
}
```

---

### 2.2 Public Course Detail & Curriculum Outline

`GET /api/v1/lms/courses/{slug}`

Publicly accessible endpoint returning comprehensive metadata and curriculum outline for a published course.

#### Path & Query Parameters:
| Parameter | Location | Type | Required | Default | Validation | Description |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `slug` | Path | `string` | Yes | - | Alphanumeric hyphenated slug | Unique course identifier. |
| `locale` | Query | `string` | No | `"ur"` | `pattern=r"^(ur\|ar\|en)$"` | Preferred response locale. |

#### Response Schema (`CourseDetailPublic`):
```json
{
  "id": "12ea81d2-f71a-4889-8eba-6c2327ec50b9",
  "slug": "spoken-arabic-foundations",
  "title": "عربی بول چال",
  "title_ur": "عربی بول چال",
  "title_ar": "المحادثة العربية",
  "title_en": "Spoken Arabic Foundations",
  "short_description": "روزمرہ گفتگو کی عملی مشق",
  "full_description": "عربی زبان میں تفصیلی گفتگو، لغت اور صوتیات کا مکمل تعارف۔",
  "highlights": [
    "روزمرہ تعبیرات اور جملے",
    "صوتیات اور تلفظ کی درستگی"
  ],
  "category": {
    "id": "cat-uuid",
    "slug": "arabic-language",
    "title_ur": "عربی زبان",
    "title_ar": "اللغة العربية",
    "title_en": "Arabic Language",
    "title": "عربی زبان"
  },
  "level": "Foundational",
  "duration_weeks": 12,
  "price_pkr": 5000.0,
  "discount_price_pkr": 4000.0,
  "currency": "PKR",
  "instructor_name": "Shaykh Abdullah",
  "unlock_mode": "FLEXIBLE",
  "total_modules": 1,
  "total_lessons": 2,
  "has_free_preview": true,
  "available_locales": ["ar", "en", "ur"],
  "created_at": "2026-11-20T12:00:00Z",
  "modules": [
    {
      "id": "mod-uuid",
      "order_index": 0,
      "title": "ماڈیول اول",
      "title_ur": "ماڈیول اول",
      "title_ar": "الوحدة الأولى",
      "title_en": "Module One",
      "lessons": [
        {
          "id": "les-uuid-1",
          "order_index": 0,
          "title": "سبق ۱: تعارف",
          "title_ur": "سبق ۱: تعارف",
          "title_ar": "الدرس الأول: التعارف",
          "title_en": "Lesson 1: Introduction",
          "lesson_type": "VIDEO",
          "duration_seconds": 600,
          "is_free_preview": true
        },
        {
          "id": "les-uuid-2",
          "order_index": 1,
          "title": "سبق ۲: بنیادی قواعد",
          "title_ur": "سبق ۲: بنیادی قواعد",
          "title_ar": "الدرس الثاني: القواعد الأساسية",
          "title_en": "Lesson 2: Basic Rules",
          "lesson_type": "VIDEO",
          "duration_seconds": 1200,
          "is_free_preview": false
        }
      ]
    }
  ]
}
```

---

## 3. Security, Privacy & Content Protection Audit

1. **Publication Visibility Gating:**
   - Both endpoints enforce `Course.status == "PUBLISHED"` and `Course.is_published == True` directly in SQL WHERE clauses.
   - Courses in `DRAFT`, `PENDING_REVIEW`, `CHANGES_REQUESTED`, `APPROVED` (unbaked), `UNPUBLISHED`, or `ARCHIVED` states are excluded from the catalog and return `404 Not Found` on the detail endpoint.
2. **Anti-Enumeration 404 Response:**
   - Non-published courses and non-existent courses return identical JSON: `{"detail": "Course not found"}`.
   - Attackers cannot probe slugs to determine if an unpublished draft or under-review course exists.
3. **Curriculum Outline Protection:**
   - Only published lessons (`Lesson.is_published == True`) are included in the public curriculum outline. If an instructor drafts a new lesson inside an active course, it remains concealed until published.
4. **Zero Sensitive Field Exposure:**
   - The response schemas completely omit:
     - `review_status`, `review_feedback`, `reviewed_by_id`, `reviewed_at`.
     - Instructor authentication credentials, emails, phone numbers, password hashes.
     - Lesson content body (`content_ur`, `content_ar`, `content_en`).
     - Video provider credentials (`video_id`, `video_provider`, playback tokens).
     - Protected file attachment paths and download URLs.

---

## 4. Localization & Fallback Rules

- **Trilingual Support:** Native handling for Urdu (`ur`), Arabic (`ar`), and English (`en`).
- **Prioritized Title & Description Fallback:**
  When a caller requests a locale:
  1. Preferred locale translation (if non-empty).
  2. Fallback to `ur` &rarr; `en` &rarr; `ar`.
  3. Last resort fallback to `course.slug`.
- **RTL Integrity:** Urdu and Arabic strings are returned unmodified, preserving bidirectional rendering and Arabic script shaping.
- **Explicit Trilingual Title Keys:** In addition to the resolved `title`, each item contains `title_ur`, `title_ar`, `title_en` so frontend components can render trilingual titles without re-fetching.

---

## 5. Query Performance & Anti-N+1 Strategy

- **Eager Loading:** Catalog queries use `selectinload` for `Course.translations`, `Course.category`, and `Course.modules.selectinload(Module.lessons)`.
- **Instructor Name Resolution:** `Course` outerjoins `User` on `Course.instructor_id == User.id` to retrieve `User.full_name` in the primary query, eliminating separate user queries.
- **Batched Execution:** Even for 50 courses per page, SQLAlchemy executes only 4-5 batched queries rather than `1 + N * 3` queries.
- **Deterministic Sorting:** Results are consistently ordered by `Course.created_at.desc(), Course.id.asc()`, and curriculum outlines are sorted by `Module.order_index` and `Lesson.order_index`.

---

## 6. Automated Test Suite Results

### 6.1 Dedicated Public Catalog Test Suite
`pytest -v tests/test_stage_6_4_5_1_public_catalog.py`
- `test_public_catalog_returns_published_courses` &rarr; **PASSED**
- `test_public_catalog_excludes_non_published_courses` &rarr; **PASSED**
- `test_public_catalog_pagination` &rarr; **PASSED**
- `test_public_catalog_pagination_boundary_validation` &rarr; **PASSED**
- `test_public_catalog_search_and_filters` &rarr; **PASSED**
- `test_public_catalog_no_sensitive_data_exposure` &rarr; **PASSED**
- `test_public_course_detail_published_success` &rarr; **PASSED**
- `test_public_course_detail_404_for_non_published_courses` &rarr; **PASSED**
- `test_public_course_detail_curriculum_ordering_and_published_lessons_only` &rarr; **PASSED**
- `test_public_course_detail_protected_content_concealment` &rarr; **PASSED**
- `test_public_course_detail_localization_fallback` &rarr; **PASSED**

**Result:** **11 passed in 1.80s**

### 6.2 Full Backend Regression Suite
`pytest -q`
- **Total Tests:** **108 passed, 2 skipped, 0 failed** in 41.40s.
- 0 regressions introduced.

### 6.3 Frontend Regression Suite
`node --test "src/**/*.test.mjs"`
- **Total Tests:** **102 passed, 0 failed** across 11 suites in 1.21s.

---

## 7. Known Limitations & Roadmap Alignment

1. **Frontend Catalog Connection (Stage 6.4.5.2):** The frontend catalog page (`/[locale]/courses`) currently still renders static dictionary items. In Stage 6.4.5.2, `/[locale]/courses` will be connected to `GET /api/v1/lms/courses`.
2. **Frontend Course Detail Connection (Stage 6.4.5.3):** The frontend course detail page (`/[locale]/courses/[slug]`) currently has hardcoded static params. In Stage 6.4.5.3, it will be connected to `GET /api/v1/lms/courses/{slug}`.
3. **Student Enrollment Workflow (Stage 6.4.5.4):** Enrollment creation (`POST /enroll`) and checkout flows will be implemented in Stage 6.4.5.4.
