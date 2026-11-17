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
- [x] **Phase 4: Public Website Dedicated Pages**
  - Dedicated multilingual pages across `/ur` (default, RTL), `/ar` (RTL), and `/en` (LTR).
  - About Us (`/[locale]/about`) with four pedagogical pillars clearly marked as proposed concepts pending owner confirmation.
  - Faculty (`/[locale]/teachers`) with strict academic honesty policy and transparent cohort review placeholder.
  - Filterable Course Directory (`/[locale]/courses`) with search, category, level filters, and draft indicators.
  - Dynamic Course Detail (`/[locale]/courses/[slug]`) with syllabus modules, outcomes, and Schema.org Course JSON-LD (zero fabricated fees/offers).
  - Free Resources (`/[locale]/resources`) with upcoming-resource placeholders (zero fake files or sizes).
  - Blog & Educational Articles (`/[locale]/blog` & `/[locale]/blog/[slug]`) with classical linguistic articles and Schema.org Article JSON-LD.
  - Contact & Pre-Registration (`/[locale]/contact`) with configurable channels and server-side validated inquiry form.
  - FAQ (`/[locale]/faq`) with accessible accordion and Schema.org FAQPage JSON-LD.
  - Draft Privacy Policy (`/[locale]/privacy`) and Terms of Service (`/[locale]/terms`) describing accurate data handling.
  - Backend Inquiry Engine (`POST /api/v1/inquiries`) with rate limiting, honeypot anti-spam trap, and audit logging.
  - Production build: **76/76 static pages compiled in 11.5s with zero errors**.
  - Pytest suite: **23/23 tests passed in 3.63s**.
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
