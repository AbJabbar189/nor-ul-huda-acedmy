import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.2 Frontend Business Rules Test Suite
 * Validates course editing rules, slug validations, and state evaluations.
 */

// 1. Teacher Editing Permission Rule
export function isCourseEditable(status, reviewStatus) {
  return status === "DRAFT" && (reviewStatus === "DRAFT" || reviewStatus === "CHANGES_REQUESTED");
}

// 2. Slug Validation Rule (matching backend regex ^[a-z0-9]+(?:-[a-z0-9]+)*$)
export function validateSlug(slug) {
  if (!slug || typeof slug !== "string") return false;
  const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  return slugRegex.test(slug);
}

// 3. Auto-Slugify Helper
export function generateSlug(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// 4. CSRF Extraction Helper
export function extractCsrfFromCookie(cookieString) {
  if (!cookieString) return "";
  const match = cookieString.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

test('Stage 6.4.2 — Teacher Course Management & Security Rules', async (t) => {
  await t.test('Teacher Editability Policy — Course is editable ONLY when status=DRAFT and review_status in (DRAFT, CHANGES_REQUESTED)', () => {
    // Editable states
    assert.equal(isCourseEditable("DRAFT", "DRAFT"), true, "Fresh draft should be editable");
    assert.equal(isCourseEditable("DRAFT", "CHANGES_REQUESTED"), true, "Changes requested should be editable");

    // Locked states: PENDING_REVIEW
    assert.equal(isCourseEditable("DRAFT", "PENDING_REVIEW"), false, "Under review draft must be locked");

    // Locked states: APPROVED
    assert.equal(isCourseEditable("DRAFT", "APPROVED"), false, "Approved draft awaiting publishing must be locked");

    // Locked states: PUBLISHED
    assert.equal(isCourseEditable("PUBLISHED", "APPROVED"), false, "Published course must be locked");
    assert.equal(isCourseEditable("PUBLISHED", "DRAFT"), false, "Published course must be locked");

    // Locked states: UNPUBLISHED
    assert.equal(isCourseEditable("UNPUBLISHED", "APPROVED"), false, "Unpublished course must be locked");
    assert.equal(isCourseEditable("UNPUBLISHED", "DRAFT"), false, "Unpublished course must be locked");

    // Locked states: ARCHIVED
    assert.equal(isCourseEditable("ARCHIVED", "APPROVED"), false, "Archived course must be locked");
    assert.equal(isCourseEditable("ARCHIVED", "DRAFT"), false, "Archived course must be locked");
  });

  await t.test('Slug Validation — Enforces strict alphanumeric lowercase with single hyphens', () => {
    // Valid slugs
    assert.equal(validateSlug("tajweed-level-1"), true);
    assert.equal(validateSlug("arabic-grammar"), true);
    assert.equal(validateSlug("quran-reading-101"), true);
    assert.equal(validateSlug("course"), true);
    assert.equal(validateSlug("c1"), true);

    // Invalid slugs
    assert.equal(validateSlug(""), false);
    assert.equal(validateSlug(null), false);
    assert.equal(validateSlug("Tajweed-Level-1"), false, "Uppercase not allowed");
    assert.equal(validateSlug("tajweed_level_1"), false, "Underscore not allowed");
    assert.equal(validateSlug("-tajweed"), false, "Leading hyphen not allowed");
    assert.equal(validateSlug("tajweed-"), false, "Trailing hyphen not allowed");
    assert.equal(validateSlug("tajweed--level"), false, "Double hyphen not allowed");
    assert.equal(validateSlug("tajweed level"), false, "Spaces not allowed");
    assert.equal(validateSlug("tajweed/level"), false, "Slashes not allowed");
    assert.equal(validateSlug("tajweed@1"), false, "Special characters not allowed");
  });

  await t.test('Auto-Slugify Helper — Sanitizes user titles into compliant slugs', () => {
    assert.equal(generateSlug("Tajweed Fundamentals for Beginners!"), "tajweed-fundamentals-for-beginners");
    assert.equal(generateSlug("  Arabic Grammar: Level 1  "), "arabic-grammar-level-1");
    assert.equal(generateSlug("Islamic Studies & Jurisprudence (Fiqh)"), "islamic-studies-jurisprudence-fiqh");
    assert.equal(generateSlug(""), "");
    assert.equal(generateSlug(null), "");
  });

  await t.test('CSRF Token Extraction — Extracts csrf_token cookie safely', () => {
    const cookieHeader = "session_id=abc123xyz; csrf_token=secure-token-987; theme=light";
    assert.equal(extractCsrfFromCookie(cookieHeader), "secure-token-987");

    const singleCookie = "csrf_token=test-csrf-value";
    assert.equal(extractCsrfFromCookie(singleCookie), "test-csrf-value");

    const missingCsrf = "session_id=abc123xyz; theme=light";
    assert.equal(extractCsrfFromCookie(missingCsrf), "");

    assert.equal(extractCsrfFromCookie(""), "");
    assert.equal(extractCsrfFromCookie(null), "");
  });
});
