# Noorul Huda Academy — Project Roadmap & Progress

## Status Overview
- **Project:** Noorul Huda Academy (نور الہدیٰ اکیڈمی)
- **Architecture:** Modular Monolith (Next.js + FastAPI + PostgreSQL)
- **Current Phase:** Phase 1 Complete (Brand System, UI/UX Foundations & Trilingual Homepage)
- **Next Phase:** Phase 2 (Project Architecture & Database Initialization)

---

## Phase Tracker

- [x] **Phase 0: Project Inspection & Requirements**
  - Workspace audited; confirmed `logo.jpg` with authentic calligraphy and green palette.
  - Isolated Git repository initialized at project root.
  - Architecture blueprint, initial schema, security checklist, and SEO guidelines established.
- [x] **Phase 1: Brand System, Wireframes & UI/UX Foundations**
  - Official logo configured in Next.js public brand assets.
  - Typography system implemented (`Noto Nastaliq Urdu`, `Amiri`, `Plus Jakarta Sans`).
  - Tailwind CSS brand color palette integrated (`#0A5F42`, `#008102`, `#68912B`, `#F7FAF5`, `#EAF2E7`, `#1C2921`, `#DCE6D8`).
  - Trilingual language routing implemented (`/ur` default, `/ar`, `/en`, with root `/` redirecting to `/ur`).
  - Bidirectional RTL/LTR dynamic layout engine with zero layout shift and font preloading.
  - Reusable accessible UI components: Button, Badge, LanguageSwitcher, Navbar, Footer.
  - 10 Homepage sections implemented:
    1. Responsive Header & Navigation
    2. Hero Section with academy introduction & dual CTAs
    3. Featured Courses (3 draft courses: Spoken Arabic, Nahw, Sarf)
    4. About Academy & 4 Core Pillars
    5. 4-Stage Teaching Methodology
    6. Faculty & Mentorship Statement (honest, no fabricated credentials)
    7. Free Learning Study Resources Overview
    8. Student Reviews & Institutional Integrity Statement (zero fake reviews)
    9. Advisory Contact & WhatsApp Direct CTA
    10. Institutional Footer with localized links & copyright
  - Schema.org structured data (JSON-LD) for `EducationalOrganization` and `Course`.
  - Next.js Metadata API, `robots.txt`, and multilingual `sitemap.xml`.
  - Full TypeScript validation and static production build passed (`next build`).
- [ ] **Phase 2: Project Architecture and Database Design**
  - FastAPI modular backend setup, SQLAlchemy 2.0 async engine, Alembic migrations, PostgreSQL schema creation.
- [ ] **Phase 3: Authentication and RBAC Engine**
  - Argon2id password hashing, HttpOnly secure cookies, CSRF protection, 7 RBAC roles.
- [ ] **Phase 4: Public Website Dedicated Pages**
  - About Us, Teachers, Course Details (`/courses/[slug]`), Free Resources, Blog/Articles, Contact Us, FAQs.
- [ ] **Phase 5: Course Management and LMS Engine**
  - Curriculum hierarchy (Categories -> Courses -> Modules -> Lessons), external video abstraction.
- [ ] **Phase 6: Student and Teacher Portals**
  - Enrolled course player, progress tracking, assignment review, teacher course manager.
- [ ] **Phase 7: Payment and Finance Modules**
  - Manual payment verification for JazzCash, EasyPaisa, Bank Transfer, admin verification queue, receipt management.
- [ ] **Phase 8: Examinations and Certificates**
  - Quiz builder, auto-grading, verifiable digital certificates with public verification slugs.
- [ ] **Phase 9: Marketing and Analytics**
  - UTM campaign tracking, lead capture, newsletter management, admin analytics dashboard.
- [ ] **Phase 10: Security Testing, SEO Audit & Performance Optimization**
  - OWASP Top 10 security review, Core Web Vitals audit, Schema validation.
- [ ] **Phase 11: Production Deployment**
  - Multi-container Docker Compose, reverse proxy with automated SSL, backup automation.
