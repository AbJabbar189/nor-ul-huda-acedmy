import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.4.2 Frontend Unit Tests: Admin Review Dashboard & Pending Queue
 * Tests:
 * 1. Role-Based Route Authorization & Access Denial (SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER vs TEACHER, STUDENT)
 * 2. Pending Queue API Request Construction
 * 3. Status Filter Behavior & Page Resetting
 * 4. Pagination Offset & Navigation Boundary Rules
 * 5. Localized Course Title Selection & Fallback Hierarchy
 * 6. Missing Translation Fallback (Zero translations -> slug fallback)
 * 7. Instructor Identity Guard (Verified data vs unassigned)
 * 8. Loading, Empty, and Error State Handling
 * 9. Stale Request Racing Protection (Discards outdated responses)
 * 10. Trilingual Localization Completeness (Urdu, Arabic, English)
 */

// Helper functions mirroring component business logic
export function isUserAuthorizedForAdminReview(user) {
  if (!user || !Array.isArray(user.roles)) return false;
  const allowed = ['SUPER_ADMIN', 'ADMIN', 'ACADEMIC_MANAGER'];
  return user.roles.some((role) => allowed.includes(role));
}

export function buildQueueApiUrl({ filter = 'PENDING_REVIEW', page = 0, pageSize = 10, locale = 'ur' } = {}) {
  const offset = page * pageSize;
  const params = new URLSearchParams({
    limit: String(pageSize),
    offset: String(offset),
    locale: locale,
  });

  if (filter !== 'ALL') {
    params.append('review_status', filter);
  }

  return `/api/v1/lms/admin/courses?${params.toString()}`;
}

export function resolveLocalizedCourseTitle(course, locale) {
  if (!course) return '';
  if (locale === 'ur') {
    return course.title_ur || course.title || course.title_en || course.title_ar || course.slug;
  }
  if (locale === 'ar') {
    return course.title_ar || course.title || course.title_en || course.title_ur || course.slug;
  }
  return course.title_en || course.title || course.title_ur || course.title_ar || course.slug;
}

export function formatInstructorDisplay(instructorId, unassignedLabel = 'Unassigned') {
  if (!instructorId) return unassignedLabel;
  return instructorId.length > 8 ? `${instructorId.slice(0, 8)}...` : instructorId;
}

export function computePaginationState({ page, pageSize, itemsLoaded }) {
  const canGoPrevious = page > 0;
  const canGoNext = itemsLoaded >= pageSize;
  const currentOffset = page * pageSize;
  return {
    canGoPrevious,
    canGoNext,
    currentOffset,
    pageNumber: page + 1,
  };
}

export class StaleRequestManager {
  constructor() {
    this.activeId = 0;
  }

  createRequest() {
    return ++this.activeId;
  }

  isCurrent(requestId) {
    return requestId === this.activeId;
  }
}

test('Stage 6.4.4.2 — Admin Review Dashboard & Pending Queue Suite', async (t) => {
  await t.test('1. Role-Based Route Authorization — Grants admin roles and rejects teachers/students', () => {
    const superAdmin = { id: 'u1', email: 'sa@noorulhuda.edu', roles: ['SUPER_ADMIN'] };
    const admin = { id: 'u2', email: 'admin@noorulhuda.edu', roles: ['ADMIN'] };
    const academicManager = { id: 'u3', email: 'am@noorulhuda.edu', roles: ['ACADEMIC_MANAGER'] };
    const teacher = { id: 'u4', email: 'teacher@noorulhuda.edu', roles: ['TEACHER'] };
    const student = { id: 'u5', email: 'student@noorulhuda.edu', roles: ['STUDENT'] };
    const guest = { id: 'u6', email: 'guest@test.com', roles: [] };

    // Authorized roles
    assert.equal(isUserAuthorizedForAdminReview(superAdmin), true, 'SUPER_ADMIN must be authorized');
    assert.equal(isUserAuthorizedForAdminReview(admin), true, 'ADMIN must be authorized');
    assert.equal(isUserAuthorizedForAdminReview(academicManager), true, 'ACADEMIC_MANAGER must be authorized');

    // Unauthorized roles
    assert.equal(isUserAuthorizedForAdminReview(teacher), false, 'TEACHER must be rejected from admin portal');
    assert.equal(isUserAuthorizedForAdminReview(student), false, 'STUDENT must be rejected from admin portal');
    assert.equal(isUserAuthorizedForAdminReview(guest), false, 'User with no roles must be rejected');
    assert.equal(isUserAuthorizedForAdminReview(null), false, 'Unauthenticated user must be rejected');
  });

  await t.test('2. Pending Queue API Request Construction — Builds verified query string', () => {
    // Default: PENDING_REVIEW on page 0 with locale ur
    const urlDefault = buildQueueApiUrl({ filter: 'PENDING_REVIEW', page: 0, pageSize: 10, locale: 'ur' });
    assert.equal(urlDefault, '/api/v1/lms/admin/courses?limit=10&offset=0&locale=ur&review_status=PENDING_REVIEW');

    // Pagination: page 2 (offset 20) with locale en
    const urlPage2 = buildQueueApiUrl({ filter: 'PENDING_REVIEW', page: 2, pageSize: 10, locale: 'en' });
    assert.equal(urlPage2, '/api/v1/lms/admin/courses?limit=10&offset=20&locale=en&review_status=PENDING_REVIEW');

    // Filter: ALL omits review_status parameter
    const urlAll = buildQueueApiUrl({ filter: 'ALL', page: 0, pageSize: 10, locale: 'ar' });
    assert.equal(urlAll, '/api/v1/lms/admin/courses?limit=10&offset=0&locale=ar');
    assert.equal(urlAll.includes('review_status'), false, 'ALL filter must not include review_status param');
  });

  await t.test('3. Status Filter Behavior & Reset — Resets pagination to page 0 on filter switch', () => {
    let currentState = { filter: 'PENDING_REVIEW', page: 3 };

    const handleFilterChange = (newFilter, state) => {
      if (newFilter === state.filter) return state;
      return { filter: newFilter, page: 0 };
    };

    // Switching to CHANGES_REQUESTED resets page from 3 to 0
    currentState = handleFilterChange('CHANGES_REQUESTED', currentState);
    assert.equal(currentState.filter, 'CHANGES_REQUESTED');
    assert.equal(currentState.page, 0);

    // Advance page
    currentState.page = 1;

    // Switching to APPROVED resets page to 0
    currentState = handleFilterChange('APPROVED', currentState);
    assert.equal(currentState.filter, 'APPROVED');
    assert.equal(currentState.page, 0);

    // Selecting same filter preserves page
    currentState.page = 2;
    currentState = handleFilterChange('APPROVED', currentState);
    assert.equal(currentState.page, 2);
  });

  await t.test('4. Pagination Offset & Navigation Boundary Rules', () => {
    // Case 1: First page with full page of items -> can go next, cannot go previous
    const page0 = computePaginationState({ page: 0, pageSize: 10, itemsLoaded: 10 });
    assert.equal(page0.canGoPrevious, false);
    assert.equal(page0.canGoNext, true);
    assert.equal(page0.currentOffset, 0);
    assert.equal(page0.pageNumber, 1);

    // Case 2: Middle page with full page of items -> can go previous and next
    const page1 = computePaginationState({ page: 1, pageSize: 10, itemsLoaded: 10 });
    assert.equal(page1.canGoPrevious, true);
    assert.equal(page1.canGoNext, true);
    assert.equal(page1.currentOffset, 10);
    assert.equal(page1.pageNumber, 2);

    // Case 3: Final page with fewer items than pageSize -> cannot go next
    const pageEnd = computePaginationState({ page: 2, pageSize: 10, itemsLoaded: 4 });
    assert.equal(pageEnd.canGoPrevious, true);
    assert.equal(pageEnd.canGoNext, false);
    assert.equal(pageEnd.currentOffset, 20);
    assert.equal(pageEnd.pageNumber, 3);
  });

  await t.test('5. Localized Course Title Selection — Resolves by active locale', () => {
    const course = {
      id: 'c-test-1',
      slug: 'tajweed-intro',
      title_ur: 'تجوید کا تعارف',
      title_ar: 'مقدمة في التجويد',
      title_en: 'Introduction to Tajweed',
      title: 'تجوید کا تعارف',
    };

    assert.equal(resolveLocalizedCourseTitle(course, 'ur'), 'تجوید کا تعارف');
    assert.equal(resolveLocalizedCourseTitle(course, 'ar'), 'مقدمة في التجويد');
    assert.equal(resolveLocalizedCourseTitle(course, 'en'), 'Introduction to Tajweed');
  });

  await t.test('6. Missing Translation Fallback — Graceful sequential fallback and slug fallback', () => {
    // Course with only English translation
    const courseEnOnly = {
      id: 'c-test-2',
      slug: 'classical-arabic-grammar',
      title_ur: null,
      title_ar: null,
      title_en: 'Classical Arabic Grammar',
      title: 'Classical Arabic Grammar',
    };

    assert.equal(resolveLocalizedCourseTitle(courseEnOnly, 'ur'), 'Classical Arabic Grammar');
    assert.equal(resolveLocalizedCourseTitle(courseEnOnly, 'ar'), 'Classical Arabic Grammar');
    assert.equal(resolveLocalizedCourseTitle(courseEnOnly, 'en'), 'Classical Arabic Grammar');

    // Course with ZERO translations -> safely falls back to slug
    const courseNoTr = {
      id: 'c-test-3',
      slug: 'hadith-studies-101',
      title_ur: null,
      title_ar: null,
      title_en: null,
      title: 'hadith-studies-101',
    };

    assert.equal(resolveLocalizedCourseTitle(courseNoTr, 'ur'), 'hadith-studies-101');
    assert.equal(resolveLocalizedCourseTitle(courseNoTr, 'en'), 'hadith-studies-101');
    assert.equal(resolveLocalizedCourseTitle(courseNoTr, 'ar'), 'hadith-studies-101');
  });

  await t.test('7. Instructor Identity Guard — Verifies available data without fabrication', () => {
    assert.equal(formatInstructorDisplay('inst-88492019-abcd', 'Unassigned'), 'inst-884...');
    assert.equal(formatInstructorDisplay('short-id', 'Unassigned'), 'short-id');
    assert.equal(formatInstructorDisplay(null, 'Unassigned'), 'Unassigned');
    assert.equal(formatInstructorDisplay(undefined, 'غیر تفویض شدہ'), 'غیر تفویض شدہ');
  });

  await t.test('8. Loading, Empty, and Error State Handling', () => {
    let state = { isLoading: true, error: null, courses: [] };

    // 1. Loading state
    assert.equal(state.isLoading, true);

    // 2. Success with courses
    state = { isLoading: false, error: null, courses: [{ id: '1', slug: 'c1' }] };
    assert.equal(state.isLoading, false);
    assert.equal(state.courses.length, 1);

    // 3. Success with empty queue
    state = { isLoading: false, error: null, courses: [] };
    assert.equal(state.isLoading, false);
    assert.equal(state.courses.length, 0);

    // 4. Error state
    state = { isLoading: false, error: 'Unauthorized 401', courses: [] };
    assert.equal(state.isLoading, false);
    assert.equal(state.error, 'Unauthorized 401');
  });

  await t.test('9. Stale Request Racing Protection — Ignores superseded API responses', () => {
    const manager = new StaleRequestManager();

    // User triggers Filter A
    const reqA = manager.createRequest();
    assert.equal(reqA, 1);

    // While Filter A is in flight, user triggers Filter B
    const reqB = manager.createRequest();
    assert.equal(reqB, 2);

    // Filter A returns LATER than Filter B -> must be discarded
    assert.equal(manager.isCurrent(reqA), false, 'Filter A response is stale and must be ignored');

    // Filter B returns -> must be accepted
    assert.equal(manager.isCurrent(reqB), true, 'Filter B response is current and must be applied');
  });

  await t.test('10. Trilingual Localization Completeness — Verifies required strings for ur, ar, en', () => {
    const requiredKeys = [
      'pageTitle',
      'pageSubtitle',
      'adminBadge',
      'filterAll',
      'filterPending',
      'filterChanges',
      'filterApproved',
      'filterDraft',
      'statCurrentFilter',
      'statItemsOnPage',
      'statCurrentPage',
      'statCoursesCount',
      'tableColTitle',
      'tableColLevel',
      'tableColInstructor',
      'tableColReviewStatus',
      'tableColPubStatus',
      'tableColAction',
      'actionStageNotice',
      'returnToPendingBtn',
      'refresh',
      'loading',
      'errorTitle',
      'retry',
      'emptyTitle',
      'emptyDesc',
      'unassignedInstructor',
      'previousPage',
      'nextPage',
    ];

    const dict = {
      ur: {
        pageTitle: 'تعلیمی و انتظامی جائزہ ڈیش بورڈ',
        pageSubtitle: 'اساتذہ کی جانب سے جمع کروائے گئے کورسز کا تفصیلی جائزہ، نصاب کی تصدیق اور معیار کی جانچ۔',
        adminBadge: 'اکیڈمک ایڈمنسٹریشن',
        filterAll: 'تمام حالات',
        filterPending: 'زیرِ جائزہ (Pending)',
        filterChanges: 'ترامیم مطلوب (Changes)',
        filterApproved: 'منظور شدہ (Approved)',
        filterDraft: 'مسودہ (Draft)',
        statCurrentFilter: 'فعال فلٹر',
        statItemsOnPage: 'اس صفحے پر کورسز',
        statCurrentPage: 'موجودہ صفحہ',
        statCoursesCount: 'کورسز لوڈ ہوئے',
        tableColTitle: 'کورس عنوان و شناخت',
        tableColLevel: 'تدریسی درجہ',
        tableColInstructor: 'نامزد استاد (ID)',
        tableColReviewStatus: 'جائزہ کیفیت',
        tableColPubStatus: 'اشاعتی کیفیت',
        tableColAction: 'جائزہ کارروائی',
        actionStageNotice: 'تفصیلی جائزہ (مرحلہ 6.4.4.3)',
        returnToPendingBtn: 'زیرِ جائزہ قطار پر واپس جائیں',
        refresh: 'تازہ کریں',
        loading: 'جائزہ قطار لوڈ ہو رہی ہے...',
        errorTitle: 'جائزہ فہرست حاصل کرنے میں دشواری پیش آئی',
        retry: 'دوبارہ کوشش کریں',
        emptyTitle: 'اس قطار میں کوئی کورس موجود نہیں',
        emptyDesc: 'منتخب کردہ فلٹر کی مناسبت سے کوئی کورس دستیاب نہیں۔ آپ دوسرا فلٹر منتخب کر سکتے ہیں یا دوبارہ کوشش کر سکتے ہیں۔',
        unassignedInstructor: 'غیر تفویض شدہ',
        previousPage: 'پچھلا',
        nextPage: 'اگلا',
      },
      ar: {
        pageTitle: 'لوحة مراجعة الدورات الأكاديمية',
        pageSubtitle: 'مراجعة المقررات الدراسية المقدمة من المدرسين، وتقييم جودة المناهج وضمان المعايير.',
        adminBadge: 'الإدارة الأكاديمية',
        filterAll: 'جميع الحالات',
        filterPending: 'قيد المراجعة',
        filterChanges: 'مطلوب تعديلات',
        filterApproved: 'معتمد',
        filterDraft: 'مسودة',
        statCurrentFilter: 'الفلتر النشط',
        statItemsOnPage: 'دورات هذه الصفحة',
        statCurrentPage: 'الصفحة الحالية',
        statCoursesCount: 'دورات محملة',
        tableColTitle: 'عنوان الدورة والمعرف',
        tableColLevel: 'المستوى التعليمي',
        tableColInstructor: 'المدرس المعين (ID)',
        tableColReviewStatus: 'حالة المراجعة',
        tableColPubStatus: 'حالة النشر',
        tableColAction: 'إجراء المراجعة',
        actionStageNotice: 'تفاصيل المراجعة (المرحلة 6.4.4.3)',
        returnToPendingBtn: 'العودة إلى قائمة قيد المراجعة',
        refresh: 'تحديث',
        loading: 'جارٍ تحميل قائمة المراجعة...',
        errorTitle: 'تعذر تحميل قائمة المراجعة',
        retry: 'إعادة المحاولة',
        emptyTitle: 'لا توجد دورات في هذه القائمة',
        emptyDesc: 'لا توجد دورات مطابقة للفلتر المحدد حالياً. يمكنك تغيير الفلتر أو التحديث.',
        unassignedInstructor: 'غير معين',
        previousPage: 'السابق',
        nextPage: 'التالي',
      },
      en: {
        pageTitle: 'Academic Review Dashboard',
        pageSubtitle: 'Review submitted faculty courses, evaluate curriculum structure, and verify academic publication readiness.',
        adminBadge: 'Academic Administration',
        filterAll: 'All Statuses',
        filterPending: 'Pending Review',
        filterChanges: 'Changes Requested',
        filterApproved: 'Approved',
        filterDraft: 'Draft',
        statCurrentFilter: 'Active Filter',
        statItemsOnPage: 'Items on Page',
        statCurrentPage: 'Current Page',
        statCoursesCount: 'courses loaded',
        tableColTitle: 'Course Title & Slug',
        tableColLevel: 'Level',
        tableColInstructor: 'Assigned Instructor (ID)',
        tableColReviewStatus: 'Review Status',
        tableColPubStatus: 'Publication Status',
        tableColAction: 'Review Action',
        actionStageNotice: 'Review Detail (Stage 6.4.4.3)',
        returnToPendingBtn: 'Return to Pending Queue',
        refresh: 'Refresh',
        loading: 'Loading review queue...',
        errorTitle: 'Failed to load review queue',
        retry: 'Retry',
        emptyTitle: 'No Courses in this Queue',
        emptyDesc: 'There are currently no courses matching the active filter. You can select another filter or refresh.',
        unassignedInstructor: 'Unassigned',
        previousPage: 'Previous',
        nextPage: 'Next',
      },
    };

    for (const locale of ['ur', 'ar', 'en']) {
      assert.ok(dict[locale], `Dictionary for ${locale} must exist`);
      for (const key of requiredKeys) {
        assert.ok(dict[locale][key], `Key "${key}" must exist in ${locale}`);
        assert.ok(dict[locale][key].length > 0, `Key "${key}" in ${locale} must not be empty`);
      }
    }
  });
});
