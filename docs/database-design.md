# Noorul Huda Academy — Database Architecture Specification

**Database Engine:** PostgreSQL 16+ (Development supports async SQLite via aiosqlite fallback)  
**ORM:** SQLAlchemy 2.0 Asyncio  
**Migration Tool:** Alembic Async Runner  

---

## 1. Entity-Relationship Diagram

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
    courses ||--o{ modules : "composed_of"
    modules ||--o{ lessons : "contains"
    lessons ||--o{ lesson_resources : "attaches"
    
    users ||--o{ enrollments : "enrolls"
    courses ||--o{ enrollments : "enrolled_in"
    enrollments ||--o{ lesson_progress : "tracks"
    lessons ||--o{ lesson_progress : "tracked_in"
    
    users ||--o{ payments : "submits"
    courses ||--o{ payments : "paid_for"
    enrollments ||--o{ payments : "settles"
    users ||--o{ payments : "verified_by"
    
    users ||--o{ audit_logs : "triggers"
    payment_account_configs
```

---

## 2. Table Specifications & Normalization

### 2.1 Identity, Access Control & Profiles
1. **`users`**
   - `id`: VARCHAR(36) UUID Primary Key
   - `email`: VARCHAR(255) Unique Indexed
   - `phone_number`: VARCHAR(32) Unique Indexed (Nullable)
   - `password_hash`: TEXT (Argon2id encoded hash)
   - `full_name`: VARCHAR(150)
   - `is_active`: BOOLEAN (Default True)
   - `is_verified`: BOOLEAN (Default False)
   - `two_factor_enabled`: BOOLEAN (Default False)
   - `created_at`, `updated_at`: TIMESTAMP WITH TIME ZONE

2. **`roles` & `permissions`**
   - `roles`: `id`, `name` (Unique), `description`
   - `permissions`: `id`, `code` (Unique), `description`
   - `role_permissions`: `role_id` (FK roles), `permission_id` (FK permissions), UniqueConstraint `(role_id, permission_id)`
   - `user_roles`: `user_id` (FK users), `role_id` (FK roles), UniqueConstraint `(user_id, role_id)`

3. **`student_profiles` & `teacher_profiles`**
   - 1-to-1 extensions linked via `user_id` Unique Foreign Key with `ondelete="CASCADE"`.

### 2.2 Courses & Curriculum
4. **`course_categories` & `courses`**
   - `course_categories`: `id`, `slug` (Unique), `title_ur`, `title_ar`, `title_en`
   - `courses`: `id`, `slug` (Unique), `category_id` (FK), `instructor_id` (FK), `price_pkr` (Numeric 10,2 Nullable), `discount_price_pkr`, `duration_weeks`, `level`, `is_published`, `is_draft`

5. **`course_translations`**
   - `id`, `course_id` (FK courses), `language_code` (`ur`, `ar`, `en`), `title`, `short_description`, `full_description`, `highlights`
   - Compound Unique Index: `(course_id, language_code)`

6. **`modules`, `lessons`, `lesson_resources`, `lesson_progress`**
   - Hierarchical course delivery with ordering indexes.
   - `lessons`: `video_provider` (independent abstraction), `is_free_preview`.
   - `lesson_progress`: compound unique constraint on `(enrollment_id, lesson_id)`.

### 2.3 Enrollments, Payments & Auditing
7. **`enrollments`**
   - `id`, `user_id` (FK), `course_id` (FK), `status` (`PENDING_PAYMENT`, `ACTIVE`, `SUSPENDED`, `COMPLETED`), `enrolled_at`, `expires_at`
   - Compound Unique Constraint: `(user_id, course_id)`

8. **`payments` & `payment_account_configs`**
   - `payments`: `id`, `user_id` (FK), `course_id` (FK), `enrollment_id` (FK), `amount_pkr`, `payment_method`, `transaction_reference` (Unique), `receipt_image_path`, `status` (`SUBMITTED`, `VERIFIED`, `REJECTED`, `REFUNDED`), `verified_by_user_id` (FK users), `verified_at`, `admin_notes`.
   - `payment_account_configs`: Admin-configurable payment instructions for JazzCash, EasyPaisa, and Bank Transfer with zero hardcoded credentials.

9. **`audit_logs`**
   - `id`, `user_id` (FK nullable), `action`, `resource_type`, `resource_id`, `ip_address`, `user_agent`, `payload`, `created_at`.
