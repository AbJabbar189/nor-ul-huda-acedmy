# Noorul Huda Academy LMS — Marketing Website Content & Links Audit

**Stage**: 6.4.7 — Marketing System & Inquiries Audit  
**Scope**: Read-Only Content, Media, Links, and Institutional Integrity Audit  
**Date**: November 21, 2026  
**Auditor**: Advanced Agentic Pair Programmer (Read-Only Inspection)

---

## Executive Summary

This document presents a comprehensive, read-only audit of the public-facing marketing website of Noorul Huda Academy LMS implemented in Stage 6.4.7. Every component, template, dictionary, and route across all three supported languages (Urdu `ur`, Arabic `ar`, English `en`) was inspected directly from the repository source code.

A defining characteristic of the marketing implementation is its **Anti-Fabrication and Academic Honesty Policy**:
- **Zero fake teacher profiles**: No fictitious instructor biographies or stock portraits are published.
- **Zero fake student reviews**: No fabricated testimonials are displayed.
- **Zero fake download files**: No dummy download files or broken PDF links exist.
- **Explicit draft disclaimers**: All proposed courses, fees, and pedagogical frameworks are transparently badged as drafts pending official academy confirmation.

---

## 1. Homepage Audit

The homepage is rendered at `/[locale]` (`/ur`, `/ar`, `/en`) via `frontend/src/app/[locale]/page.tsx` and assembles seven modular sections.

### 1.1. Exact Headings, Descriptions & Copy

#### Hero Section (`frontend/src/components/home/HeroSection.tsx`)
- **Badge**:
  - Urdu: `"آن لائن عربی و قرآنی تعلیم کا معتبر ادارہ"`
  - Arabic: `"المركز الرائد لتعليم اللغة العربية والعلوم القرآنية عبر الإنترنت"`
  - English: `"Authentic Online Arabic & Quranic Education"`
- **Main Heading (H1)**:
  - Urdu: `"قرآنی و عربی علوم کی مستند اور معیاری تعلیم"`
  - Arabic: `"تعليم متميز في رحاب اللغة العربية والعلوم القرآنية"`
  - English: `"Master Quranic & Classical Arabic with Academic Excellence"`
- **Subheading (Paragraph)**:
  - Urdu: `"نور الہدیٰ اکیڈمی کے باضابطہ نصاب کے ذریعے علمِ لسان، علم النحو، علم الصرف اور فہمِ قرآن میں مہارت حاصل کریں۔ مستند اساتذہ، منظم اسباق اور لچکدار آن لائن نظام۔"`
  - Arabic: `"اكتسب التميز في علوم اللسان والنحو والصرف وفهم القرآن الكريم عبر مناهج أكاديمية نور الهدى المنظمة، على يد نخبة من الأساتذة وبنظام تعليمي مرن."`
  - English: `"Develop deep fluency in Arabic Grammar (Nahw), Morphology (Sarf), and Conversational Arabic through Noorul Huda Academy's structured, flexible online programs."`
- **Call-to-Action Buttons**:
  - Primary CTA: `"مجوزہ کورسز دیکھیں"` / `"استكشف المقررات المقترحة"` / `"Explore Proposed Courses"` (href: `#courses`)
  - Secondary CTA: `"واٹس ایپ پر رہنمائی حاصل کریں"` / `"تواصل عبر واتساب"` / `"Contact via WhatsApp"` (href: WhatsApp link or `/[locale]/contact`)
- **Trust Features (Three Pillars)**:
  1. `"روایتی و مستند نصاب"` / `"منهج أصيل ومعتمد"` / `"Authentic Classical Curriculum"`
  2. `"منظم مرحلہ وار تدریس"` / `"تدرج تعليمي منهجي"` / `"Step-by-Step Pedagogical Mastery"`
  3. `"سند و باقاعدہ جانچ"` / `"تقييم دوري وشهادات معتمدة"` / `"Certified Learning & Progress"`

#### Courses Section (`frontend/src/components/home/CoursesSection.tsx`)
- **Badge**: `"مجوزہ نصاب و کورسز"` / `"البرامج المقترحة"` / `"Academic Programs"`
- **Title (H2)**: `"اکیڈمی کے بنیادی عربی تعلیمی پروگرام"` / `"البرامج التأسيسية في اللغة العربية"` / `"Foundational Arabic Language Programs"`
- **Description**: `"عربی زبان و گرامر کے یہ ابتدائی تین کورسز طلبہ کو عربی زبان کے بنیادی قواعد سے لے کر قرآنی تطبیق تک مرحلہ وار تیار کرنے کے لیے مرتب کیے جا رہے ہیں۔"`
- **Draft Notice Box**: `"نوٹ: فیس، دورانیہ اور نصاب کی حتمی تفصیلات اکیڈمی کی توثیق کے بعد جاری کی جائیں گی۔"` / `"Notice: Course fees, durations, and final schedules are draft records pending official academy confirmation."`

#### About Section (`frontend/src/components/home/AboutSection.tsx`)
- **Badge**: `"تعارف و منہج"` / `"نبذة ومنهج"` / `"Philosophy & Vision"`
- **Title (H2)**: `"نور الہدیٰ اکیڈمی کا فکری و تعلیمی پس منظر"` / `"الرؤية والمنهج في أكاديمية نور الهدى"` / `"About Noorul Huda Academy"`
- **Paragraph 1**: `"نور الہدیٰ اکیڈمی کا قیام خالصتاً اس مقصد کے تحت عمل میں لایا جا رہا ہے کہ جدید دور کے تقاضوں کے مطابق ہر سنجیدہ طالب علم کو قرآنی زبان کے فہم سے آراستہ کیا جائے۔"`
- **Paragraph 2**: `"ہم روایتی اسلامی علوم کی استواری کو جدید معلوماتی ٹیکنالوجی کے ساتھ ہم آہنگ کرتے ہیں تاکہ آن لائن سیکھنے کا تجربہ منظم اور اثر انگیز ہو۔"`
- **4 Core Pillars**:
  1. **سند و اصالت (Authenticity & Heritage)**: `"روایتی علوم کے اصولوں کی پاسداری اور مستند علمی بنیادیں۔"`
  2. **تدریج و تسلسل (Gradual Progression)**: `"آسان سے مشکل کی طرف منظم مرحلہ وار تعلیمی سفر۔"`
  3. **فہمِ قرآن کا حصول (Quranic Comprehension)**: `"قواعد کے ساتھ ساتھ قرآنی آیات سے براہ راست ربط۔"`
  4. **انفرادی توجہ و نگرانی (Personal Mentorship)**: `"ہر طالب علم کی عملی مشقوں اور کارکردگی کی نگرانی۔"`

#### Methodology Section (`frontend/src/components/home/MethodologySection.tsx`)
- **Badge**: `"طریقہ کار"` / `"المنهجية التعليمية"` / `"Methodology"`
- **Title (H2)**: `"ہماری چار سطحی تعلیمی حکمت عملی"` / `"منظومتنا التعليمية المتدرجة"` / `"Our Four-Tiered Pedagogical Framework"`
- **Description**: `"ہماری تدریس محض نظری قواعد تک محدود نہیں بلکہ مشق، تطبیق اور براہِ راست تفہیم پر مرکوز ہے۔"`
- **4 Pedagogical Steps**:
  - **Step 01: بنیادی قواعد و تصورات / Rule Conceptualization**: `"ہر موضوع کے آسان اور واضح قواعد کی تفہیم۔"`
  - **Step 02: عملی گردان و تمارین / Pattern Drills**: `"روزانہ کی بنیاد پر تحریری اور زبانی مشقیں۔"`
  - **Step 03: قرآنی و ادبی تطبیق / Quranic Application**: `"قواعد کا قرآنی آیات اور کلاسیکی عربی پر اطلاق۔"`
  - **Step 04: مسلسل جائزہ و جانچ / Continuous Evaluation**: `"ہفتہ وار سوالات اور اساتذہ کی رہنمائی۔"`

#### Faculty Section (`frontend/src/components/home/FacultySection.tsx`)
- **Badge**: `"اساتذہ کرام"` / `"الكادر التعليمي"` / `"Faculty"`
- **Title (H2)**: `"علمی دیانت اور اساتذہ کا انتخاب"` / `"الأمانة العلمية واختيار الأساتذة"` / `"Academic Honesty & Faculty Standards"`
- **Description**: `"نور الہدیٰ اکیڈمی اساتذہ کے انتخاب میں اعلیٰ ترین علمی، تعلیمی اور اخلاقی معیارات کو ملحوظ رکھتی ہے۔"`
- **Transparency Note (H2 / Statement Box)**:
  `"علمی دیانت کے پیش نظر ہم جعلی اسناد یا غیر مصدقہ کوائف شائع نہیں کرتے۔ اساتذہ کا باضابطہ تقرر عمل میں آنے کے بعد مکمل کوائف سامنے لائے جائیں گے۔"` / `"Upholding our academic honesty policy, we do not publish fictional profiles or unverified credentials. Official faculty profiles will be published once faculty appointments are finalized."`

#### Resources Section (`frontend/src/components/home/ResourcesSection.tsx`)
- **Badge**: `"تعلیمی معاونات"` / `"المكتبة والوسائل"` / `"Educational Library"`
- **Title (H2)**: `"مفت علمی وسائل و کتب"` / `"مصادر تعليمية مجانية"` / `"Complimentary Learning Resources"`
- **Description**: `"عربی زبان کے شائقین کے لیے تیار کیے جانے والے خلاصہ جات، نوٹس اور رہبر جدول۔"`
- **3 Upcoming Resource Cards**:
  1. `"خلاصہ علم النحو (جدول)"` — Badge: `"عنقریب دستیاب ہوگا"` / `"Coming Soon"`
  2. `"میزانِ صرف و ابوابِ ثلاثی"` — Badge: `"زیرِ تیاری"` / `"In Preparation"`
  3. `"قرآنی لغات و بنیادی مفردات"` — Badge: `"عنقریب دستیاب ہوگا"` / `"Coming Soon"`

#### Testimonials Section (`frontend/src/components/home/TestimonialsSection.tsx`)
- **Badge**: `"طلبہ کے تاثرات"` / `"آراء الدارسين"` / `"Student Feedback"`
- **Title (H2)**: `"مستند و حقیقی آراء کا عزم"` / `"شهادات موثقة وشفافة"` / `"Verified Student Experiences"`
- **Description**: `"ہم اپنے تعلیمی معیار کے حوالے سے شفافیت پر یقین رکھتے ہیں۔"`
- **Integrity Notice**:
  `"نور الہدیٰ اکیڈمی من گھڑت یا جعلی تاثرات شائع کرنے سے سختی سے گریز کرتی ہے۔ پہلے تعلیمی سیشن کی تکمیل کے بعد طلبہ کے حقیقی تاثرات یہاں درج کیے جائیں گے۔"` / `"Noorul Huda Academy strictly avoids fabricated testimonials. This section will feature verified reviews once our inaugural cohort completes their courses."`

#### WhatsApp CTA Section (`frontend/src/components/home/WhatsAppCtaSection.tsx`)
- **Title (H2)**: `"آج ہی قرآنی عربی سیکھنے کا آغاز کریں"` / `"ابدأ رحلتك في تعلم لغة القرآن اليوم"` / `"Begin Your Arabic Journey Today"`
- **Description**: `"کورسز کی تفصیلات، نظام الاوقات اور داخلے کی معلومات کے لیے ہمارے تعلیمی مشیر سے رابطہ کریں۔"`
- **Button**: `"واٹس ایپ پر رابطہ کریں"` / `"استشرنا عبر واتساب"` / `"Consult via WhatsApp"`

---

### 1.2. Analysis: Actual Data vs. AI-Written/Generic Copy

| Homepage Section | Copy Origin | Classification | Notes |
| :--- | :--- | :--- | :--- |
| **Academy Name & Brand** | User Provided | **ACTUAL ACADEMY DATA** | Verified against official logo and project title. |
| **Official Logo** | User Provided | **ACTUAL ACADEMY DATA** | Authentic logo present in root `logo.jpg` and `public/brand/logo.jpg`. |
| **Educational Scope** | User Specified | **ACTUAL ACADEMY DATA** | Classical Arabic, Nahw, Sarf, Spoken Arabic, Quranic focus. |
| **Hero Tagline & Descriptions** | AI Authored | **PROPOSED / CONCEPTUAL** | Formulated to represent classical Islamic pedagogy. Accurate to domain, but not yet ratified by academy owner. |
| **3 Proposed Course Cards** | AI Authored | **DRAFT CURRICULUM** | Explicitly badged as `isDraft: true`. Syllabi, durations, and fees await academic council approval. |
| **4 Methodology Steps** | AI Authored | **PROPOSED PEDAGOGICAL MODEL** | Traditional 4-step framework (theory, drill, application, testing). |
| **Faculty Statements** | AI Authored | **INSTITUTIONAL POLICY DRAFT** | Zero fake teachers invented; transparent disclaimer. |
| **Testimonials Notice** | AI Authored | **INSTITUTIONAL POLICY DRAFT** | Zero fake testimonials invented; transparent disclaimer. |

---

## 2. Academy Information & Institutional Content

Inspected across dedicated pages: `/[locale]/about`, `/[locale]/teachers`, `/[locale]/resources`, `/[locale]/blog`, `/[locale]/faq`.

### 2.1. Introduction & Background
- **Content**: Located at `/[locale]/about`. Explains the founding rationale of the academy: uniting traditional Islamic scholarship (Dars-e-Nizami foundations) with modern digital learning infrastructure for global accessibility.
- **Status**: Well-structured educational vision. However, **no historical establishment year, physical address, founder name, or legal entity registration number** has been provided by the project owner.

### 2.2. Mission & Vision
- **Vision**: `"To be a trusted global center empowering seekers of knowledge worldwide to understand the Book of Allah directly through authentic linguistic mastery."`
- **Mission**: `"To unite classical scholarship with modern interactive technology, making syntax, morphology, and spoken Arabic accessible to every dedicated student."`
- **Verification Status**: Coherent institutional mission; pending owner sign-off.

### 2.3. Methodology
- **Four-Tiered Framework**:
  1. *Rule Conceptualization*: Definition of linguistic rules with clear classical examples.
  2. *Pattern Drills*: Structured conjugation and morphological drill patterns.
  3. *Quranic Application*: Syntactic and morphological parsing (Tarkib) of Quranic verses.
  4. *Continuous Evaluation*: Quizzes, assignments, and personalized teacher guidance.

### 2.4. Faculty & Instructors
- **Page**: `/[locale]/teachers`.
- **Roster**: **Empty by design**. Transparent banner states: *"Faculty Cohort Review in Progress. Official instructor rosters and verified bios will appear here upon completion of our faculty vetting process."*
- **Four Stated Faculty Standards**:
  1. Verified Scholarly Qualifications (Dars-e-Nizami graduate or University Arabic degree).
  2. Pedagogical Mastery.
  3. Phonetic & Recitation Precision (Makharij).
  4. Ethical & Mentorship Values.
- **Faculty Recruitment CTA**: `"Are You an Experienced Arabic Educator?"` linking to `/[locale]/contact?type=TEACHING_APPLICATION`.

### 2.5. Testimonials
- **Status**: **Zero testimonials published**. Explicit commitment banner: *"Noorul Huda Academy strictly avoids fabricated testimonials. This section will feature verified reviews once our inaugural cohort completes their courses."*

### 2.6. Educational Blog / Articles
Located at `/[locale]/blog` with 3 complete articles written in Urdu, Arabic, and English:
1. `five-milestones-classical-arabic`: *"The Five Essential Milestones for Learning Classical Arabic"* (5 min read)
2. `why-sarf-is-the-mother-of-arabic`: *"Why Sarf (Morphology) is the Mother of Arabic Sciences"* (4 min read)
3. `common-pitfalls-in-nahw`: *"Navigating Common Grammatical Pitfalls in Nahw"* (6 min read)
- **Verification Status**: Educational guidance articles. Author is attributed to `"Noorul Huda Academy"` via Schema.org rather than inventing personal author names.

### 2.7. Unverified Claims Flagged for Owner Review
1. **Accreditation / Certificates**: FAQs and Hero state that students who complete courses receive an *"academy certificate"*. The legal recognition, issuing authority, or accreditation of this certificate is currently unspecified.
2. **"Global Platform / Worldwide Students"**: Website states the academy serves students worldwide. No student registry or international payment processing beyond local Pakistani methods currently exists.
3. **Office Hours & Response Times**: Contact page displays *"Within 24 to 48 business hours"*; owner must verify whether staff can commit to this SLA.

---

## 3. Courses Audit

The platform displays course information through two distinct mechanisms:

### 3.1. Static Proposed Courses (Content Dictionaries)
Stored in `frontend/src/content/translations.ts` and rendered on Homepage, Footer, and Course Static Outlines:

| Course Slug | Course Title (EN / UR) | Category | Level | Duration | Status | Modules Defined |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `spoken-arabic` | Spoken Arabic (Al-Muhadathah) / عربی بول چال | Linguistics & Conversation | Beginner to Intermediate | Draft Under Review | Draft (`isDraft: true`) | 3 Modules (Greetings, Home & Family, Public Life) |
| `arabic-grammar-nahw` | Arabic Grammar (Al-Nahw) / علم النحو | Grammar & Syntax | Beginner to Intermediate | Draft Under Review | Draft (`isDraft: true`) | 3 Modules (Syntax Foundations, Phrases & Sentences, Case System) |
| `arabic-morphology-sarf` | Arabic Morphology (Al-Sarf) / علم الصرف | Derivation & Verb Forms | Beginner to Intermediate | Draft Under Review | Draft (`isDraft: true`) | 3 Modules (Principles of Sarf, Triliteral Forms, Augmented Forms) |

### 3.2. Dynamic Database Courses (LMS Backend API)
Rendered on `/[locale]/courses` (Course Catalog) and `/[locale]/courses/[slug]` (Course Details):
- **Catalog Page (`CourseFilter.tsx`)**: Queries `/api/v1/lms/courses?page=1&page_size=12&locale=...` directly from the database.
- **Course Detail View (`CourseDetailView.tsx`)**: Queries `/api/v1/lms/courses/[slug]?locale=...` to load published modules, lessons, video durations, free preview status, and pricing.
- **Current Database State**: In an unseeded database, the catalog displays the user-friendly empty state:
  - Urdu: `"کوئی کورس دستیاب نہیں ہے — اپنی تلاش کے الفاظ یا فلٹرز تبدیل کر کے دوبارہ کوشش کریں۔"`
  - English: `"No courses found — Try adjusting your search terms or filter selections."`
- **Live Enrollment Integration**: When a database course exists, `CourseEnrollmentCTA.tsx` displays live checkout (`PaymentCheckoutModal`), checking authentication and triggering payment proof submission to `/api/v1/lms/payments`.

---

## 4. Comprehensive Links Audit

Every link across the marketing website was audited for destination, source component, and operational status:

| # | Link Label / Element | Destination URL / Route | Defining Component / File | Link Type | Operational Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Academy Logo & Brand** | `/[locale]` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 2 | **Nav: Courses** | `/[locale]/courses` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 3 | **Nav: About Us** | `/[locale]/about` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 4 | **Nav: Faculty / Teachers** | `/[locale]/teachers` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 5 | **Nav: Resources** | `/[locale]/resources` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 6 | **Nav: Blog / Articles** | `/[locale]/blog` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 7 | **Nav: FAQ** | `/[locale]/faq` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 8 | **Nav: Contact** | `/[locale]/contact` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 9 | **Nav: WhatsApp Button** | `https://wa.me/${whatsappNumber}` or `/[locale]/contact` | `Navbar.tsx`, `HeroSection.tsx` | External / Fallback | **REQUIRES ENV VAR** (`NEXT_PUBLIC_WHATSAPP_NUMBER`) |
| 10 | **Nav: Student Portal** (Unauth) | `/[locale]/login` | `Navbar.tsx`, `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 11 | **Nav: Student Portal** (Student) | `/[locale]/portal/student` | `Navbar.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 12 | **Nav: Teacher Portal** (Teacher) | `/[locale]/portal/teacher` | `Navbar.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 13 | **Nav: Admin Portal** (Admin) | `/[locale]/portal/admin` | `Navbar.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 14 | **Hero: Explore Courses CTA** | `#courses` | `HeroSection.tsx` | In-page Anchor | **REAL & FUNCTIONAL** |
| 15 | **Hero: WhatsApp CTA** | `https://wa.me/...` or `/[locale]/contact` | `HeroSection.tsx` | External / Fallback | **REQUIRES ENV VAR** |
| 16 | **Home Course Cards (x3)** | `/[locale]/courses/${slug}` | `CoursesSection.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 17 | **Home Courses: Browse All CTA**| `/[locale]/courses` | `CoursesSection.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 18 | **WhatsApp Banner CTA** | `https://wa.me/?text=Assalam-o-Alaikum...` | `WhatsAppCtaSection.tsx` | External Link | **MISSING PHONE NUMBER** (Opens WhatsApp without number) |
| 19 | **About Page: View Courses** | `/[locale]/courses` | `about/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 20 | **Faculty: Join Faculty CTA** | `/[locale]/contact?type=TEACHING_APPLICATION` | `teachers/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 21 | **Catalog Course Cards** | `/[locale]/courses/${course.slug}` | `CourseFilter.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 22 | **Course Detail: Back to Courses**| `/[locale]/courses` | `CourseDetailView.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 23 | **Course Detail: WhatsApp Inquire**| `https://wa.me/...` or `/[locale]/contact?...` | `CourseDetailView.tsx` | External / Fallback | **REQUIRES ENV VAR** |
| 24 | **Course Detail: Register Interest**| `/[locale]/contact?course=...&type=...` | `CourseDetailView.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 25 | **Course Detail: Enroll (Unauth)**| `/[locale]/login?redirect=...` | `CourseEnrollmentCTA.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 26 | **Course Detail: Student Portal**| `/[locale]/portal/student/enrollments` | `CourseEnrollmentCTA.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 27 | **Course Detail: Go to Classroom**| `/[locale]/classroom/${course.id}` | `CourseEnrollmentCTA.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 28 | **Resource Cards: Notify Me** | `/[locale]/contact?type=GENERAL&subject=...` | `resources/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 29 | **Articles: Article Links (x3)** | `/[locale]/blog/${slug}` | `blog/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 30 | **Article Detail: Back to Blog** | `/[locale]/blog` | `blog/[slug]/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 31 | **Article Detail: View Courses** | `/[locale]/courses` | `blog/[slug]/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 32 | **Contact: WhatsApp Link** | `https://wa.me/${whatsappNumber}` | `contact/page.tsx` | External Link | **HIDDEN IF UNSET** (Shows unavailable text) |
| 33 | **Contact: Email Link** | `mailto:${officialEmail}` | `contact/page.tsx` | External Link | **HIDDEN IF UNSET** (Shows unavailable text) |
| 34 | **FAQ: Have a Question CTA** | `/[locale]/contact` | `faq/page.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 35 | **Footer: Quick Links (7 links)** | `/[locale]/about`, `/teachers`, etc. | `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 36 | **Footer: Course Links (3 links)**| `/[locale]/courses/${slug}` | `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 37 | **Footer: Privacy Policy** | `/[locale]/privacy` | `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 38 | **Footer: Terms of Service** | `/[locale]/terms` | `Footer.tsx` | Internal Route | **REAL & FUNCTIONAL** |
| 39 | **Social: YouTube** | *None* | *None* | External Link | **MISSING / NOT CONFIGURED** |
| 40 | **Social: Facebook** | *None* | *None* | External Link | **MISSING / NOT CONFIGURED** |
| 41 | **Social: Instagram** | *None* | *None* | External Link | **MISSING / NOT CONFIGURED** |

---

## 5. Images and Branding Audit

### 5.1. Official Academy Logo
- **Asset Location**:
  - `frontend/public/brand/logo.jpg` (34,763 bytes)
  - `logo.jpg` (repository root)
- **Visual Description**: Circular emblem featuring classical Islamic calligraphic rendering of *"نور الهدى"* (Noorul Huda) enclosed in deep green and gold decorative borders.
- **Implementation Status**: **CORRECTLY USED**.
  - Rendered in `Navbar.tsx` (48x48px circle, priority load).
  - Rendered in `Footer.tsx` (48x48px circle).
  - Rendered in `HeroSection.tsx` (220x220px emblem presentation card).
  - Rendered in `about/page.tsx` (160x160px banner emblem).
  - Injected in Schema.org `JsonLd.tsx` as official organization logo (`https://noorulhuda.academy/brand/logo.jpg`).

### 5.2. Other Images & Media Assets
- **Stock Photos**: **NONE**. The website intentionally avoids stock photographs of random students, classrooms, or fake models.
- **AI-Generated Portraits**: **NONE**. No AI portraits of fake teachers or scholars are used.
- **Default SVG Icons**:
  - `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg` exist in `frontend/public/` as default Next.js starter assets. None are referenced in marketing components.
- **Iconography**: Clean, consistent vector iconography provided by `lucide-react` matching brand color palette:
  - Deep Islamic Green (`#0A5F42`)
  - Accent Leaf Green (`#008102`)
  - Olive Green (`#68912B`)
  - Warm Off-White (`#F7FAF5`)
  - Sage White (`#EAF2E7`)

---

## 6. Contact Information Audit

The contact information currently displayed or rendered was audited directly from source code and environment variables:

| Channel | Exact Value Displayed in UI | Source Location | Verification Status |
| :--- | :--- | :--- | :--- |
| **Phone Number** | None displayed | N/A | **MISSING / NOT CONFIGURED** |
| **WhatsApp Number** | Configurable via `NEXT_PUBLIC_WHATSAPP_NUMBER` (Default: blank; fallback notice displayed) | `frontend/src/lib/config.ts` | **PENDING OWNER CONFIGURATION** |
| **WhatsApp Display** | Configurable via `NEXT_PUBLIC_WHATSAPP_DISPLAY` (Default: blank; fallback notice displayed) | `frontend/src/lib/config.ts` | **PENDING OWNER CONFIGURATION** |
| **Official Email** | `info@noorulhuda.academy` (Footer fallback) or `NEXT_PUBLIC_OFFICIAL_EMAIL` | `Footer.tsx` & `config.ts` | **GENERIC DOMAIN EMAIL** (Needs owner inbox setup) |
| **Physical Address** | `"Pakistan / Online Worldwide Platform"` | `Footer.tsx` & `contact/page.tsx` | **GENERAL STATEMENT** (No street address given) |
| **Advising Hours** | Configurable via `NEXT_PUBLIC_OFFICE_HOURS` (Fallback: *"Advisory schedule will be published prior to cohort launch."*) | `contact/page.tsx` | **PLACEHOLDER FALLBACK** |
| **Response Time** | Configurable via `NEXT_PUBLIC_RESPONSE_COMMITMENT` (Fallback: *"Routine inquiries are typically reviewed within 24 to 48 business hours."*) | `contact/page.tsx` | **PLACEHOLDER FALLBACK** |
| **YouTube Channel** | None | N/A | **NOT PROVIDED** |
| **Facebook Page** | None | N/A | **NOT PROVIDED** |
| **Instagram Account**| None | N/A | **NOT PROVIDED** |

---

## 7. Final Summary

### A. Verified Actual Academy Information Currently Present
1. **Official Academy Identity**: Name in English (*Noorul Huda Academy*), Urdu (*نور الہدیٰ اکیڈمی*), and Arabic (*أكاديمية نور الهدى*).
2. **Official Academy Emblem**: High-resolution authentic logo `logo.jpg` embedded throughout header, hero, about banner, and footer.
3. **Core Educational Mission**: Focus on classical Arabic grammar (*Nahw*), morphology (*Sarf*), spoken conversation, and direct Quranic comprehension.
4. **Geographic Base**: Pakistan origin with worldwide digital delivery.
5. **Interactive Inquiry Capture System**: Live, functional `ContactForm` connected to backend `/api/v1/inquiries` and admin inquiries queue.
6. **Student & Staff Portals**: Functional authenticated routing to `/portal/student`, `/portal/teacher`, and `/portal/admin`.
7. **Trilingual Localization Engine**: 100% parity across Urdu (RTL with Nastaliq font), Arabic (RTL with Amiri font), and English (LTR).

### B. Generic, Sample, or Conceptual Information That May Need Replacement
1. **Three Static Course Syllabi**: `spoken-arabic`, `arabic-grammar-nahw`, and `arabic-morphology-sarf` modules are initial conceptual drafts. The academy owner/academic committee should review and replace them with finalized syllabi, tuition fees, and durations.
2. **Four Proposed Pedagogical Pillars**: Conceptual framework (Authenticity, Gradual Progression, Quranic Focus, Mentorship) awaiting official institutional ratification.
3. **Fallback Email Address**: `info@noorulhuda.academy` in the footer should be confirmed as an active mailbox or updated to the official address.
4. **Legal Terms & Privacy Drafts**: Preliminary operational policies at `/privacy` and `/terms` must be reviewed by legal counsel prior to formal business operations.
5. **WhatsApp CTA Button without Number**: In `WhatsAppCtaSection.tsx`, the URL `https://wa.me/?text=...` is missing a phone number and should use the configured phone number from `siteConfig.whatsappNumber`.

### C. Missing Academy Information, Links, Images, or Configuration
1. **Active WhatsApp Business Number**: Needs to be supplied in `frontend/.env` via `NEXT_PUBLIC_WHATSAPP_NUMBER` and `NEXT_PUBLIC_WHATSAPP_DISPLAY`.
2. **Official Admissions Email**: Needs to be configured in `frontend/.env` via `NEXT_PUBLIC_OFFICIAL_EMAIL`.
3. **Official Social Media Profiles**: No YouTube, Facebook, or Instagram accounts are linked anywhere on the website.
4. **Physical Campus / Administrative Office Address**: Only generalized as "Pakistan"; no city, district, or office address is provided.
5. **Teacher Biographies & Credentials**: Faculty section is currently a transparent placeholder awaiting verified instructor appointments.
6. **Student Reviews / Testimonials**: Testimonials section is currently a transparent placeholder awaiting completion of the inaugural student cohort.
7. **Downloadable Course Guides / PDF Primers**: The three educational charts in `/resources` are currently marked as "Coming Soon / In Preparation".
