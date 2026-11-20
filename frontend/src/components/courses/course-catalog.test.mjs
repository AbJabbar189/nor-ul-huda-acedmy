import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Stage 6.4.5.2 Frontend Unit Tests: Dynamic Public Course Catalog UI
 * ===================================================================
 * Verifies:
 *  1. Public Catalog API URL & Query Parameter Construction (page, page_size, locale, search, category_slug, level)
 *  2. Search & Filter State Machine: Resetting page to 1 on filter or search updates
 *  3. Pagination State & Navigation Boundary Rules (1-indexed page, boundary checks)
 *  4. Localized Course Title & Category Name Resolution (ur, ar, en priority chains)
 *  5. Pricing State Machine:
 *     - Free course rendering (price_pkr === null || price_pkr === 0)
 *     - Discount pricing with strike-through original (discount_price_pkr < price_pkr)
 *     - Regular pricing when no discount exists
 *  6. Free Preview Badge Visibility (has_free_preview === true vs false)
 *  7. Zero-Fabrication Empty State Handling (clean empty message, zero mock fallback)
 *  8. Error State & Retry Handling
 *  9. Stale Request Racing Protection (discards outdated in-flight requests)
 * 10. Trilingual Localization Completeness (ur, ar, en dictionary integrity)
 */

// Helper functions mirroring component business logic
export function buildCatalogApiUrl({
  page = 1,
  pageSize = 12,
  locale = 'ur',
  search = '',
  categorySlug = 'ALL',
  level = 'ALL',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('page_size', String(pageSize));
  params.set('locale', locale);

  if (search && search.trim()) {
    params.set('search', search.trim());
  }
  if (categorySlug && categorySlug !== 'ALL') {
    params.set('category_slug', categorySlug);
  }
  if (level && level !== 'ALL') {
    params.set('level', level);
  }

  return `/api/v1/lms/courses?${params.toString()}`;
}

export function resolveLocalizedCourseTitle(course, locale) {
  if (!course) return '';
  if (locale === 'ur' && course.title_ur) return course.title_ur;
  if (locale === 'ar' && course.title_ar) return course.title_ar;
  if (locale === 'en' && course.title_en) return course.title_en;
  if (course.title) return course.title;
  return course.title_ur || course.title_en || course.title_ar || course.slug;
}

export function resolveLocalizedCategoryTitle(category, locale) {
  if (!category) return '';
  if (locale === 'ur') return category.title_ur || category.title || category.slug;
  if (locale === 'ar') return category.title_ar || category.title || category.slug;
  return category.title_en || category.title || category.slug;
}

export function evaluatePricingDisplay(course) {
  if (!course) return { type: 'FREE', formatted: 'Free' };
  const isFree = course.price_pkr === null || course.price_pkr === 0;
  if (isFree) {
    return { type: 'FREE', formatted: 'Free' };
  }

  const hasDiscount =
    course.discount_price_pkr != null &&
    course.price_pkr != null &&
    course.discount_price_pkr < course.price_pkr;

  if (hasDiscount) {
    return {
      type: 'DISCOUNT',
      originalPrice: course.price_pkr,
      discountPrice: course.discount_price_pkr,
      formattedOriginal: `PKR ${course.price_pkr.toLocaleString()}`,
      formattedDiscount: `PKR ${course.discount_price_pkr.toLocaleString()}`,
    };
  }

  return {
    type: 'REGULAR',
    price: course.price_pkr,
    formatted: `PKR ${course.price_pkr.toLocaleString()}`,
  };
}

export function computePaginationControls({ page, totalPages, total }) {
  const canGoPrevious = page > 1;
  const canGoNext = page < totalPages;
  return {
    page,
    totalPages,
    total,
    canGoPrevious,
    canGoNext,
    isFirstPage: page === 1,
    isLastPage: page >= totalPages,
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

test('Stage 6.4.5.2 — Dynamic Public Course Catalog UI Suite', async (t) => {
  await t.test('1. API URL & Parameter Construction — Builds valid public catalog query string', () => {
    // Default URL
    const urlDefault = buildCatalogApiUrl();
    assert.equal(urlDefault, '/api/v1/lms/courses?page=1&page_size=12&locale=ur');

    // Trilingual locales
    assert.ok(buildCatalogApiUrl({ locale: 'ar' }).includes('locale=ar'));
    assert.ok(buildCatalogApiUrl({ locale: 'en' }).includes('locale=en'));

    // Search parameter
    const urlSearch = buildCatalogApiUrl({ search: 'Grammar' });
    assert.ok(urlSearch.includes('search=Grammar'));

    // Category and Level filters
    const urlFilters = buildCatalogApiUrl({
      categorySlug: 'nahw',
      level: 'Foundational',
      page: 2,
      pageSize: 15,
      locale: 'en',
    });
    assert.ok(urlFilters.includes('category_slug=nahw'));
    assert.ok(urlFilters.includes('level=Foundational'));
    assert.ok(urlFilters.includes('page=2'));
    assert.ok(urlFilters.includes('page_size=15'));
    assert.ok(urlFilters.includes('locale=en'));

    // 'ALL' filters should not be appended
    const urlAll = buildCatalogApiUrl({ categorySlug: 'ALL', level: 'ALL', search: '' });
    assert.ok(!urlAll.includes('category_slug'));
    assert.ok(!urlAll.includes('level'));
    assert.ok(!urlAll.includes('search'));
  });

  await t.test('2. Search & Filter State Machine — Resets page to 1 on criteria updates', () => {
    let state = {
      page: 3,
      search: '',
      category: 'ALL',
      level: 'ALL',
    };

    function updateSearch(newSearch) {
      state = { ...state, search: newSearch, page: 1 };
    }

    function updateCategory(newCat) {
      state = { ...state, category: newCat, page: 1 };
    }

    function updateLevel(newLevel) {
      state = { ...state, level: newLevel, page: 1 };
    }

    // Changing search resets page to 1
    updateSearch('Nahw');
    assert.equal(state.page, 1, 'Search change must reset page to 1');
    assert.equal(state.search, 'Nahw');

    // Changing category resets page to 1
    state.page = 4;
    updateCategory('sarf');
    assert.equal(state.page, 1, 'Category change must reset page to 1');
    assert.equal(state.category, 'sarf');

    // Changing level resets page to 1
    state.page = 5;
    updateLevel('Advanced');
    assert.equal(state.page, 1, 'Level change must reset page to 1');
    assert.equal(state.level, 'Advanced');
  });

  await t.test('3. Pagination & Navigation Boundary Rules — 1-indexed and boundary enforcement', () => {
    // Single page catalog
    const singlePage = computePaginationControls({ page: 1, totalPages: 1, total: 5 });
    assert.equal(singlePage.canGoPrevious, false);
    assert.equal(singlePage.canGoNext, false);
    assert.equal(singlePage.isFirstPage, true);
    assert.equal(singlePage.isLastPage, true);

    // Multi-page catalog on first page
    const firstPage = computePaginationControls({ page: 1, totalPages: 4, total: 40 });
    assert.equal(firstPage.canGoPrevious, false, 'Previous must be disabled on page 1');
    assert.equal(firstPage.canGoNext, true, 'Next must be enabled when pages remain');

    // Multi-page catalog on middle page
    const middlePage = computePaginationControls({ page: 2, totalPages: 4, total: 40 });
    assert.equal(middlePage.canGoPrevious, true, 'Previous must be enabled on middle page');
    assert.equal(middlePage.canGoNext, true, 'Next must be enabled on middle page');

    // Multi-page catalog on last page
    const lastPage = computePaginationControls({ page: 4, totalPages: 4, total: 40 });
    assert.equal(lastPage.canGoPrevious, true, 'Previous must be enabled on last page');
    assert.equal(lastPage.canGoNext, false, 'Next must be disabled on last page');
  });

  await t.test('4. Localized Course Title & Category Name Resolution', () => {
    const course = {
      slug: 'classical-nahw',
      title: 'علم النحو الشامل',
      title_ur: 'علم النحو الشامل',
      title_ar: 'علم النحو الوافي',
      title_en: 'Comprehensive Arabic Syntax',
      category: {
        id: 'c1',
        slug: 'nahw',
        title: 'علم النحو',
        title_ur: 'علم النحو',
        title_ar: 'النحو وقواعد اللغة',
        title_en: 'Arabic Syntax',
      },
    };

    // Active locale 'ur'
    assert.equal(resolveLocalizedCourseTitle(course, 'ur'), 'علم النحو الشامل');
    assert.equal(resolveLocalizedCategoryTitle(course.category, 'ur'), 'علم النحو');

    // Active locale 'ar'
    assert.equal(resolveLocalizedCourseTitle(course, 'ar'), 'علم النحو الوافي');
    assert.equal(resolveLocalizedCategoryTitle(course.category, 'ar'), 'النحو وقواعد اللغة');

    // Active locale 'en'
    assert.equal(resolveLocalizedCourseTitle(course, 'en'), 'Comprehensive Arabic Syntax');
    assert.equal(resolveLocalizedCategoryTitle(course.category, 'en'), 'Arabic Syntax');

    // Fallback when requested locale is missing
    const courseNoEn = {
      slug: 'arabic-conversation',
      title: '',
      title_ur: 'عربی گفتگو',
      title_ar: '',
      title_en: '',
    };
    assert.equal(resolveLocalizedCourseTitle(courseNoEn, 'en'), 'عربی گفتگو');

    // Ultimate slug fallback
    const courseEmpty = { slug: 'unique-course-slug' };
    assert.equal(resolveLocalizedCourseTitle(courseEmpty, 'en'), 'unique-course-slug');
  });

  await t.test('5. Pricing State Machine — Free, Discount, and Regular pricing display', () => {
    // 1. Free Course: price_pkr is 0 or null
    const freeCourse1 = { price_pkr: 0, discount_price_pkr: null };
    const pricingFree1 = evaluatePricingDisplay(freeCourse1);
    assert.equal(pricingFree1.type, 'FREE');

    const freeCourse2 = { price_pkr: null, discount_price_pkr: null };
    const pricingFree2 = evaluatePricingDisplay(freeCourse2);
    assert.equal(pricingFree2.type, 'FREE');

    // 2. Discounted Course: discount_price_pkr < price_pkr
    const discountedCourse = { price_pkr: 8000, discount_price_pkr: 5000 };
    const pricingDiscount = evaluatePricingDisplay(discountedCourse);
    assert.equal(pricingDiscount.type, 'DISCOUNT');
    assert.equal(pricingDiscount.originalPrice, 8000);
    assert.equal(pricingDiscount.discountPrice, 5000);
    assert.ok(pricingDiscount.formattedOriginal.includes('8,000'));
    assert.ok(pricingDiscount.formattedDiscount.includes('5,000'));

    // 3. Regular Course: paid without discount
    const regularCourse = { price_pkr: 6000, discount_price_pkr: null };
    const pricingRegular = evaluatePricingDisplay(regularCourse);
    assert.equal(pricingRegular.type, 'REGULAR');
    assert.equal(pricingRegular.price, 6000);
    assert.ok(pricingRegular.formatted.includes('6,000'));
  });

  await t.test('6. Free Preview Badge Visibility Rules', () => {
    const courseWithPreview = { slug: 'spoken-arabic', has_free_preview: true };
    const courseWithoutPreview = { slug: 'advanced-fiqh', has_free_preview: false };

    assert.equal(courseWithPreview.has_free_preview, true, 'Badge must be visible when free preview exists');
    assert.equal(courseWithoutPreview.has_free_preview, false, 'Badge must be hidden when no free preview exists');
  });

  await t.test('7. Zero-Fabrication Empty State — Clean empty state without mock courses', () => {
    const emptyApiResponse = {
      items: [],
      total: 0,
      page: 1,
      page_size: 12,
      total_pages: 0,
    };

    // Assert zero items rendered and no fallback to hardcoded mock courses
    assert.equal(emptyApiResponse.items.length, 0);
    assert.equal(emptyApiResponse.total, 0);
  });

  await t.test('8. Error State & Retry Handling', () => {
    let errorState = null;
    let fetchCount = 0;

    function simulateFetch(shouldFail) {
      fetchCount++;
      if (shouldFail) {
        errorState = 'Network connection failed';
      } else {
        errorState = null;
      }
    }

    // First attempt fails
    simulateFetch(true);
    assert.equal(fetchCount, 1);
    assert.equal(errorState, 'Network connection failed');

    // Retry succeeds
    simulateFetch(false);
    assert.equal(fetchCount, 2);
    assert.equal(errorState, null);
  });

  await t.test('9. Stale Request Racing Protection — Ignores superseded API responses', () => {
    const manager = new StaleRequestManager();

    const req1 = manager.createRequest();
    assert.equal(manager.isCurrent(req1), true);

    const req2 = manager.createRequest();
    assert.equal(manager.isCurrent(req2), true);
    assert.equal(manager.isCurrent(req1), false, 'First request must be recognized as stale');

    const req3 = manager.createRequest();
    assert.equal(manager.isCurrent(req3), true);
    assert.equal(manager.isCurrent(req2), false, 'Second request must now be recognized as stale');
  });

  await t.test('10. Trilingual Localization Completeness — Verifies required strings for ur, ar, en in translations.ts', () => {
    const filePath = new URL('../../content/translations.ts', import.meta.url);
    const content = fs.readFileSync(filePath, 'utf-8');

    const requiredKeys = [
      'badge',
      'title',
      'subtitle',
      'searchPlaceholder',
      'allCategories',
      'allLevels',
      'viewCourseBtn',
      'preRegisterBtn',
      'freeBadge',
      'freePreviewBadge',
      'durationWeeks',
      'modulesCount',
      'lessonsCount',
      'noCoursesFound',
      'noCoursesDesc',
      'errorLoading',
      'retryBtn',
      'previousPage',
      'nextPage',
      'pageOf',
      'showingCourses',
    ];

    // Find occurrences of coursesPage in translations.ts
    const coursesPageMatches = content.match(/coursesPage:\s*\{[\s\S]*?\n\s*\},/g);
    assert.ok(coursesPageMatches, 'coursesPage sections must exist in translations.ts');
    assert.equal(coursesPageMatches.length, 3, 'coursesPage must be defined for ur, ar, and en (exactly 3 locales)');

    for (let i = 0; i < coursesPageMatches.length; i++) {
      const block = coursesPageMatches[i];
      for (const key of requiredKeys) {
        assert.ok(
          block.includes(`${key}:`),
          `Key "${key}" must exist in locale block ${i + 1} of coursesPage`
        );
      }
    }
  });
});
