# Noorul Huda Academy — Phase 3 Completion Report

**Document Version:** 1.0.0  
**Phase Completed:** Phase 3 (Authentication and RBAC Engine)  
**Status:** Successfully Designed, Implemented & Verified  
**Date:** November 17, 2026

---

## 1. Executive Summary

Phase 3 has delivered a hardened, production-grade Authentication and Role-Based Access Control (RBAC) engine for **Noorul Huda Academy**:
1. **Public Student Registration:**
   - Endpoint: `POST /api/v1/auth/register`
   - Strict Privilege Policy: Public registrations are assigned exclusively to `RoleEnum.STUDENT`. The payload format and backend business logic prevent any caller from self-assigning administrative, managerial, or teacher roles.
2. **Session & Cookie Security:**
   - Tokens delivered exclusively through `HttpOnly`, `SameSite=Lax`, `Secure` cookies. Raw access and refresh tokens are **never** stored in browser `localStorage`.
   - Access token expires in 60 minutes; refresh token lasts 7 days with path-scoped isolation (`/api/v1/auth`).
3. **Automatic Refresh Token Rotation & Theft/Reuse Detection:**
   - Every refresh request rotates the token: revokes the current token and issues a new token within the same cryptographic family.
   - **Reuse Detection Safeguard:** If an attacker replays an already-revoked refresh token, the system detects the anomaly, invalidates the entire token family, generates a security alert in `audit_logs`, and rejects the session.
4. **Double-Submit Cookie CSRF Protection:**
   - State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) with cookie credentials must include a matching `X-CSRF-Token` header and valid Origin/Referer verification.
5. **Anti-Enumeration Password Reset Flow:**
   - `POST /api/v1/auth/forgot-password` returns a consistent, generic response ("If your email is registered in our academy, instructions have been sent") preventing attackers from discovering registered emails.
   - Generates single-use, 15-minute expiring tokens. Once consumed, the token cannot be reused, and all existing active sessions are revoked.
6. **Sliding-Window Rate Limiting:**
   - In-memory sliding window rate limiters protect `/auth/login` (5 attempts/min) and `/auth/forgot-password` (3 requests/5min), returning `429 Too Many Requests`.
7. **Zero-Trust Backend RBAC & Resource Ownership (IDOR Prevention):**
   - 7 canonical roles enforced via FastAPI dependency factories (`require_role`, `require_permission`).
   - Resource-level ownership checks prevent students from accessing other students' records and prevent teachers from modifying courses they do not instruct.
8. **Automated Test Suite Expansion:**
   - 19 automated tests executed with **100% pass rate (19/19 passed in 2.55s)**.

---

## 2. API Endpoints Specification

### 2.1 Authentication & Profile (`/api/v1/auth`)
| Method | Path | Access Level | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/v1/auth/register` | Public | Registers a new student; creates `User` and `StudentProfile`. |
| `POST` | `/api/v1/auth/login` | Public (Rate Limited) | Authenticates with Argon2id; sets HttpOnly `access_token` & `refresh_token`, and `csrf_token`. |
| `POST` | `/api/v1/auth/refresh` | Cookie Required | Rotates refresh token and issues new access token. Enforces reuse detection. |
| `POST` | `/api/v1/auth/logout` | Authenticated + CSRF | Revokes refresh token family and clears all cookies. |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns current authenticated user profile and roles. |
| `POST` | `/api/v1/auth/forgot-password` | Public (Rate Limited) | Issues single-use reset token; anti-enumeration response. |
| `POST` | `/api/v1/auth/reset-password` | Public | Consumes reset token, hashes new password with Argon2id, revokes active sessions. |

### 2.2 Administrative Provisioning (`/api/v1/admin`)
| Method | Path | Required Role | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/v1/admin/staff` | `ADMIN`, `SUPER_ADMIN` | Authorized administrative endpoint to create Teacher, Manager, or Admin accounts. |
| `GET` | `/api/v1/admin/audit-logs` | `ADMIN`, `SUPER_ADMIN`, `FINANCE_MANAGER` | View security and administrative audit trail. |

### 2.3 Resource-Level Ownership Protection
| Method | Path | Ownership / RBAC Policy |
| :--- | :--- | :--- |
| `GET` | `/api/v1/students/{id}/profile` | Student can only view their own profile. Viewing others requires `ADMIN` or `ACADEMIC_MANAGER`. |
| `PUT` | `/api/v1/courses/{id}` | Teachers can only update courses where they are the assigned instructor. Admins have managerial override. |

---

## 3. Authentication & CSRF Flow Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User as Client Browser
    participant API as FastAPI Router
    participant Security as CSRF & RateLimiter
    participant Service as AuthService
    participant DB as PostgreSQL Database

    User->>API: POST /api/v1/auth/login {email, password}
    API->>Security: check_login_rate_limit(IP)
    Security-->>API: Pass (Attempts < 5/min)
    API->>Service: login(email, password)
    Service->>DB: Query User & password_hash
    Service->>Service: verify_password(Argon2id)
    Service->>DB: Insert RefreshToken(family_id, hash, exp=7d)
    Service->>DB: Insert AuditLog(LOGIN_SUCCESS)
    Service-->>API: User, AccessJWT, RawRefresh, CsrfToken
    API-->>User: 200 OK + Set-Cookie: access_token (HttpOnly)<br/>+ Set-Cookie: refresh_token (HttpOnly, Path=/api/v1/auth)<br/>+ Set-Cookie: csrf_token

    Note over User,API: Subsequent Mutating Call with CSRF Defense
    User->>API: POST /api/v1/auth/logout<br/>Cookie: access_token, csrf_token<br/>Header: X-CSRF-Token: <csrf_token>
    API->>Security: verify_csrf_token() (Cookie matches Header)
    Security-->>API: CSRF Token Validated
    API->>Service: logout() -> Revoke Refresh Family
    API-->>User: 200 OK + Clear Cookies
```

---

## 4. RBAC Permission Matrix

| Role | Core Permissions | Provisioning Method |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | All permissions (`*`) | Seed / Database migration |
| `ADMIN` | `users:*`, `students:*`, `teachers:*`, `courses:*`, `lessons:*`, `enrollment:*`, `payments:*`, `audit:read`, `settings:manage` | Super Admin |
| `ACADEMIC_MANAGER` | `courses:*`, `lessons:*`, `students:read`, `teachers:read`, `enrollment:read` | Admin |
| `TEACHER` | `courses:read`, `lessons:*`, `students:read` (Assigned courses only) | Admin |
| `STUDENT` | `courses:read`, `lessons:read` (Enrolled only), `enrollment:create`, `payments:submit` | **Public Registration** |
| `CONTENT_MANAGER` | `courses:read`, `courses:update`, `blog:manage`, `leads:read` | Admin |
| `FINANCE_MANAGER` | `payments:read`, `payments:verify`, `enrollment:manage`, `finance_config:manage`, `audit:read` | Admin |

---

## 5. Security Test Results (19/19 Tests Passed)

```
============================= test session starts =============================
platform win32 -- Python 3.14.6, pytest-9.2.0, pluggy-1.7.0
rootdir: C:\Users\ctrend\Desktop\nooooooooor acedmy\backend
plugins: anyio-4.16.0, asyncio-1.5.0

tests/test_api_health.py::test_health_check_endpoint PASSED              [  5%]
tests/test_auth_rbac_security.py::test_public_registration_creates_student_only PASSED [ 10%]
tests/test_auth_rbac_security.py::test_unauthorized_access_without_token PASSED [ 15%]
tests/test_auth_rbac_security.py::test_student_attempting_admin_privileges PASSED [ 21%]
tests/test_auth_rbac_security.py::test_student_accessing_another_student_data_idor PASSED [ 26%]
tests/test_auth_rbac_security.py::test_teacher_accessing_unauthorized_course PASSED [ 31%]
tests/test_auth_rbac_security.py::test_refresh_token_rotation_and_reuse_detection PASSED [ 36%]
tests/test_csrf_double_submit_protection PASSED [ 42%]
tests/test_password_reset_token_single_use_and_reuse_prevention PASSED [ 47%]
tests/test_login_rate_limiting PASSED        [ 52%]
tests/test_models.py::test_user_and_profiles_relationships PASSED        [ 57%]
tests/test_models.py::test_course_translations_and_curriculum PASSED     [ 63%]
tests/test_models.py::test_enrollment_unique_constraint PASSED           [ 68%]
tests/test_payments_audit.py::test_configurable_payment_accounts PASSED  [ 73%]
tests/test_payments_audit.py::test_payment_submission_and_verification_workflow PASSED [ 78%]
tests/test_rbac.py::test_rbac_roles_and_permissions_setup PASSED         [ 84%]
tests/test_security.py::test_argon2id_hashing_and_verification PASSED    [ 89%]
tests/test_security.py::test_jwt_token_creation_and_decoding PASSED      [ 94%]
tests/test_security.py::test_jwt_invalid_token_returns_none PASSED       [100%]

============================= 19 passed in 2.55s ==============================
```
