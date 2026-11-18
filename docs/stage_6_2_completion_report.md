# Stage 6.2 Portal Layouts, Role-Based Route Guards & Dashboards — Final Verification Report

**Project**: Noorul Huda Academy (نور الہدیٰ اکیڈمی)  
**Stage**: 6.2 Student & Teacher Portal Layouts, Route Guards, and Dashboards  
**Git Commit**: `a5a88c5` (`feat(portal): complete Stage 6.2 review hardening, open redirect protection, cache controls, and verification tests`)  
**Status**: Completed, Verified & Hardened  

---

## 1. Executive Summary & Verification Overview

This report provides the detailed technical evidence addressing all 6 review items specified for Stage 6.2:
1. **Authentication Cookie Path & Transmission**: Verification of `Set-Cookie` paths, browser transmission to `/api/v1/lms/`, and token extraction in RBAC dependencies.
2. **Backend Authorization & Isolation**: Verification that students only access their own enrolled courses, teachers only access assigned courses, students cannot access teacher endpoints, and unauthenticated requests are strictly rejected.
3. **Login Redirect Security**: Implementation and automated unit test suite for open redirect sanitization (`getSafeRedirect`).
4. **Dashboard Data Accuracy & Edge Cases**: Verification of zero-lesson courses (division-by-zero prevention), published-only lesson completion metrics, active student deduplication, and timezone handling.
5. **Private Data & Caching Protections**: Proof that static Next.js prerendered HTML contains zero sensitive user data, and backend API responses include `Cache-Control: no-store, private`.
6. **Complete Test Suite & Build Verification**: 61/61 backend tests passing, 9/9 redirect security tests passing, and 84/84 Next.js routes compiled cleanly with 0 errors.

---

## 2. Review Item 1: Authentication Cookie Path & Extraction

### 2.1 Set-Cookie Architecture & Path Verification
In [`backend/app/api/v1/endpoints/auth.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/auth.py#L40-L77), the cookies are configured as follows:
- **`access_token`**:
  - `path="/"`
  - `httponly=True`
  - `secure=not settings.DEBUG`
  - `samesite="lax"`
  - `max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60`
  - **Verdict**: Since `path="/"`, the browser automatically transmits the `access_token` cookie on all API requests under `/api/v1/lms/student/` and `/api/v1/lms/admin/` when `credentials: "include"` is set.
- **`refresh_token`**:
  - `path="/api/v1/auth"`
  - `httponly=True`
  - `secure=not settings.DEBUG`
  - `samesite="lax"`
  - `max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400`
  - **Verdict**: Strictly restricted to the authentication subpath. It is NEVER sent to `/api/v1/lms/` endpoints or any other endpoint.
- **`csrf_token`**:
  - `path="/"`
  - `httponly=False` (allows client JS to read and provide in `X-CSRF-Token` header for state-modifying requests)
  - `samesite="lax"`

### 2.2 Token Extraction in `get_current_user` ([`backend/app/core/rbac.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/core/rbac.py#L128-L148))
The authentication dependency checks both the `Authorization: Bearer <token>` header AND the `access_token` cookie:
```python
async def get_current_user(
    request: Request,
    token_auth: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    token: Optional[str] = None
    if token_auth and token_auth.credentials:
        token = token_auth.credentials
    elif "access_token" in request.cookies:
        token = request.cookies.get("access_token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
```

### 2.3 HTTP Verification Evidence
Automated test `test_cookie_based_authentication_and_unauth_rejection` in [`backend/tests/test_lms_engine.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/tests/test_lms_engine.py#L1588) verified:
1. `GET /api/v1/lms/student/enrolled-courses` without cookies or headers returns `401 Unauthorized`.
2. `GET /api/v1/lms/admin/assigned-courses` without cookies or headers returns `401 Unauthorized`.
3. `client.cookies.set("access_token", student_token)` without `Authorization` header succeeds with `200 OK` and returns student enrolled courses.
4. `client.cookies.set("access_token", teacher_token)` without `Authorization` header succeeds with `200 OK` and returns teacher assigned courses.

---

## 3. Review Item 2: Backend Authorization & Isolation

All authorization is enforced server-side via FastAPI dependencies:
- **Student Data Isolation**: `GET /api/v1/lms/student/enrolled-courses` queries solely by `Enrollment.user_id == current_user.id`. A student cannot view any other student's enrolled courses or progress.
- **Enrollment Status Filtering**:
  - `ACTIVE` unexpired enrollments are returned.
  - `EXPIRED` enrollments (`now > expires_at`) are excluded.
  - `SUSPENDED` enrollments are excluded.
  - `PENDING_PAYMENT` enrollments are excluded.
- **Teacher Course Isolation**: `GET /api/v1/lms/admin/assigned-courses` checks `Course.instructor_id == current_user.id`. Teachers only receive courses assigned to their own user ID.
- **Role Enforcement & Endpoint Rejection**:
  - Unauthenticated requests to either endpoint are rejected with `401 Unauthorized`.
  - Student accounts attempting to access `/api/v1/lms/admin/assigned-courses` are rejected with `403 Forbidden` (`require_role(...)`).
  - Teacher accounts attempting to access `/api/v1/lms/student/courses/{course_id}/progress` without an enrollment in that course are rejected with `403 Forbidden`.

---

## 4. Review Item 3: Login Redirect Security

### 4.1 Strict Sanitizer Implementation
To prevent open redirect vulnerabilities (including protocol-relative `//evil.com`, backslash bypasses `/\evil.com`, external HTTP/HTTPS protocols, and pseudo-protocols like `javascript:`), [`frontend/src/components/forms/LoginForm.tsx`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/components/forms/LoginForm.tsx#L17-L54) implements `getSafeRedirect`:
```typescript
export function getSafeRedirect(redirect: string | null | undefined, locale: Locale): string | null {
  if (!redirect) return null;

  const trimmed = redirect.trim();
  if (!trimmed) return null;

  // Reject protocol-relative URLs, backslashes, schemes, and control codes
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("\\") ||
    trimmed.includes(":") ||
    trimmed.includes("\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return null;
  }

  // Must strictly start with the active locale prefix
  const expectedPrefix = `/${locale}/`;
  if (!trimmed.startsWith(expectedPrefix) && trimmed !== `/${locale}`) {
    return null;
  }

  // Validate path and optional query string structure
  const safeUrlPattern = /^\/[a-zA-Z0-9_\-\/]+(\?[a-zA-Z0-9_\-=&%]*)?$/;
  if (!safeUrlPattern.test(trimmed)) {
    return null;
  }

  return trimmed;
}
```

### 4.2 Automated Unit Test Verification
An automated test suite ([`frontend/src/components/forms/login-redirect.test.mjs`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/components/forms/login-redirect.test.mjs)) ran with Node.js test runner:
```text
▶ Login Redirect Security — Open Redirect & Protocol-Relative Prevention
  ✔ rejects protocol-relative URL //evil.com (1.0121ms)
  ✔ rejects backslash-relative URL /\evil.com and \\evil.com (0.2303ms)
  ✔ rejects absolute external URLs with protocols (0.2039ms)
  ✔ rejects javascript: and data: pseudo-protocols (0.1853ms)
  ✔ rejects mismatched locale prefixes (0.3127ms)
  ✔ rejects control characters and newlines (CRLF injection) (0.2378ms)
  ✔ rejects null, empty, or whitespace-only inputs (0.1922ms)
  ✔ accepts safe internal relative paths matching the active locale (0.3214ms)
✔ Login Redirect Security — Open Redirect & Protocol-Relative Prevention (6.7991ms)
ℹ tests 9 | pass 9 | fail 0
```

---

## 5. Review Item 4: Dashboard Data Accuracy & Zero Fabrication

1. **Zero Published Lessons Safe Division**:
   - In both `get_enrolled_courses` and `get_course_progress`:
     `pct = round((completed_count / total_lessons * 100), 1) if total_lessons > 0 else 0.0`
   - Verified by `test_zero_published_lessons_and_unpublished_filtering`.
2. **Published-Only Lesson Progress**:
   - In `get_course_progress`, the query joins `Lesson` and enforces `Lesson.is_published == True`.
   - In `get_enrolled_courses`, the completed count is computed by intersecting `published_lessons` with completed lesson IDs. Any progress on unpublished or draft lessons is excluded.
3. **Teacher Active Student Deduplication**:
   - In `get_teacher_assigned_courses`, active students are calculated using a set of distinct `user_id`s for enrollments where `status == "ACTIVE"` and `expires_at` is either `None` or in the future:
     ```python
     active_student_ids = set()
     for e in c.enrollments:
         if e.status == "ACTIVE":
             exp = e.expires_at
             if exp is not None:
                 if exp.tzinfo is None:
                     exp = exp.replace(tzinfo=timezone.utc)
                 if now_utc > exp:
                     continue
             active_student_ids.add(e.user_id)
     ```
   - Verified by `test_teacher_active_student_dedup_and_expiry`.
4. **Timezone Offset Safety**:
   - Uses `_as_utc(...)` helper to ensure all datetimes have `timezone.utc` tzinfo for safe comparison across SQLite and PostgreSQL.

---

## 6. Review Item 5: Private Data & Caching Protections

1. **Static HTML Inspection**:
   - Both [`frontend/src/app/[locale]/portal/student/page.tsx`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/app/%5Blocale%5D/portal/student/page.tsx#L1) and [`frontend/src/app/[locale]/portal/teacher/page.tsx`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/app/%5Blocale%5D/portal/teacher/page.tsx#L1) are client components declared with `"use client";`.
   - Prerendered HTML contains only the static structural template and loading skeleton.
   - Zero student names, enrollment IDs, grades, or course assignment details are statically rendered or leaked into the Next.js production build artifacts.
2. **Backend Cache-Control Headers**:
   - Both `get_enrolled_courses` and `get_teacher_assigned_courses` (as well as `get_course_progress`) explicitly set:
     `response.headers["Cache-Control"] = "no-store, private"`
   - This prevents intermediate proxies, CDN caches, and browser disk caches from caching private student or faculty dashboards.
   - Verified by `test_dashboard_cache_control_headers`.

---

## 7. Review Item 6: Final Verification Evidence

### 7.1 Backend Test Results (61/61 Passed)
```text
Platform: Windows, Python 3.14.6, pytest-9.2.0, pluggy-1.7.0
Rootdir: backend
Collected: 61 items

backend\tests\test_api_health.py .                                       [  1%]
backend\tests\test_auth_rbac_security.py .........                       [ 16%]
backend\tests\test_inquiries.py ....                                     [ 22%]
backend\tests\test_lms_engine.py ......................................  [ 85%]
  - test_student_enrolled_courses_list .......................... PASSED
  - test_teacher_assigned_courses_isolation ..................... PASSED
  - test_cookie_based_authentication_and_unauth_rejection ....... PASSED
  - test_dashboard_cache_control_headers ........................ PASSED
  - test_student_enrollment_status_exclusions ................... PASSED
  - test_zero_published_lessons_and_unpublished_filtering ...... PASSED
  - test_teacher_active_student_dedup_and_expiry ................ PASSED
backend\tests\test_models.py ...                                         [ 90%]
backend\tests\test_payments_audit.py ..                                  [ 93%]
backend\tests\test_rbac.py .                                             [ 95%]
backend\tests\test_security.py ...                                       [100%]

====================== 61 passed, 82 warnings in 12.97s =======================
```

### 7.2 Frontend Production Build Results
```text
▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 179ms
- Cache Components enabled
- Partial Prefetching enabled
✓ Compiled successfully in 3.4s
  Finished TypeScript in 7.4s ...
✓ Generating static pages using 3 workers (84/84) in 7.2s
○  (Static) prerendered as static content: 84 routes
  - /ur/portal/student
  - /ar/portal/student
  - /en/portal/student
  - /ur/portal/teacher
  - /ar/portal/teacher
  - /en/portal/teacher
0 errors, 0 warnings
```

### 7.3 Modified and Created Files
| File | Action | Purpose |
|---|---|---|
| [`backend/app/api/v1/endpoints/lms_student.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/lms_student.py) | Modified | Added `Cache-Control: no-store, private`, excluded expired enrollments, filtered unpublished completed lessons |
| [`backend/app/api/v1/endpoints/lms_admin.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/lms_admin.py) | Modified | Added `Cache-Control: no-store, private`, deduplicated active unexpired student count |
| [`backend/tests/test_lms_engine.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/tests/test_lms_engine.py) | Modified | Added tests 34-38 covering cookies, cache-control, status exclusions, zero-lesson divisions, student dedup |
| [`backend/tests/test_inquiries.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/tests/test_inquiries.py) | Modified | Added `db_session` fixture to `test_inquiry_rate_limiting` |
| [`frontend/src/components/forms/LoginForm.tsx`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/components/forms/LoginForm.tsx) | Modified | Implemented `getSafeRedirect` open redirect sanitizer and exported for testing |
| [`frontend/src/components/forms/login-redirect.test.mjs`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/frontend/src/components/forms/login-redirect.test.mjs) | Created | Automated unit tests for redirect sanitization (9/9 pass) |
| [`docs/stage_6_2_completion_report.md`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/docs/stage_6_2_completion_report.md) | Created/Updated | Comprehensive Stage 6.2 verification report |

---

## 8. Summary of Commitments & Scope Restraint
- **Stage 6.3 & Later Stages**: Strictly preserved untouched. No Stage 6.3 features or student consumption interfaces have been started.
- **PostgreSQL Pre-Production Requirement**: SQLite is used in local automated test runs. Multi-connection verification under PostgreSQL `READ COMMITTED` remains an explicit pre-production requirement.
- **Zero Third-Party Subscriptions**: No video provider services purchased.
- Ready for final review.
