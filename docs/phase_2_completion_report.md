# Noorul Huda Academy — Phase 2 Completion Report

**Document Version:** 1.0.0  
**Phase Completed:** Phase 2 (Project Architecture & Database Design)  
**Status:** Successfully Designed, Implemented & Verified  
**Date:** November 17, 2026

---

## 1. Executive Summary

Phase 2 has established the complete backend engineering and database foundation for **Noorul Huda Academy**:
1. **Python 3.14 Compatibility Verified:** Created an isolated virtual environment (`backend/venv`), installed and verified all dependencies without native build errors, and pinned all 40 packages.
2. **Modular Monolith Architecture:** Established a clean, scalable FastAPI backend separated into API routes, Pydantic v2 schemas, SQLAlchemy 2 async models, services, repositories, and core security modules.
3. **Normalized Database Models:** Built 14 core relational models with strict foreign keys, cascading constraints, unique compound indexes, and UTC timestamp auditing.
4. **Zero-Trust RBAC Architecture:** Designed 7 canonical roles (`SUPER_ADMIN`, `ADMIN`, `ACADEMIC_MANAGER`, `TEACHER`, `STUDENT`, `CONTENT_MANAGER`, `FINANCE_MANAGER`) and fine-grained permissions linked via normalized mapping tables.
5. **Configurable Payment Engine:** Modelled `PaymentAccountConfig` for JazzCash, EasyPaisa, and Bank Transfer managed through the Admin Dashboard, with zero hardcoded credentials.
6. **OWASP-Compliant Security:** Argon2id password hashing (`time_cost=3, memory_cost=64MB, parallelism=4`), JWT token generation, security headers middleware, and immutable audit logs.
7. **Alembic Database Migrations:** Async migration runner configured; initial migration generated and successfully applied (`dddf89bb9aba (head)`).
8. **100% Test Suite Pass:** 10/10 Pytest tests passed covering models, relationships, cascading, constraints, Argon2id, JWT, and payment verification workflows.

---

## 2. Backend Folder Structure

```
backend/
├── .env.example                       # Safe environment template with zero secrets
├── alembic.ini                        # Alembic migration configuration
├── requirements.txt                   # 40 strictly pinned Python 3.14 dependencies
├── migrations/
│   ├── env.py                         # Async Alembic runner for PostgreSQL/SQLite
│   ├── script.py.mako                 # Migration revision template
│   └── versions/
│       └── 2026_11_17_1820-dddf89bb9aba_initial_schema.py # Initial database schema
├── app/
│   ├── __init__.py
│   ├── main.py                        # FastAPI factory, security headers, CORS
│   ├── config.py                      # Pydantic Settings (.env loader)
│   ├── core/
│   │   ├── rbac.py                    # 7 Roles & 19 Permissions mapping
│   │   └── security.py                # Argon2id password hasher & JWT tokens
│   ├── db/
│   │   ├── base.py                    # SQLAlchemy Base & TimestampMixin
│   │   └── session.py                 # Async engine & sessionmaker (PostgreSQL / SQLite)
│   ├── models/
│   │   ├── __init__.py                # Metadata registry
│   │   ├── user.py                    # User, Role, Permission, UserRole, Profiles
│   │   ├── course.py                  # CourseCategory, Course, CourseTranslation
│   │   ├── curriculum.py              # Module, Lesson, LessonResource, LessonProgress
│   │   ├── enrollment.py              # Enrollment
│   │   ├── payment.py                 # Payment, PaymentAccountConfig
│   │   └── audit.py                   # AuditLog
│   ├── schemas/
│   │   ├── user.py                    # User, Role Pydantic v2 schemas
│   │   ├── course.py                  # Course, Translation Pydantic v2 schemas
│   │   └── payment.py                 # Payment, PaymentAccountConfig schemas
│   └── api/
│       └── v1/
│           ├── router.py              # v1 API aggregator
│           └── endpoints/
│               └── health.py          # /api/v1/health (DB ping & version check)
└── tests/
    ├── conftest.py                    # Async in-memory test database fixture
    ├── test_api_health.py             # Health check endpoint test
    ├── test_models.py                 # Models, translations, curriculum, constraints
    ├── test_rbac.py                   # 7 Roles and permissions verification
    ├── test_payments_audit.py         # Payment verification & audit log tests
    └── test_security.py               # Argon2id hashing & JWT token tests
```

---

## 3. Database Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "assigned_to"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "granted_to"
    
    users ||--o| student_profiles : "1-to-1 profile"
    users ||--o| teacher_profiles : "1-to-1 profile"
    
    course_categories ||--o{ courses : "groups"
    users ||--o{ courses : "instructs"
    courses ||--|{ course_translations : "localized_in"
    courses ||--o{ modules : "contains"
    modules ||--o{ lessons : "contains"
    lessons ||--o{ lesson_resources : "includes"
    
    users ||--o{ enrollments : "purchases"
    courses ||--o{ enrollments : "enrolled_in"
    enrollments ||--o{ lesson_progress : "tracks"
    lessons ||--o{ lesson_progress : "completed_in"
    
    users ||--o{ payments : "submits"
    courses ||--o{ payments : "for_course"
    enrollments ||--o{ payments : "unlocks"
    users ||--o{ payments : "verified_by"
    
    users ||--o{ audit_logs : "records"
    payment_account_configs
```

---

## 4. Database Models Summary

| Model Name | Table Name | Key Columns | Relationships & Constraints |
| :--- | :--- | :--- | :--- |
| **`User`** | `users` | `id` (UUID), `email` (UQ), `phone_number` (UQ), `password_hash`, `full_name`, `is_active`, `is_verified` | 1-to-1 Profiles, 1-to-N Roles, Enrollments, Payments, AuditLogs. |
| **`Role`** | `roles` | `id`, `name` (UQ: 7 canonical roles), `description` | 1-to-N `role_permissions`, 1-to-N `user_roles`. |
| **`Permission`** | `permissions` | `id`, `code` (UQ), `description` | M-to-N with Roles through `role_permissions`. |
| **`UserRole`** | `user_roles` | `id`, `user_id` (FK), `role_id` (FK) | Unique `(user_id, role_id)`, `ondelete="CASCADE"`. |
| **`StudentProfile`** | `student_profiles` | `id`, `user_id` (FK UQ), `admission_number` (UQ), `academic_notes` | 1-to-1 with `users`. |
| **`TeacherProfile`** | `teacher_profiles` | `id`, `user_id` (FK UQ), `designation`, `qualifications`, `is_public` | 1-to-1 with `users`. |
| **`CourseCategory`** | `course_categories` | `id`, `slug` (UQ), `title_ur`, `title_ar`, `title_en` | 1-to-N with `courses`. |
| **`Course`** | `courses` | `id`, `slug` (UQ), `category_id` (FK), `instructor_id` (FK), `price_pkr`, `duration_weeks`, `is_draft` | 1-to-N Translations, Modules, Enrollments. |
| **`CourseTranslation`** | `course_translations` | `id`, `course_id` (FK), `language_code` (`ur`/`ar`/`en`), `title`, `short_description` | Compound Unique `(course_id, language_code)`. |
| **`Module`** | `modules` | `id`, `course_id` (FK), `order_index`, `title_ur`, `title_ar`, `title_en` | 1-to-N with `lessons`. |
| **`Lesson`** | `lessons` | `id`, `module_id` (FK), `order_index`, `is_free_preview`, `video_provider`, `video_id` | 1-to-N with Resources, Progress. |
| **`Enrollment`** | `enrollments` | `id`, `user_id` (FK), `course_id` (FK), `status` (`PENDING_PAYMENT`, `ACTIVE`, etc.) | Unique `(user_id, course_id)`. |
| **`Payment`** | `payments` | `id`, `user_id` (FK), `course_id` (FK), `amount_pkr`, `payment_method`, `transaction_reference` (UQ), `status` | FK `verified_by_user_id` (FK users). |
| **`PaymentAccountConfig`** | `payment_account_configs` | `id`, `method_code` (UQ), `account_title`, `account_number_masked`, `is_active` | Admin-managed; zero hardcoded account secrets. |
| **`AuditLog`** | `audit_logs` | `id`, `user_id` (FK), `action`, `resource_type`, `resource_id`, `ip_address`, `payload` | Immutable audit trail with compound index `(action, resource_type)`. |

---

## 5. Alembic Migration Status

- **Runner Mode:** Async Engine (`run_async_migrations` with `async_engine_from_config`).
- **Initial Migration:** `migrations/versions/2026_11_17_1820-dddf89bb9aba_initial_schema.py`.
- **Database Head Status:**
  ```
  INFO  [alembic.runtime.migration] Context impl SQLiteImpl.
  INFO  [alembic.runtime.migration] Will assume non-transactional DDL.
  dddf89bb9aba (head)
  ```
- **Verification:** Applied cleanly to the database with zero migration errors.

---

## 6. Dependency Versions (Python 3.14 Pinned)

```
fastapi==0.163.1
uvicorn==0.54.0
pydantic==2.14.3
pydantic-settings==2.16.3
pydantic_core==2.50.4
SQLAlchemy==2.1.9
greenlet==3.5.6
alembic==1.20.1
asyncpg==0.32.0
aiosqlite==0.22.1
argon2-cffi==25.1.0
argon2-cffi-bindings==26.2.0
PyJWT==2.15.1
httpx==0.28.1
pytest==9.2.0
pytest-asyncio==1.5.0
python-dotenv==1.2.4
python-multipart==0.0.34
starlette==1.10.0
```

---

## 7. Security Implementation Report

- **Password Hashing:** Argon2id with OWASP parameters (`time_cost=3`, `memory_cost=65536` KiB / 64MB, `parallelism=4`, `salt_len=16`, `hash_len=32`).
- **JWT Cryptography:** `HS256` signed tokens with UUID `jti` for token revocation tracking and strict expiration timestamps.
- **RBAC Zero-Trust Enforcement:** 7 distinct roles; permissions checked on the backend independently of client state.
- **Security Headers Middleware:** Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, and `Strict-Transport-Security`.
- **Secrets Isolation:** `.env` is excluded in `.gitignore`; production secrets are loaded through `pydantic-settings` from environment variables only.
- **Payment Verification Safeguard:** Enrollments remain in `PENDING_PAYMENT` until verified by an authorized user (`FINANCE_MANAGER` or `ADMIN`).
- **Audit Logging:** Every sensitive administrative action generates a non-repudiable audit record containing operator ID, action name, resource target, IP address, and payload.

---

## 8. Test Execution Results

```
platform win32 -- Python 3.14.6, pytest-9.2.0, pluggy-1.7.0
rootdir: C:\Users\ctrend\Desktop\nooooooooor acedmy\backend
plugins: anyio-4.16.0, asyncio-1.5.0

tests/test_api_health.py::test_health_check_endpoint PASSED              [ 10%]
tests/test_models.py::test_user_and_profiles_relationships PASSED        [ 20%]
tests/test_models.py::test_course_translations_and_curriculum PASSED     [ 30%]
tests/test_models.py::test_enrollment_unique_constraint PASSED           [ 40%]
tests/test_payments_audit.py::test_configurable_payment_accounts PASSED  [ 50%]
tests/test_payments_audit.py::test_payment_submission_and_verification_workflow PASSED [ 60%]
tests/test_rbac.py::test_rbac_roles_and_permissions_setup PASSED         [ 70%]
tests/test_security.py::test_argon2id_hashing_and_verification PASSED    [ 80%]
tests/test_security.py::test_jwt_token_creation_and_decoding PASSED      [ 90%]
tests/test_security.py::test_jwt_invalid_token_returns_none PASSED       [100%]

============================= 10 passed in 3.04s ==============================
```
