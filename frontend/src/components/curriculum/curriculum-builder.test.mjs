import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.3.2 Frontend Unit Tests: Teacher Curriculum Builder
 * Tests curriculum ordering, module & lesson management rules,
 * drag-and-drop boundary validation, optimistic rollback, and localization.
 */

// 1. Move Up / Down Boundary Conditions
export function canMoveUp(index) {
  return index > 0;
}

export function canMoveDown(index, total) {
  return index < total - 1;
}

// 2. Pure Optimistic Reordering Engine (Modules)
export function reorderItems(items, fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) {
    return items;
  }
  const result = [...items];
  const [moved] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, moved);
  return result;
}

// 3. Module Title Auto-Fallback Normalizer
export function normalizeModuleTitles(rawUr, rawAr, rawEn) {
  const ur = (rawUr || "").trim();
  const ar = (rawAr || "").trim();
  const en = (rawEn || "").trim();

  if (!ur && !ar && !en) {
    return { valid: false, error: "VALIDATION_TITLE_REQUIRED" };
  }

  // Ensure all 3 meet backend schema requirements (min_length=1)
  const finalUr = ur || en || ar;
  const finalAr = ar || ur || en;
  const finalEn = en || ur || ar;

  return {
    valid: true,
    payload: {
      title_ur: finalUr,
      title_ar: finalAr,
      title_en: finalEn,
    },
  };
}

// 4. Cross-Module Drop Rule
export function canDropLesson(draggedSourceModuleId, targetModuleId) {
  // Cross-module dropping is strictly prohibited in Stage 6.4.3.2
  return draggedSourceModuleId === targetModuleId;
}

// 5. Lesson Duration Formatter
export function formatDuration(seconds) {
  if (!seconds || seconds <= 0 || typeof seconds !== "number") return null;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

// 6. Localized Title Resolver
export function resolveLocalizedTitle(item, locale) {
  if (!item) return "Untitled";
  if (locale === "ur" && item.title_ur) return item.title_ur;
  if (locale === "ar" && item.title_ar) return item.title_ar;
  if (locale === "en" && item.title_en) return item.title_en;
  return item.title_en || item.title_ur || item.title_ar || "Untitled";
}

// 7. Reorder Payload Builder
export function buildModuleReorderPayload(modules) {
  return {
    ordered_ids: modules.map((m) => m.id),
  };
}

export function buildLessonReorderPayload(lessons) {
  return {
    ordered_ids: lessons.map((l) => l.id),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Test Suites
// ─────────────────────────────────────────────────────────────────────────────

test('Stage 6.4.3.2 — Curriculum Builder UI & Business Rules', async (t) => {
  await t.test('Move Controls — Boundary logic for Move Up and Move Down', () => {
    const total = 4;

    // First item (index 0)
    assert.equal(canMoveUp(0), false, 'Cannot move up the first item');
    assert.equal(canMoveDown(0, total), true, 'Can move down the first item');

    // Middle item (index 1)
    assert.equal(canMoveUp(1), true, 'Can move up a middle item');
    assert.equal(canMoveDown(1, total), true, 'Can move down a middle item');

    // Last item (index 3)
    assert.equal(canMoveUp(3), true, 'Can move up the last item');
    assert.equal(canMoveDown(3, total), false, 'Cannot move down the last item');

    // Single item list (total 1)
    assert.equal(canMoveUp(0), false, 'Single item cannot move up');
    assert.equal(canMoveDown(0, 1), false, 'Single item cannot move down');
  });

  await t.test('Optimistic Module Reordering — Swaps items and generates exact backend payload', () => {
    const modules = [
      { id: 'mod-1', title_en: 'Module 1' },
      { id: 'mod-2', title_en: 'Module 2' },
      { id: 'mod-3', title_en: 'Module 3' },
    ];

    // Move index 0 down to index 1
    const reordered = reorderItems(modules, 0, 1);
    assert.deepEqual(
      reordered.map((m) => m.id),
      ['mod-2', 'mod-1', 'mod-3'],
      'mod-1 should now be at index 1'
    );

    // Verify backend PATCH payload contract
    const payload = buildModuleReorderPayload(reordered);
    assert.deepEqual(payload, {
      ordered_ids: ['mod-2', 'mod-1', 'mod-3'],
    });
  });

  await t.test('Optimistic Lesson Reordering — Swaps lessons within same module', () => {
    const lessons = [
      { id: 'les-1', title_en: 'Lesson 1' },
      { id: 'les-2', title_en: 'Lesson 2' },
      { id: 'les-3', title_en: 'Lesson 3' },
      { id: 'les-4', title_en: 'Lesson 4' },
    ];

    // Move index 2 up to index 1
    const reordered = reorderItems(lessons, 2, 1);
    assert.deepEqual(
      reordered.map((l) => l.id),
      ['les-1', 'les-3', 'les-2', 'les-4']
    );

    const payload = buildLessonReorderPayload(reordered);
    assert.deepEqual(payload, {
      ordered_ids: ['les-1', 'les-3', 'les-2', 'les-4'],
    });
  });

  await t.test('Rollback Simulation on API Failure — Restores previous order on network/server error', async () => {
    const originalModules = [
      { id: 'mod-1', title_en: 'Module 1' },
      { id: 'mod-2', title_en: 'Module 2' },
    ];

    let currentModules = [...originalModules];
    const previousBackup = [...currentModules];

    // Apply optimistic swap
    currentModules = reorderItems(currentModules, 0, 1);
    assert.equal(currentModules[0].id, 'mod-2');

    // Simulate API call that fails
    const mockApiCall = async () => {
      throw new Error('500 Internal Server Error: Database lock timeout');
    };

    let caughtError = null;
    try {
      await mockApiCall();
    } catch (err) {
      caughtError = err;
      // Trigger rollback
      currentModules = previousBackup;
    }

    assert.ok(caughtError !== null, 'API error should be caught');
    assert.equal(currentModules[0].id, 'mod-1', 'State should rollback to original order');
    assert.equal(currentModules[1].id, 'mod-2', 'State should rollback to original order');
  });

  await t.test('Cross-Module Lesson Dragging Disallowed — Blocks dropping between different modules', () => {
    const sourceModuleId = 'mod-alpha';
    const sameModuleId = 'mod-alpha';
    const differentModuleId = 'mod-beta';

    assert.equal(canDropLesson(sourceModuleId, sameModuleId), true, 'Same module drop is permitted');
    assert.equal(canDropLesson(sourceModuleId, differentModuleId), false, 'Cross-module drop is strictly forbidden');
  });

  await t.test('Trilingual Module Auto-Fallback — Normalizes titles and prevents 422 errors', () => {
    // 1. Only Urdu provided
    const resUrduOnly = normalizeModuleTitles('قرآنی عربی کے بنیادی اصول', '', '');
    assert.equal(resUrduOnly.valid, true);
    assert.equal(resUrduOnly.payload.title_ur, 'قرآنی عربی کے بنیادی اصول');
    assert.equal(resUrduOnly.payload.title_ar, 'قرآنی عربی کے بنیادی اصول');
    assert.equal(resUrduOnly.payload.title_en, 'قرآنی عربی کے بنیادی اصول');

    // 2. Only English provided
    const resEnOnly = normalizeModuleTitles('', '', 'Foundations of Arabic');
    assert.equal(resEnOnly.valid, true);
    assert.equal(resEnOnly.payload.title_en, 'Foundations of Arabic');
    assert.equal(resEnOnly.payload.title_ur, 'Foundations of Arabic');
    assert.equal(resEnOnly.payload.title_ar, 'Foundations of Arabic');

    // 3. All languages provided
    const resAll = normalizeModuleTitles('اردو', 'العربية', 'English');
    assert.equal(resAll.valid, true);
    assert.equal(resAll.payload.title_ur, 'اردو');
    assert.equal(resAll.payload.title_ar, 'العربية');
    assert.equal(resAll.payload.title_en, 'English');

    // 4. Empty strings rejection
    const resEmpty = normalizeModuleTitles('   ', '', '  ');
    assert.equal(resEmpty.valid, false);
    assert.equal(resEmpty.error, 'VALIDATION_TITLE_REQUIRED');
  });

  await t.test('Lesson Duration Formatting — Correctly renders mm:ss, hh:mm, and zero/null duration', () => {
    assert.equal(formatDuration(0), null, '0 seconds should return null');
    assert.equal(formatDuration(null), null, 'null duration should return null');
    assert.equal(formatDuration(-15), null, 'negative duration should return null');

    assert.equal(formatDuration(45), '0:45', '45 seconds -> 0:45');
    assert.equal(formatDuration(125), '2:05', '125 seconds -> 2:05');
    assert.equal(formatDuration(600), '10:00', '600 seconds -> 10:00');
    assert.equal(formatDuration(3600), '1h 0m', '3600 seconds -> 1h 0m');
    assert.equal(formatDuration(3725), '1h 2m', '3725 seconds -> 1h 2m');
  });

  await t.test('Localized Title Fallbacks — Resolves according to active locale with fallback sequence', () => {
    const item = {
      title_ur: 'عنوان اردو',
      title_ar: 'عنوان عربي',
      title_en: 'English Title',
    };

    assert.equal(resolveLocalizedTitle(item, 'ur'), 'عنوان اردو');
    assert.equal(resolveLocalizedTitle(item, 'ar'), 'عنوان عربي');
    assert.equal(resolveLocalizedTitle(item, 'en'), 'English Title');

    // Missing specific locale falls back to available title
    const partialItem = {
      title_ur: 'صرف اردو عنوان',
    };
    assert.equal(resolveLocalizedTitle(partialItem, 'en'), 'صرف اردو عنوان');
    assert.equal(resolveLocalizedTitle(partialItem, 'ar'), 'صرف اردو عنوان');
  });

  await t.test('Delete Module Dialog Data — Displays correct child lesson count in confirmation', () => {
    const moduleWithLessons = {
      id: 'mod-1',
      title_en: 'Grammar',
      lesson_count: 5,
      lessons: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }],
    };

    const confirmFormatter = (count) =>
      `Are you sure you want to delete this module? All ${count} lessons inside will be permanently deleted.`;

    const confirmationText = confirmFormatter(moduleWithLessons.lessons.length);
    assert.ok(confirmationText.includes('All 5 lessons inside will be permanently deleted.'));
  });
});
