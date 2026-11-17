# Noorul Huda Academy — Project Roadmap & Progress

## Status Overview
- **Project:** Noorul Huda Academy (نور الہدیٰ اکیڈمی)
- **Architecture:** Modular Monolith (Next.js + FastAPI + PostgreSQL)
- **Current Phase:** Phase 2 Complete (Modular Backend, Normalized Models, Alembic Migrations, RBAC & Test Suite)
- **Next Phase:** Phase 3 (Authentication Endpoints & Session/Cookie RBAC Enforcement)

---

## Phase Tracker

- [x] **Phase 0: Project Inspection & Requirements**
  - Workspace audited; verified official logo and calligraphy.
  - Isolated Git repository initialized at project root.
  - Architectural blueprint and security standards established.
- [x] **Phase 1: Brand System, Wireframes & UI/UX Foundations**
  - Official logo configured with preserved aspect ratio.
  - Urdu (`Noto Nastaliq Urdu`), Arabic (`Amiri`), and English (`Plus Jakarta Sans`) font engines.
  - Green-and-white visual identity integrated into Tailwind tokens.
  - Trilingual independent language routing (`/ur` default, `/ar`, `/en`).
  - 10 accessible homepage sections with zero fabricated credentials or fake ratings.
  - Static production build verified (`next build`).
- [x] **Phase 2: Project Architecture and Database Design**
  - Python 3.14 compatibility verified; pinned `requirements.txt` with greenlet and asyncpg.
  - Modular FastAPI application with CORS and security headers middleware.
  - Normalized SQLAlchemy 2.0 async models (Users, 7 Roles, Permissions, Course hierarchy, Modules, Lessons, Progress, Enrollments, Payments, PaymentAccountConfig, AuditLog).
  - Alembic async migration runner initialized; initial migration generated and applied cleanly (`dddf89bb9aba (head)`).
  - Argon2id password hashing implemented with OWASP parameters.
  - Complete Pytest suite (10/10 tests passed) covering models, relationships, cascading, constraints, Argon2id, JWT, and payment verification workflows.
- [ ] **Phase 3: Authentication and RBAC Engine**
  - Register, Login, Logout, Cookie/Session issuance, Refresh token rotation, Password reset.
- [ ] **Phase 4: Public Website Dedicated Pages**
  - About Us, Teachers, Course Details (`/courses/[slug]`), Free Resources, Blog/Articles, Contact Us, FAQs.
- [ ] **Phase 5: Course Management and LMS Engine**
  - External video abstraction layer, lesson access gating, material uploader.
- [ ] **Phase 6: Student and Teacher Portals**
  - Student learning player, lesson progress tracking, teacher course management.
- [ ] **Phase 7: Payment and Finance Modules**
  - Manual payment submission UI, receipt upload, admin verification queue, payment config panel.
- [ ] **Phase 8: Examinations and Certificates**
  - Quiz engine, auto-grading, verifiable certificates with public verification slugs.
- [ ] **Phase 9: Marketing and Analytics**
  - Leads capture, UTM campaign tracking, newsletter management, admin metrics dashboard.
- [ ] **Phase 10: Security Testing, SEO Audit & Performance Optimization**
  - OWASP Top 10 penetration checklist, Lighthouse audit (LCP < 2.5s, CLS < 0.1), Schema validation.
- [ ] **Phase 11: Production Deployment**
  - Multi-container Docker Compose, reverse proxy with automated SSL, backup scripts.
