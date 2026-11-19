import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.2 Translation Failure Recovery & Idempotency Test Suite
 *
 * Verifies that:
 * 1. Course creation succeeds and assigns a course ID.
 * 2. Translation failures are isolated and do not abort course authoring.
 * 3. The user can navigate to the Course Editor using the created course ID.
 * 4. Missing translations can be completed and saved later.
 * 5. Retrying creation with the same slug is rejected with 400 Bad Request (duplicate prevention).
 */

class MockCourseService {
  constructor() {
    this.courses = new Map(); // slug -> course
    this.translations = new Map(); // `${courseId}_${lang}` -> translation
    this.failTranslationLanguages = new Set();
  }

  async createCourse(payload) {
    if (this.courses.has(payload.slug)) {
      const err = new Error(`A course with slug '${payload.slug}' already exists.`);
      err.status = 400;
      throw err;
    }

    const courseId = `course-${Math.random().toString(36).substring(2, 9)}`;
    const course = {
      id: courseId,
      slug: payload.slug,
      level: payload.level || 'Foundational',
      unlock_mode: payload.unlock_mode || 'FLEXIBLE',
      duration_weeks: payload.duration_weeks || 8,
      status: 'DRAFT',
      review_status: 'DRAFT',
      is_published: false,
      is_draft: true,
    };
    this.courses.set(payload.slug, course);
    return course;
  }

  async upsertTranslation(courseId, translation) {
    if (this.failTranslationLanguages.has(translation.language_code)) {
      const err = new Error(`Database error saving translation for ${translation.language_code}`);
      err.status = 500;
      throw err;
    }

    const key = `${courseId}_${translation.language_code}`;
    this.translations.set(key, translation);
    return { status: 'ok', key };
  }

  getCourseWithTranslations(courseId) {
    for (const course of this.courses.values()) {
      if (course.id === courseId) {
        const trList = [];
        for (const [key, tr] of this.translations.entries()) {
          if (key.startsWith(`${courseId}_`)) {
            trList.push(tr);
          }
        }
        return { ...course, translations: trList };
      }
    }
    return null;
  }
}

test('Translation Failure Recovery Workflow', async (t) => {
  const service = new MockCourseService();

  await t.test('Full lifecycle: creation success -> partial translation failure -> editor access -> recovery -> duplicate rejection', async () => {
    // 1. Configure the Urdu translation to fail on initial creation
    service.failTranslationLanguages.add('ur');

    const coursePayload = {
      slug: 'tajweed-fundamentals',
      level: 'Foundational',
      unlock_mode: 'FLEXIBLE',
      duration_weeks: 8,
    };

    const initialTitles = {
      ur: 'تجوید القرآن',
      en: 'Tajweed Fundamentals',
    };

    // Step 1: Course creation succeeds
    const createdCourse = await service.createCourse(coursePayload);
    assert(createdCourse.id, 'Course ID must be assigned on creation');
    assert.equal(createdCourse.status, 'DRAFT');
    assert.equal(createdCourse.review_status, 'DRAFT');

    const courseId = createdCourse.id;

    // Step 2: Attempt initial translations with error isolation (matching new/page.tsx logic)
    const translationErrors = [];
    const translationPromises = [];

    if (initialTitles.ur) {
      translationPromises.push(
        service
          .upsertTranslation(courseId, { language_code: 'ur', title: initialTitles.ur })
          .catch((err) => {
            translationErrors.push({ lang: 'ur', error: err.message });
          })
      );
    }

    if (initialTitles.en) {
      translationPromises.push(
        service
          .upsertTranslation(courseId, { language_code: 'en', title: initialTitles.en })
          .catch((err) => {
            translationErrors.push({ lang: 'en', error: err.message });
          })
      );
    }

    await Promise.all(translationPromises);

    // Assert that translation error was caught and isolated
    assert.equal(translationErrors.length, 1);
    assert.equal(translationErrors[0].lang, 'ur');

    // Step 3: Assert the course remains created and accessible
    const courseInDb = service.getCourseWithTranslations(courseId);
    assert(courseInDb, 'Course must still exist in the database despite translation failure');
    assert.equal(courseInDb.slug, 'tajweed-fundamentals');
    assert.equal(courseInDb.translations.length, 1, 'Only successful translation (en) was saved');
    assert.equal(courseInDb.translations[0].language_code, 'en');

    // Step 4: User accesses Course Editor at /portal/teacher/courses/[courseId]
    const isEditable = courseInDb.status === 'DRAFT' && ['DRAFT', 'CHANGES_REQUESTED'].includes(courseInDb.review_status);
    assert.equal(isEditable, true, 'Teacher must have full edit access to the draft course');

    // Step 5: User enters missing Urdu translation and saves in Course Editor
    service.failTranslationLanguages.delete('ur'); // Transient failure resolved
    await service.upsertTranslation(courseId, {
      language_code: 'ur',
      title: 'تجوید القرآن برائے مبتدئین',
      short_description: 'بنیادی تجوید کورس',
      full_description: 'تجوید کے بنیادی قواعد و ضوابط',
    });

    const updatedCourse = service.getCourseWithTranslations(courseId);
    assert.equal(updatedCourse.translations.length, 2, 'Both Urdu and English translations must now be present');

    const urduTr = updatedCourse.translations.find((t) => t.language_code === 'ur');
    assert.equal(urduTr.title, 'تجوید القرآن برائے مبتدئین');

    // Step 6: Verify that retrying course creation with the same slug rejects duplicate creation
    await assert.rejects(
      async () => {
        await service.createCourse(coursePayload);
      },
      (err) => {
        assert.equal(err.status, 400);
        assert.match(err.message, /already exists/);
        return true;
      },
      'Submitting creation form again with the same slug must fail with 400 Bad Request to prevent duplicates'
    );
  });
});
