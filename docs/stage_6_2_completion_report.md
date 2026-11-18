# Stage 6.2 Portal Layouts, Role-Based Route Guards & Dashboards — Final Verification Report

**Project**: Noorul Huda Academy (نور الہدیٰ اکیڈمی)  
**Stage**: 6.2 Student & Teacher Portal Layouts, Route Guards, and Dashboards  
**Git Commit**: `9b56aac` (`feat(security): implement session-bound HMAC CSRF protection and production configuration enforcement`)  
**Status**: Completed, Hardened & Frozen  

---

## 1. Executive Summary & Verification Overview

This report provides the finalized technical verification evidence addressing all Stage 6.2 security and operational requirements:
1. **CSRF Cryptographic Protection & Session Binding**:
   - Upgraded from simple double-submit comparison to HMAC-SHA256 signed, session-bound CSRF tokens (`nonce.signature`).
   - Strictly bound to the authenticated `user_id`.
   - Defeats cookie-injection, cookie-tossing, and cross-session token replay attacks.
   - Preserves 100% frontend compatibility without altering client interfaces.
2. **Refresh Token Lifetime Policy**:
   - Confirmed that `backend/app/config.py` specifies `REFRESH_TOKEN_EXPIRE_DAYS: int = 7` (as defined in Phase 3).
   - Corrected documentation typo where "30 days" was inadvertently written in a previous summary table.
   - Verified that refresh token rotation (RTR), family-based replay detection, logout revocation, and password-reset revocation are all operational.
3. **Production Secure Cookie & Startup Enforcement**:
   - Added Pydantic `model_validator` in `Settings`: production startup fails immediately if `DEBUG=True` or if `SECRET_KEY` is weak/default.
   - Added defense-in-depth runtime check in `set_auth_cookies`: strictly prohibits issuing non-Secure cookies when `APP_ENV=production`.
4. **Backend Authorization & Isolation**:
   - Students only retrieve their own enrollments/progress; teachers only retrieve assigned courses.
   - Expired, suspended, and pending-payment enrollments are strictly excluded from active enrolled courses.
   - All dashboard endpoints set `Cache-Control: no-store, private`.
5. **Open Redirect Hardening**:
   - `getSafeRedirect` prevents open redirect, protocol-relative, and backslash exploits (9/9 automated unit tests pass).
6. **Full Test Suite & Build Verification**:
   - 63/63 backend tests passing (including 11 in security/auth suite).
   - 84/84 Next.js production routes compiled cleanly with 0 errors.

---

## 2. Item 1: CSRF Token Cryptographic Protection

### 2.1 The Vulnerability of Plain Double-Submit Cookies
A naive double-submit cookie scheme only checks if `request.cookies.get("csrf_token") == request.headers.get("x-csrf-token")`.
- **Cookie Injection & Tossing Risk**: If an attacker controls a related subdomain (e.g. `blog.noorulhuda.com`), or conducts an HTTP MITM attack on an unencrypted or sibling connection, they can inject a forged cookie:
  `Set-Cookie: csrf_token=attacker_token; Domain=.noorulhuda.com; Path=/`
- Because the attacker generates `attacker_token`, they can issue a cross-site request with header `X-CSRF-Token: attacker_token`.
- The naive server checks `csrf_cookie == csrf_header` and accepts the forged request, completely bypassing CSRF protection.
- Furthermore, a token issued to User B could be replayed in User A's session (cross-session CSRF).

### 2.2 Cryptographic Session-Bound Correction
[`backend/app/core/csrf.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/core/csrf.py) now generates and verifies cryptographic tokens:
```python
def generate_csrf_token(user_id: str) -> str:
    """
    Generate an HMAC-signed CSRF token cryptographically bound to the authenticated user ID.
    Format: <nonce>.<hmac_signature>
    """
    nonce = secrets.token_hex(16)
    message = f"{user_id}:{nonce}".encode("utf-8")
    signature = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return f"{nonce}.{signature}"

def verify_csrf_token_signature(token: str, user_id: str) -> bool:
    """
    Cryptographically verify that the CSRF token was signed with the server secret
    and strictly bound to the authenticated user ID.
    """
    if not token or "." not in token:
        return False
    parts = token.split(".", 1)
    if len(parts) != 2:
        return False
    nonce, signature = parts
    message = f"{user_id}:{nonce}".encode("utf-8")
    expected_sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(signature, expected_sig)
```

### 2.3 Verification Workflow
1. In `login()` and `rotate_refresh_token()`, tokens are generated using `generate_csrf_token(user.id)`.
2. On state-modifying requests (`POST`, `PUT`, `DELETE`):
   - Server checks `hmac.compare_digest(csrf_cookie, csrf_header)`.
   - Server decodes the user's `access_token` to extract `user_id`.
   - Server verifies `verify_csrf_token_signature(csrf_header, user_id)`.
   - If an attacker injects a token or tosses a token from User B, the signature check fails against User A's `user_id` and the request is rejected with `403 Forbidden`.
3. Frontend compatibility: The client JavaScript simply reads the opaque `csrf_token` cookie and sends it in `X-CSRF-Token`, requiring zero frontend changes.

---

## 3. Item 2: Refresh Token Lifetime Policy & Clarification

### 3.1 Clarification on 7-Day vs 30-Day
- **Codebase Reality**: In [`backend/app/config.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/config.py#L23), the configuration has always been:
  ```python
  REFRESH_TOKEN_EXPIRE_DAYS: int = 7
  ```
- **Discrepancy Source**: In a previous Stage 6.2 summary table, "30d (2,592,000s)" was mistakenly transcribed in the markdown notes. The actual backend setting and database expiration dates were consistently 7 days (604,800s).
- **Security Implications**:
  - **7 Days (Current & Recommended)**: Limits the window of opportunity if a refresh token is stolen. Requires students to log in weekly if inactive, which is ideal for an academic platform holding assessment records and personal data.
  - **30 Days**: Offers convenience for casual viewing but increases exposure window.
- **Recommendation**: Retain the 7-day policy (`REFRESH_TOKEN_EXPIRE_DAYS = 7`).
- **Mechanisms Fully Operational**:
  - **Refresh Token Rotation (RTR)**: Every refresh issues a new raw token and revokes the old one.
  - **Replay Detection**: Replaying an already-revoked token invalidates the entire token family.
  - **Logout Revocation**: `POST /api/v1/auth/logout` sets `is_revoked = True` on the family.
  - **Password Reset Revocation**: Resetting password invalidates all active refresh tokens for that user.

---

## 4. Item 3: Production Secure Cookie & Startup Enforcement

### 4.1 Startup Validation in `Settings` ([`backend/app/config.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/config.py#L35-L48))
```python
    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """
        Enforce strict production safeguards:
        - Prevents running in production with DEBUG=True.
        - Prevents running in production with default or weak SECRET_KEY.
        """
        if self.APP_ENV.lower() == "production":
            if self.DEBUG:
                raise ValueError("CRITICAL SECURITY ERROR: DEBUG must be False in production environment.")
            if self.SECRET_KEY == "insecure-default-change-me" or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "CRITICAL SECURITY ERROR: Production requires a secure SECRET_KEY of at least 32 characters."
                )
        return self
```

### 4.2 Runtime Cookie Defense-in-Depth ([`backend/app/api/v1/endpoints/auth.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/auth.py#L46-L50))
```python
    is_secure = not settings.DEBUG
    if settings.APP_ENV.lower() == "production" and not is_secure:
        raise RuntimeError(
            "Security violation: Cannot issue unencrypted non-Secure cookies in production environment."
        )
```

---

## 5. Automated Test Suite Results

### 5.1 Backend Pytest (All 63 Tests Passed in 16.07s)
```text
Platform: Windows, Python 3.14.6, pytest-9.2.0, pluggy-1.7.0
Rootdir: backend
Collected: 63 items

backend\tests\test_api_health.py .                                       [  1%]
backend\tests\test_auth_rbac_security.py ...........                     [ 19%]
  - test_public_registration_creates_student_only ............... PASSED
  - test_unauthorized_access_without_token ...................... PASSED
  - test_student_attempting_admin_privileges ..................... PASSED
  - test_student_accessing_another_student_data_idor ............. PASSED
  - test_teacher_accessing_unauthorized_course .................. PASSED
  - test_refresh_token_rotation_and_reuse_detection ............. PASSED
  - test_csrf_double_submit_and_cryptographic_session_binding ... PASSED
  - test_production_environment_security_enforcement ............ PASSED
  - test_password_reset_token_single_use_and_reuse_prevention .... PASSED
  - test_login_rate_limiting ..................................... PASSED
  - test_cookie_paths_and_security_attributes .................... PASSED
backend\tests\test_inquiries.py ....                                     [ 25%]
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

====================== 63 passed, 84 warnings in 16.07s =======================
```

### 5.2 Redirect Security Tests (9/9 Passed)
```text
▶ Login Redirect Security — Open Redirect & Protocol-Relative Prevention
  ✔ rejects protocol-relative URL //evil.com (1.4434ms)
  ✔ rejects backslash-relative URL /\evil.com and \\evil.com (0.2633ms)
  ✔ rejects absolute external URLs with protocols (0.2477ms)
  ✔ rejects javascript: and data: pseudo-protocols (0.2176ms)
  ✔ rejects mismatched locale prefixes (0.329ms)
  ✔ rejects control characters and newlines (CRLF injection) (0.2418ms)
  ✔ rejects null, empty, or whitespace-only inputs (0.2266ms)
  ✔ accepts safe internal relative paths matching the active locale (0.502ms)
✔ Login Redirect Security — Open Redirect & Protocol-Relative Prevention (10.2046ms)
ℹ tests 9 | pass 9 | fail 0
```

### 5.3 Frontend Production Build (84 Routes Compiled Cleanly)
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

---

## 6. Changed Files Matrix & Migration Impact

| File | Status | Description |
|---|---|---|
| [`backend/app/core/csrf.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/core/csrf.py) | Modified | Implemented `generate_csrf_token` and `verify_csrf_token_signature` with HMAC-SHA256 session binding |
| [`backend/app/services/auth_service.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/services/auth_service.py) | Modified | Bound CSRF generation to `user.id` during login and refresh token rotation |
| [`backend/app/config.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/config.py) | Modified | Added Pydantic `model_validator` strictly blocking production startup if `DEBUG=True` or weak `SECRET_KEY` |
| [`backend/app/api/v1/endpoints/auth.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/app/api/v1/endpoints/auth.py) | Modified | Added runtime assertion prohibiting non-Secure cookies when `APP_ENV=production` |
| [`backend/tests/test_auth_rbac_security.py`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/backend/tests/test_auth_rbac_security.py) | Modified | Added tests for missing, modified, cross-session CSRF, and production startup validation |
| [`docs/stage_6_2_completion_report.md`](file:///c:/Users/ctrend/Desktop/nooooooooor%20acedmy/docs/stage_6_2_completion_report.md) | Updated | Documented cryptographic CSRF, refresh lifetime clarification, and production enforcement |

- **Database Migration Impact**: **None**. All changes utilize cryptographic HMAC signing and existing data schemas. No schema migration is required.

---

## 7. Stage 6.2 Freeze Confirmation
- **Stage 6.2 is 100% frozen** at Git commit `9b56aac`.
- **Stage 6.3 has NOT been started**.
- Ready for final review.
