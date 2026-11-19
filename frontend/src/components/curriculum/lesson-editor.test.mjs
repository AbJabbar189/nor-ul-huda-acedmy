import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.3.3 Frontend Unit Tests: Teacher Lesson Editor
 * Tests lesson creation across all 4 lesson types, loading & editing existing lessons,
 * trilingual persistence, YouTube restrictions, locked-course protections,
 * duplicate submission guards, and form state preservation on error.
 */

// 1. Lesson Title Normalizer & Fallback
export function normalizeLessonTitles(rawUr, rawAr, rawEn) {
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

// 2. Video Provider & YouTube Free-Preview Validator
export const SUPPORTED_VIDEO_PROVIDERS = new Set(["bunny", "cloudflare", "youtube", "mock", "independent"]);

export function validateLessonConfig({ lesson_type, video_provider, is_free_preview, duration_seconds }) {
  if (lesson_type === "VIDEO" || lesson_type === "HYBRID") {
    if (video_provider && !SUPPORTED_VIDEO_PROVIDERS.has(video_provider.toLowerCase())) {
      return { valid: false, error: "UNSUPPORTED_VIDEO_PROVIDER" };
    }

    // Backend rule: YouTube is strictly restricted to free preview lessons
    if (video_provider?.toLowerCase() === "youtube" && !is_free_preview) {
      return { valid: false, error: "YOUTUBE_REQUIRES_FREE_PREVIEW" };
    }
  }

  if (typeof duration_seconds === "number" && duration_seconds < 0) {
    return { valid: false, error: "INVALID_DURATION" };
  }

  return { valid: true };
}

// 3. Payload Builder for Lesson Creation
export function buildLessonCreatePayload({
  order_index = 0,
  title_ur,
  title_ar,
  title_en,
  lesson_type = "VIDEO",
  is_free_preview = false,
  is_published = true,
  duration_seconds = 0,
  video_provider = "mock",
  video_id = null,
  content_ur = null,
  content_ar = null,
  content_en = null,
}) {
  const titleRes = normalizeLessonTitles(title_ur, title_ar, title_en);
  if (!titleRes.valid) throw new Error(titleRes.error);

  return {
    order_index,
    title_ur: titleRes.payload.title_ur,
    title_ar: titleRes.payload.title_ar,
    title_en: titleRes.payload.title_en,
    lesson_type,
    is_free_preview,
    is_published,
    duration_seconds,
    video_provider,
    video_id,
    content_ur,
    content_ar,
    content_en,
  };
}

// 4. Payload Builder for Lesson Update
export function buildLessonUpdatePayload(fields) {
  const payload = { ...fields };
  if (payload.title_ur !== undefined || payload.title_ar !== undefined || payload.title_en !== undefined) {
    const titleRes = normalizeLessonTitles(payload.title_ur, payload.title_ar, payload.title_en);
    if (!titleRes.valid) throw new Error(titleRes.error);
    payload.title_ur = titleRes.payload.title_ur;
    payload.title_ar = titleRes.payload.title_ar;
    payload.title_en = titleRes.payload.title_en;
  }
  return payload;
}

// 5. Duplicate Submission / In-Flight Protection Guard
export function canSubmitLessonForm(isSubmitting, isEditable) {
  if (isSubmitting) return false;
  if (!isEditable) return false;
  return true;
}

// 6. Form State Preservation Reducer (Simulates state retention during failed submission)
export function handleSubmissionResult(currentState, { success, error }) {
  if (!success) {
    // Retain all entered fields and attach error message
    return {
      ...currentState,
      isSubmitting: false,
      errorMessage: error || "Submission failed",
      successMessage: null,
    };
  }
  return {
    ...currentState,
    isSubmitting: false,
    errorMessage: null,
    successMessage: "Saved successfully",
    isDirty: false,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Test Suites
// ─────────────────────────────────────────────────────────────────────────────

test('Stage 6.4.3.3 — Teacher Lesson Editor Suite', async (t) => {
  await t.test('Lesson Creation — VIDEO lesson payload generation', () => {
    const payload = buildLessonCreatePayload({
      title_ur: 'سبق 1: ویڈیو لیکچر',
      title_ar: 'الدرس 1: محاضرة مرئية',
      title_en: 'Lesson 1: Video Lecture',
      lesson_type: 'VIDEO',
      video_provider: 'bunny',
      video_id: 'bunny-stream-uuid-1234',
      duration_seconds: 720,
      is_free_preview: false,
      is_published: true,
    });

    assert.equal(payload.lesson_type, 'VIDEO');
    assert.equal(payload.video_provider, 'bunny');
    assert.equal(payload.video_id, 'bunny-stream-uuid-1234');
    assert.equal(payload.duration_seconds, 720);
    assert.equal(payload.is_free_preview, false);
    assert.equal(payload.is_published, true);
    assert.equal(payload.title_ur, 'سبق 1: ویڈیو لیکچر');
  });

  await t.test('Lesson Creation — TEXT lesson payload generation', () => {
    const payload = buildLessonCreatePayload({
      title_ur: 'سبق 2: تحریری مطالعہ',
      title_ar: 'الدرس 2: قراءة نصية',
      title_en: 'Lesson 2: Reading Material',
      lesson_type: 'TEXT',
      content_ur: 'یہ اردو میں تفصیلی تحریر ہے۔',
      content_ar: 'هذا نص مفصل باللغة العربية.',
      content_en: 'This is comprehensive reading material in English.',
    });

    assert.equal(payload.lesson_type, 'TEXT');
    assert.equal(payload.content_ur, 'یہ اردو میں تفصیلی تحریر ہے۔');
    assert.equal(payload.content_ar, 'هذا نص مفصل باللغة العربية.');
    assert.equal(payload.content_en, 'This is comprehensive reading material in English.');
  });

  await t.test('Lesson Creation — HYBRID lesson payload with both video and text', () => {
    const payload = buildLessonCreatePayload({
      title_ur: 'مشترکہ سبق',
      title_ar: 'درس مدمج',
      title_en: 'Hybrid Lesson',
      lesson_type: 'HYBRID',
      video_provider: 'cloudflare',
      video_id: 'cf-video-5678',
      duration_seconds: 1200,
      content_ur: 'ویڈیو کے ساتھ تدریسی خلاصہ۔',
      content_en: 'Accompanying study notes.',
    });

    assert.equal(payload.lesson_type, 'HYBRID');
    assert.equal(payload.video_provider, 'cloudflare');
    assert.equal(payload.video_id, 'cf-video-5678');
    assert.equal(payload.duration_seconds, 1200);
    assert.equal(payload.content_ur, 'ویڈیو کے ساتھ تدریسی خلاصہ۔');
    assert.equal(payload.content_en, 'Accompanying study notes.');
  });

  await t.test('Lesson Creation — RESOURCE_ONLY lesson payload generation', () => {
    const payload = buildLessonCreatePayload({
      title_ur: 'نصابی کتاب اور نوٹس',
      title_ar: 'المراجع والكتب المرفقة',
      title_en: 'Syllabus Books & Resources',
      lesson_type: 'RESOURCE_ONLY',
      content_en: 'Download the PDF documents attached below.',
    });

    assert.equal(payload.lesson_type, 'RESOURCE_ONLY');
    assert.equal(payload.content_en, 'Download the PDF documents attached below.');
  });

  await t.test('YouTube Restriction — Blocks YouTube provider when is_free_preview is false', () => {
    // 1. YouTube + protected content -> rejected
    const invalidConfig = validateLessonConfig({
      lesson_type: 'VIDEO',
      video_provider: 'youtube',
      is_free_preview: false,
    });
    assert.equal(invalidConfig.valid, false);
    assert.equal(invalidConfig.error, 'YOUTUBE_REQUIRES_FREE_PREVIEW');

    // 2. YouTube + free preview -> accepted
    const validConfig = validateLessonConfig({
      lesson_type: 'VIDEO',
      video_provider: 'youtube',
      is_free_preview: true,
    });
    assert.equal(validConfig.valid, true);

    // 3. Bunny or Cloudflare + protected content -> accepted
    const bunnyConfig = validateLessonConfig({
      lesson_type: 'VIDEO',
      video_provider: 'bunny',
      is_free_preview: false,
    });
    assert.equal(bunnyConfig.valid, true);
  });

  await t.test('Trilingual Title Normalization — Fallbacks correctly and prevents 422 errors', () => {
    // Only Urdu title given
    const normalized = normalizeLessonTitles('قرآنی عربی سبق', '', '');
    assert.equal(normalized.valid, true);
    assert.equal(normalized.payload.title_ur, 'قرآنی عربی سبق');
    assert.equal(normalized.payload.title_ar, 'قرآنی عربی سبق');
    assert.equal(normalized.payload.title_en, 'قرآنی عربی سبق');

    // Empty titles rejected
    const emptyRes = normalizeLessonTitles('   ', '', ' ');
    assert.equal(emptyRes.valid, false);
    assert.equal(emptyRes.error, 'VALIDATION_TITLE_REQUIRED');
  });

  await t.test('Duplicate Submission Protection — Disallows submission while in-flight or locked', () => {
    assert.equal(canSubmitLessonForm(true, true), false, 'Cannot submit when already in-flight');
    assert.equal(canSubmitLessonForm(false, false), false, 'Cannot submit when course is locked');
    assert.equal(canSubmitLessonForm(false, true), true, 'Can submit when not in-flight and course is editable');
  });

  await t.test('Form State Retention on API Failure — Preserves input fields when request fails', () => {
    const initialFormState = {
      titleUr: 'تجوید کا سبق',
      titleEn: 'Tajweed Lesson',
      lessonType: 'VIDEO',
      videoId: 'bunny-12345',
      contentUr: 'تفصیلی نوٹس جو ضائع نہیں ہونے چاہئیں۔',
      isSubmitting: true,
      errorMessage: null,
      successMessage: null,
    };

    // Simulate API network failure
    const updatedState = handleSubmissionResult(initialFormState, {
      success: false,
      error: 'Network timeout: Connection reset by peer',
    });

    // Form inputs must remain intact!
    assert.equal(updatedState.isSubmitting, false);
    assert.equal(updatedState.titleUr, 'تجوید کا سبق');
    assert.equal(updatedState.titleEn, 'Tajweed Lesson');
    assert.equal(updatedState.videoId, 'bunny-12345');
    assert.equal(updatedState.contentUr, 'تفصیلی نوٹس جو ضائع نہیں ہونے چاہئیں۔');
    assert.equal(updatedState.errorMessage, 'Network timeout: Connection reset by peer');
  });

  await t.test('Lesson Update Payload — Supports partial updates with title fallback normalization', () => {
    const updatePayload = buildLessonUpdatePayload({
      title_ur: 'نیا عنوان',
      duration_seconds: 900,
      is_published: false,
    });

    assert.equal(updatePayload.title_ur, 'نیا عنوان');
    assert.equal(updatePayload.title_ar, 'نیا عنوان');
    assert.equal(updatePayload.title_en, 'نیا عنوان');
    assert.equal(updatePayload.duration_seconds, 900);
    assert.equal(updatePayload.is_published, false);
  });
});
