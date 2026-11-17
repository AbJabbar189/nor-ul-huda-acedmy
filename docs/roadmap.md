# Noorul Huda Academy — Project Roadmap & Progress

## Status Overview
- **Project:** Noorul Huda Academy (نور الہدیٰ اکیڈمی)
- **Architecture:** Modular Monolith (Next.js + FastAPI + PostgreSQL)
- **Current Phase:** Phase 3 Complete (Authentication, Refresh Rotation, CSRF Protection & Zero-Trust RBAC Engine)
- **Next Phase:** Phase 4 (Public Website Dedicated Pages)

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
  - Python 3.14 compatibility verified; pinned `requirements.txt`.
  - Modular FastAPI application with CORS and security headers middleware.
  - Normalized SQLAlchemy 2.0 async models.
  - Alembic async migration runner initialized and applied (`dddf89bb9aba`).
  - Pytest suite (10/10 tests passed) covering models, relationships, cascading, constraints, and audit logging.
- [x] **Phase 3: Authentication and RBAC Engine**
  - Secure public student registration (strictly assigns `STUDENT` role; zero self-elevation).
  - Login & logout with Argon2id password verification and secure HttpOnly cookie delivery.
  - Automatic refresh token rotation with token family reuse detection (theft alert).
  - CSRF double-submit token protection for cookie-authenticated state-changing requests.
  - Sliding-window rate limiters on login and password reset endpoints.
  - Anti-enumeration password reset flow with single-use expiring tokens.
  - Strict backend RBAC permission enforcement across all 7 roles.
  - Resource-level ownership checks (IDOR protection on student data and teacher courses).
  - Automated security test suite expanded to 19 tests (**19/19 tests passed in 2.55s**).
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
