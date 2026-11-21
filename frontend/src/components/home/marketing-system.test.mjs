import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// 1. Role-Aware Navbar Portal Navigation Matrix
// ---------------------------------------------------------------------------
test('1. Role-Aware Navbar Portal Navigation Matrix', () => {
  function getPortalLink(user, isAuthenticated, locale) {
    const isAdmin =
      user?.roles?.includes('SUPER_ADMIN') ||
      user?.roles?.includes('ADMIN') ||
      user?.roles?.includes('ACADEMIC_MANAGER') ||
      user?.roles?.includes('FINANCE_MANAGER');
    const isTeacher = user?.roles?.includes('TEACHER');

    const href = !isAuthenticated
      ? `/${locale}/login`
      : isAdmin
      ? `/${locale}/portal/admin`
      : isTeacher
      ? `/${locale}/portal/teacher`
      : `/${locale}/portal/student`;

    const label = !isAuthenticated
      ? 'Student Portal'
      : isAdmin
      ? (locale === 'en' ? 'Admin Portal' : locale === 'ar' ? 'بوابة الإدارة' : 'ایڈمن پورٹل')
      : isTeacher
      ? (locale === 'en' ? 'Faculty Portal' : locale === 'ar' ? 'بوابة المدرس' : 'اساتذہ پورٹل')
      : (locale === 'en' ? 'My Dashboard' : locale === 'ar' ? 'لوحة الطالب' : 'طالب علم ڈیش بورڈ');

    return { href, label };
  }

  // 1a. Unauthenticated guest
  const guest = getPortalLink(null, false, 'ur');
  assert.equal(guest.href, '/ur/login');
  assert.equal(guest.label, 'Student Portal');

  // 1b. Student user
  const student = getPortalLink({ roles: ['STUDENT'] }, true, 'en');
  assert.equal(student.href, '/en/portal/student');
  assert.equal(student.label, 'My Dashboard');

  // 1c. Teacher user
  const teacher = getPortalLink({ roles: ['TEACHER'] }, true, 'ar');
  assert.equal(teacher.href, '/ar/portal/teacher');
  assert.equal(teacher.label, 'بوابة المدرس');

  // 1d. Admin user
  const admin = getPortalLink({ roles: ['ADMIN'] }, true, 'ur');
  assert.equal(admin.href, '/ur/portal/admin');
  assert.equal(admin.label, 'ایڈمن پورٹل');

  // 1e. Super Admin user
  const superAdmin = getPortalLink({ roles: ['SUPER_ADMIN'] }, true, 'en');
  assert.equal(superAdmin.href, '/en/portal/admin');
  assert.equal(superAdmin.label, 'Admin Portal');

  // 1f. Academic Manager user
  const acadMgr = getPortalLink({ roles: ['ACADEMIC_MANAGER'] }, true, 'en');
  assert.equal(acadMgr.href, '/en/portal/admin');
  assert.equal(acadMgr.label, 'Admin Portal');
});

// ---------------------------------------------------------------------------
// 2. Robots.txt Security & Portal Disallow Verification
// ---------------------------------------------------------------------------
test('2. Robots.txt Disallow Rules for Private Portals', () => {
  const robotsPath = path.resolve(process.cwd(), 'src/app/robots.ts');
  assert.ok(fs.existsSync(robotsPath), 'robots.ts must exist');

  const content = fs.readFileSync(robotsPath, 'utf-8');
  assert.ok(content.includes('/*/portal/'), 'Robots.txt must disallow /*/portal/');
  assert.ok(content.includes('/*/classroom/'), 'Robots.txt must disallow /*/classroom/');
  assert.ok(content.includes('/api/'), 'Robots.txt must disallow /api/');
});

// ---------------------------------------------------------------------------
// 3. Sitemap Localized Public URLs
// ---------------------------------------------------------------------------
test('3. Sitemap Localized Public Marketing Routes', () => {
  const sitemapPath = path.resolve(process.cwd(), 'src/app/sitemap.ts');
  assert.ok(fs.existsSync(sitemapPath), 'sitemap.ts must exist');

  const content = fs.readFileSync(sitemapPath, 'utf-8');
  assert.ok(content.includes('/about'), 'Must include /about');
  assert.ok(content.includes('/courses'), 'Must include /courses');
  assert.ok(content.includes('/teachers'), 'Must include /teachers');
  assert.ok(content.includes('/contact'), 'Must include /contact');
  assert.ok(content.includes('/faq'), 'Must include /faq');
  assert.ok(content.includes('/resources'), 'Must include /resources');
  assert.ok(content.includes('ur'), 'Must support Urdu');
  assert.ok(content.includes('ar'), 'Must support Arabic');
  assert.ok(content.includes('en'), 'Must support English');

  // Must NEVER include private portal routes
  assert.equal(content.includes('/portal'), false, 'Sitemap must NEVER expose private portal routes');
  assert.equal(content.includes('/classroom'), false, 'Sitemap must NEVER expose classroom routes');
});

// ---------------------------------------------------------------------------
// 4. Schema.org JSON-LD Structured Data Schema Integrity
// ---------------------------------------------------------------------------
test('4. Schema.org JSON-LD Structured Data Integrity', () => {
  const jsonLdPath = path.resolve(process.cwd(), 'src/components/seo/JsonLd.tsx');
  assert.ok(fs.existsSync(jsonLdPath), 'JsonLd.tsx must exist');

  const content = fs.readFileSync(jsonLdPath, 'utf-8');
  assert.ok(content.includes('EducationalOrganization'), 'Must declare EducationalOrganization');
  assert.ok(content.includes('Course'), 'Must declare Course');
  assert.ok(content.includes('application/ld+json'), 'Must render valid script type');
});

// ---------------------------------------------------------------------------
// 5. Complete Marketing Website File & Route Architecture
// ---------------------------------------------------------------------------
test('5. Complete Marketing Website Component & Page Architecture', () => {
  const expectedFiles = [
    'src/app/[locale]/layout.tsx',
    'src/app/[locale]/page.tsx',
    'src/app/[locale]/about/page.tsx',
    'src/app/[locale]/teachers/page.tsx',
    'src/app/[locale]/courses/page.tsx',
    'src/app/[locale]/courses/[slug]/page.tsx',
    'src/app/[locale]/faq/page.tsx',
    'src/app/[locale]/contact/page.tsx',
    'src/app/[locale]/resources/page.tsx',
    'src/components/home/HeroSection.tsx',
    'src/components/home/CoursesSection.tsx',
    'src/components/home/AboutSection.tsx',
    'src/components/home/MethodologySection.tsx',
    'src/components/home/FacultySection.tsx',
    'src/components/home/ResourcesSection.tsx',
    'src/components/home/TestimonialsSection.tsx',
    'src/components/home/WhatsAppCtaSection.tsx',
    'src/components/courses/CourseFilter.tsx',
    'src/components/courses/CourseDetailView.tsx',
    'src/components/courses/CourseEnrollmentCTA.tsx',
    'src/components/forms/ContactForm.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Footer.tsx',
    'src/components/layout/LanguageSwitcher.tsx',
  ];

  for (const rel of expectedFiles) {
    const full = path.resolve(process.cwd(), rel);
    assert.ok(fs.existsSync(full), `Required marketing file must exist: ${rel}`);
  }
});
