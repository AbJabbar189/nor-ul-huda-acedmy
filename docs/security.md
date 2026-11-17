# Noorul Huda Academy — Security Architecture & Guidelines

**Last Updated:** November 17, 2026  
**Status:** Phase 3 Architecture Active  

---

## 1. Authentication Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web Browser
    participant API as FastAPI Gateway
    participant Guard as CSRF & Rate Limiter
    participant Auth as AuthService
    participant DB as PostgreSQL Database

    Note over Client,API: Student Login Flow
    Client->>API: POST /api/v1/auth/login {email, password}
    API->>Guard: Check IP sliding window (< 5 req/min)
    Guard-->>API: Rate limit OK
    API->>Auth: login(email, password)
    Auth->>DB: Query User & password_hash
    Auth->>Auth: Verify Argon2id(plain, hash)
    Auth->>DB: Record RefreshToken(hash, family_id, exp=7d)
    Auth->>DB: Insert AuditLog(LOGIN_SUCCESS)
    Auth-->>API: (user, access_jwt, raw_refresh, csrf_token)
    API-->>Client: Set-Cookie: access_token (HttpOnly, Secure, SameSite=Lax)<br/>Set-Cookie: refresh_token (HttpOnly, Secure, Path=/api/v1/auth)<br/>Set-Cookie: csrf_token (JS-readable)

    Note over Client,API: Authenticated Request with CSRF
    Client->>API: POST /api/v1/auth/logout<br/>Cookie: access_token, csrf_token<br/>Header: X-CSRF-Token: <csrf_token>
    API->>Guard: Verify CSRF double-submit (cookie == header)
    Guard-->>API: CSRF Validated
    API->>Auth: logout() & revoke RefreshToken family
    API-->>Client: Clear Cookies & 200 OK
```

---

## 2. Refresh Token Rotation & Automatic Reuse Detection

1. **Token Cryptography:** Raw refresh tokens are never stored in plain text. Only their `SHA-256` digests are persisted in `refresh_tokens.token_hash`.
2. **Rotation:** Every call to `POST /api/v1/auth/refresh` immediately marks the consumed token as `is_revoked = True` and generates a new token in the same `family_id`.
3. **Reuse Detection (Theft Alert):**
   - If an already-revoked refresh token is re-submitted (indicating a replay attack by a token stealer or network interceptor), the system:
     - Immediately invalidates **ALL** tokens sharing that `family_id`.
     - Generates a high-priority `REFRESH_TOKEN_REUSE_DETECTED` audit log entry.
     - Rejects the request with `401 Unauthorized`.

---

## 3. RBAC Permissions Matrix

| Role | Role Code | Allowed Core Permissions | Creation Method |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `SUPER_ADMIN` | Unrestricted (`*`), master bypass | Provisioned via CLI / Initial Migration only |
| **Admin** | `ADMIN` | `users:*`, `students:*`, `teachers:*`, `courses:*`, `lessons:*`, `enrollment:*`, `payments:*`, `audit:read`, `settings:manage` | Provisioned by Super Admin |
| **Academic Manager** | `ACADEMIC_MANAGER` | `courses:*`, `lessons:*`, `students:read`, `teachers:read`, `enrollment:read` | Provisioned by Admin |
| **Teacher** | `TEACHER` | `courses:read`, `lessons:*`, `students:read` (Own courses only) | Provisioned by Admin with teacher profile |
| **Student** | `STUDENT` | `courses:read`, `lessons:read` (Own enrollments only), `enrollment:create`, `payments:submit` | **Public Registration Default** |
| **Content Manager** | `CONTENT_MANAGER` | `courses:read`, `courses:update`, `blog:manage`, `leads:read` | Provisioned by Admin |
| **Finance Manager** | `FINANCE_MANAGER` | `payments:read`, `payments:verify`, `enrollment:manage`, `finance_config:manage`, `audit:read` | Provisioned by Admin |

> [!IMPORTANT] Privilege Escalation Safeguard
> Public registration (`/api/v1/auth/register`) strictly assigns `RoleEnum.STUDENT`. Callers cannot supply or self-grant any administrative or staff roles.

---

## 4. OWASP Top 10 Mitigation Summary

- **A01: Broken Access Control:** Enforced by FastAPI dependencies (`require_role`, `require_permission`) and resource ownership checks (IDOR prevention on student profiles and courses).
- **A02: Cryptographic Failures:** Argon2id (`time_cost=3, memory_cost=64MB, parallelism=4`), SHA-256 token hashing, JWT with strict expiration.
- **A03: Injection:** Parameterized ORM queries with SQLAlchemy 2.0; zero raw SQL concatenation.
- **A04: Insecure Design:** Double-submit CSRF cookies, generic password reset messages to eliminate user enumeration, single-use reset tokens.
- **A05: Security Misconfiguration:** Hardened HTTP response headers (`nosniff`, `DENY`, `HSTS`).
- **A07: Identification and Authentication Failures:** In-memory sliding-window rate limiters protecting `/auth/login` (5/min) and `/auth/forgot-password` (3/5min).
- **A09: Security Logging and Monitoring Failures:** Immutable `audit_logs` table tracking registrations, logins, failed attempts, token reuses, and account provisioning without logging passwords or plaintext tokens.
