# Phase 1: Brand System & UI/UX Architecture Specification

**Project:** Noorul Huda Academy (نور الہدیٰ اکیڈمی)  
**Status:** Design Proposal for Approval  
**Focus:** Brand System, Multilingual Typography (Urdu, Arabic, English), RTL/LTR Architecture, and Homepage/Course Wireframes.

---

## 1. Brand Identity & Visual Language

### 1.1 Strict Color Palette & Tailwind Tokens

The academy's visual identity is rooted in Islamic tradition and modern educational aesthetics—clean, tranquil, academic, and free from superficial decorations or unapproved gold gradients.

| Token Name | Hex Code | Semantic Role in UI | Accessibility Contrast (WCAG AA/AAA) |
| :--- | :--- | :--- | :--- |
| `brand-deep` | `#0A5F42` | Primary header bars, major CTAs, active badges | Contrast ratio 7.4:1 on `#F7FAF5` (Passes AAA) |
| `brand-leaf` | `#008102` | Interactive hover states, progress bars, WhatsApp icon | Contrast ratio 4.6:1 on `#F7FAF5` (Passes AA) |
| `brand-olive` | `#68912B` | Module badges, category tags, secondary indicators | Sub-headers, borders, tag backgrounds |
| `brand-surface` | `#F7FAF5` | Primary application canvas and body background | Crisp, glare-free, organic white |
| `brand-pale` | `#EAF2E7` | Card surfaces, hero callouts, table header fills | Subtle separation without harsh lines |
| `brand-text` | `#1C2921` | Headings, primary paragraph copy, form labels | Contrast ratio 14.2:1 on `#F7FAF5` (Passes AAA) |
| `brand-muted` | `#4A5E52` | Secondary timestamps, breadcrumbs, descriptions | Contrast ratio 5.1:1 on `#F7FAF5` (Passes AA) |
| `brand-border` | `#DCE6D8` | Card borders, table cell dividers, form inputs | Subtle 1px structural framing |

### 1.2 Official Logo Treatment
- The original calligraphy *"نور الہدیٰ اکیڈمی"* and emblem are preserved with zero distortion or color changes.
- In the UI navigation and headers, the emblem is paired with its authentic script.
- For compact responsive views and browser tab favicons, the arched dome and Quran emblem will serve as the standalone mark.

---

## 2. Multilingual Typography & Bidirectional (RTL/LTR) Engine

### 2.1 Font Stack Strategy
| Language | Default Direction | Primary Font Family | Fallback Stack | Line-Height Strategy |
| :--- | :---: | :--- | :--- | :--- |
| **Urdu (`ur`)** *(Default)* | **RTL** | *Noto Nastaliq Urdu* / *Gulzar* | `Jameel Noori Nastaleeq`, `Arial`, serif | Increased leading (`leading-relaxed` to `leading-loose`, min `1.9`) to prevent diacritic and vertical vowel clipping. |
| **Arabic (`ar`)** | **RTL** | *Amiri* / *Noto Naskh Arabic* | `Traditional Arabic`, `Arial`, serif | Classical Naskh shaping (`leading-normal` to `leading-relaxed`, min `1.7`). |
| **English (`en`)** | **LTR** | *Plus Jakarta Sans* | `Inter`, `system-ui`, sans-serif | Modern geometric grotesque (`leading-normal`, `1.5`). |

### 2.2 RTL/LTR Layout Mechanics
- Every page dynamically derives `dir="rtl"` (for `ur` and `ar`) or `dir="ltr"` (for `en`) at the root `<html>` element.
- Tailwind CSS logical properties are enforced throughout all components:
  - `ms-*` (margin-inline-start) instead of `ml-*`
  - `me-*` (margin-inline-end) instead of `mr-*`
  - `ps-*` (padding-inline-start) instead of `pl-*`
  - `pe-*` (padding-inline-end) instead of `pr-*`
  - `start-0` / `end-0` instead of `left-0` / `right-0`
- Icons indicating direction (e.g., arrow chevrons, curriculum progress steps) automatically mirror in RTL modes (`rtl:rotate-180`).

---

## 3. Wireframe & Structural Layouts

### 3.1 Global Header & Navigation
```
+-------------------------------------------------------------------------------------------------------+
|  [Logo Emblem + نور الہدیٰ اکیڈمی]    |  Courses  |  About  |  Teachers  |  Resources  |  Blog  |  Contact |
|  [Language Switcher: اردو | العربية | EN]  [WhatsApp Quick CTA]  [Student Portal / Login Button]      |
+-------------------------------------------------------------------------------------------------------+
```

### 3.2 Homepage Section Hierarchy
```
[Section 1: Hero Banner]
├── High-impact authentic Urdu headline: "قرآنی و عربی علوم کی مستند اور معیاری تعلیم"
├── Value proposition paragraph highlighting classical scholarship + modern digital learning
├── Dual CTAs: [Explore Courses / کورسز دیکھیں] (Primary Deep Green) + [WhatsApp Advice / واٹس ایپ پر رہنمائی]
└── Visual Feature: Academy Crest / Curriculum Highlight Card (Soft green tint)

[Section 2: The Three Initial Courses (Draft & Editable)]
├── Header: "مقبول و مجوزہ عربی کورسز" (Featured Arabic Courses)
├── Card 1: عربی بول چال (Spoken Arabic) - Practical conversation, daily dialogue, audio exercises
├── Card 2: علم النحو (Arabic Grammar) - Classical syntax, sentence analysis (Tarkib), Quranic parsing
├── Card 3: علم الصرف (Arabic Morphology) - Word formation, verb roots (Abwab), conjugations
└── Note: "فیس اور نصاب کی حتمی تفصیلات انتظامیہ کی منظوری کے بعد شامل کی جائیں گی" (Transparent Draft Status)

[Section 3: Four Pillars of Noorul Huda Academy]
├── Pillar 1: مستند نصاب (Authentic, time-tested Islamic scholarship curriculum)
├── Pillar 2: قابل اساتذہ (Experienced scholars with recognized academic credentials)
├── Pillar 3: لچکدار نظامِ تدریس (Self-paced and live structured learning schedules)
└── Pillar 4: علمی رہنمائی و جانچ (Direct academic feedback, regular quizzes & certification)

[Section 4: Learning Methodology & Progression]
├── Step 1: اندراج و بنیاد (Enrollment & phonetics/foundational concepts)
├── Step 2: گرامر و فہمِ لسان (In-depth grammar & vocabulary building)
├── Step 3: تطبیق و مشق (Application on Quranic and Hadith texts)
└── Step 4: امتحان و سند (Formal evaluation & verifiable academy certificate)

[Section 5: Direct WhatsApp Advisory Call-to-Action]
├── Direct green-tinted card with WhatsApp icon and click-to-chat button
└── Guaranteed response for admission and course inquiries

[Section 6: Institutional Footer]
├── Academy logo and legal disclaimer
├── Multilingual navigation links & sitemap
├── Student portal login quick link
└── Copyright & privacy compliance notices
```

---

## 4. Initial Course Catalog Modeling (Draft Stage)

| Course Identifier | Urdu Title | Arabic Title | English Title | Focus Area | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `spoken-arabic` | **عربی بول چال** | **المحادثة العربية** | **Spoken Arabic** | Fluency, dialogue, conversational vocabulary | `DRAFT_PENDING_CONFIRMATION` |
| `arabic-grammar-nahw` | **علم النحو (عربی گرامر)** | **النحو العربي** | **Arabic Grammar (Nahw)** | Sentence composition, parsing, declension (*I'rab*) | `DRAFT_PENDING_CONFIRMATION` |
| `arabic-morphology-sarf` | **علم الصرف** | **الصرف العربي** | **Arabic Morphology (Sarf)** | Verb roots (*Awzan*), templates, etymology | `DRAFT_PENDING_CONFIRMATION` |
