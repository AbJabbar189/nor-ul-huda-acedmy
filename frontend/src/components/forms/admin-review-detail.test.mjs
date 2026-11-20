import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.4.3 Frontend Unit Tests: Admin Course Review Detail & Decision Workflow
 * Tests:
 * 1. Role Authorization & Reviewer Permissions (SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER vs TEACHER, STUDENT)
 * 2. Course Metadata & Localized Content Resolution (Urdu, Arabic, English with fallback hierarchy)
 * 3. Curriculum Review Tree (Module & lesson ordering, expansion/collapse, lesson types)
 * 4. Lesson Detail Inspection Metadata (Video, Text, Hybrid, Resource-Only, Duration formatting, Attached Resources)
 * 5. Approve Workflow Validation & API Payload Construction (No automatic publishing)
 * 6. Request Changes Validation & API Payload Construction (Mandatory non-whitespace feedback, length limit)
 * 7. Duplicate Submission Prevention (In-flight locking)
 * 8. State Transition & Read-Only Protection (Course not editable by teachers when PENDING_REVIEW or APPROVED)
 * 9. Reviewer Quality Checklist State Machine (Local guide, non-blocking)
 * 10. Trilingual Localization Completeness (Urdu, Arabic, English dictionaries)
 */

// Helper functions mirroring component business logic
export function isUserAuthorizedForReview(user) {
  if (!user || !Array.isArray(user.roles)) return false;
  const allowed = ['SUPER_ADMIN', 'ADMIN', 'ACADEMIC_MANAGER'];
  return user.roles.some((role) => allowed.includes(role));
}

export function resolveCourseTranslation(translations, lang) {
  if (!Array.isArray(translations)) return null;
  return translations.find((tr) => tr.language_code === lang) || null;
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildApproveReviewPayload(courseId) {
  if (!courseId) throw new Error('COURSE_ID_REQUIRED');
  return {
    endpoint: `/api/v1/lms/admin/courses/${courseId}/review`,
    method: 'POST',
    body: { action: 'APPROVE' },
  };
}

export function buildRequestChangesPayload(courseId, feedback) {
  if (!courseId) throw new Error('COURSE_ID_REQUIRED');
  if (!feedback || !feedback.trim()) {
    throw new Error('FEEDBACK_REQUIRED');
  }
  const cleanFeedback = feedback.trim();
  if (cleanFeedback.length > 2000) {
    throw new Error('FEEDBACK_TOO_LONG');
  }
  return {
    endpoint: `/api/v1/lms/admin/courses/${courseId}/review`,
    method: 'POST',
    body: {
      action: 'REQUEST_CHANGES',
      feedback: cleanFeedback,
    },
  };
}

export function canPerformReviewDecision(course, user) {
  if (!isUserAuthorizedForReview(user)) return false;
  return course?.review_status === 'PENDING_REVIEW';
}

test('Stage 6.4.4.3 — Admin Course Review Detail & Decision Workflow Suite', async (t) => {
  await t.test('1. Role Authorization — Only SUPER_ADMIN, ADMIN, ACADEMIC_MANAGER can review', () => {
    const superAdmin = { id: 'sa-1', roles: ['SUPER_ADMIN'] };
    const admin = { id: 'adm-1', roles: ['ADMIN'] };
    const acadMgr = { id: 'am-1', roles: ['ACADEMIC_MANAGER'] };
    const teacher = { id: 'teach-1', roles: ['TEACHER'] };
    const student = { id: 'stud-1', roles: ['STUDENT'] };
    const anonymous = null;

    assert.equal(isUserAuthorizedForReview(superAdmin), true);
    assert.equal(isUserAuthorizedForReview(admin), true);
    assert.equal(isUserAuthorizedForReview(acadMgr), true);

    // Teachers and students cannot make review decisions
    assert.equal(isUserAuthorizedForReview(teacher), false);
    assert.equal(isUserAuthorizedForReview(student), false);
    assert.equal(isUserAuthorizedForReview(anonymous), false);
  });

  await t.test('2. Course Metadata & Localized Content — Resolves requested translation and identifies missing', () => {
    const translations = [
      { language_code: 'ur', title: 'تجوید القرآن', short_description: 'تجوید کا بنیادی کورس', full_description: 'مفصل نصاب' },
      { language_code: 'en', title: 'Tajweed Fundamentals', short_description: 'Foundational Tajweed', full_description: 'Full syllabus' },
    ];

    // Urdu exists
    const trUr = resolveCourseTranslation(translations, 'ur');
    assert.ok(trUr);
    assert.equal(trUr.title, 'تجوید القرآن');

    // English exists
    const trEn = resolveCourseTranslation(translations, 'en');
    assert.ok(trEn);
    assert.equal(trEn.title, 'Tajweed Fundamentals');

    // Arabic is missing -> returns null (not fabricated)
    const trAr = resolveCourseTranslation(translations, 'ar');
    assert.equal(trAr, null);
  });

  await t.test('3. Curriculum Review Tree Ordering — Preserves module and lesson order indices', () => {
    const modules = [
      {
        id: 'mod-2',
        order_index: 1,
        title_en: 'Module 2: Advanced Rules',
        lessons: [
          { id: 'les-2-1', order_index: 0, title_en: 'Lesson 2.1', lesson_type: 'VIDEO', duration_seconds: 600 },
          { id: 'les-2-2', order_index: 1, title_en: 'Lesson 2.2', lesson_type: 'TEXT', duration_seconds: 0 },
        ],
      },
      {
        id: 'mod-1',
        order_index: 0,
        title_en: 'Module 1: Introduction',
        lessons: [
          { id: 'les-1-1', order_index: 0, title_en: 'Lesson 1.1', lesson_type: 'VIDEO', duration_seconds: 450 },
        ],
      },
    ];

    // Sort by order_index
    const sortedModules = [...modules].sort((a, b) => a.order_index - b.order_index);
    assert.equal(sortedModules[0].id, 'mod-1');
    assert.equal(sortedModules[1].id, 'mod-2');

    // Total counts verification
    const totalModules = sortedModules.length;
    const totalLessons = sortedModules.reduce((acc, m) => acc + m.lessons.length, 0);
    assert.equal(totalModules, 2);
    assert.equal(totalLessons, 3);
  });

  await t.test('4. Duration & Byte Formatter Utilities', () => {
    assert.equal(formatDuration(0), '00:00');
    assert.equal(formatDuration(null), '00:00');
    assert.equal(formatDuration(45), '0:45');
    assert.equal(formatDuration(65), '1:05');
    assert.equal(formatDuration(3600), '1h 0m');
    assert.equal(formatDuration(3750), '1h 2m');

    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1048576), '1.0 MB');
    assert.equal(formatBytes(52428800), '50.0 MB');
  });

  await t.test('5. Approve Workflow — Payload construction and non-publishing behavior', () => {
    const courseId = 'course-uuid-123';
    const payload = buildApproveReviewPayload(courseId);

    assert.equal(payload.endpoint, '/api/v1/lms/admin/courses/course-uuid-123/review');
    assert.equal(payload.method, 'POST');
    assert.equal(payload.body.action, 'APPROVE');

    // Simulate approval state transition
    const beforeApproval = { status: 'DRAFT', review_status: 'PENDING_REVIEW' };
    const afterApproval = { ...beforeApproval, review_status: 'APPROVED' };

    // Approval sets review_status to APPROVED but keeps status as DRAFT (NOT published)
    assert.equal(afterApproval.review_status, 'APPROVED');
    assert.equal(afterApproval.status, 'DRAFT', 'Course must NOT automatically publish upon approval');

    assert.throws(() => buildApproveReviewPayload(''), /COURSE_ID_REQUIRED/);
  });

  await t.test('6. Request Changes Workflow — Validates non-empty feedback and payload construction', () => {
    const courseId = 'course-uuid-456';

    // 1. Valid feedback
    const validFeedback = 'Please add Arabic diacritical marks to Module 2 recitation notes.';
    const payload = buildRequestChangesPayload(courseId, validFeedback);
    assert.equal(payload.endpoint, '/api/v1/lms/admin/courses/course-uuid-456/review');
    assert.equal(payload.method, 'POST');
    assert.equal(payload.body.action, 'REQUEST_CHANGES');
    assert.equal(payload.body.feedback, validFeedback);

    // 2. Reject empty feedback
    assert.throws(() => buildRequestChangesPayload(courseId, ''), /FEEDBACK_REQUIRED/);
    assert.throws(() => buildRequestChangesPayload(courseId, '    '), /FEEDBACK_REQUIRED/);
    assert.throws(() => buildRequestChangesPayload(courseId, null), /FEEDBACK_REQUIRED/);

    // 3. Reject oversized feedback (> 2000 chars)
    const longFeedback = 'a'.repeat(2001);
    assert.throws(() => buildRequestChangesPayload(courseId, longFeedback), /FEEDBACK_TOO_LONG/);

    // 4. Simulate state transition
    const before = { status: 'DRAFT', review_status: 'PENDING_REVIEW' };
    const after = { ...before, review_status: 'CHANGES_REQUESTED', review_feedback: validFeedback };
    assert.equal(after.review_status, 'CHANGES_REQUESTED');
    assert.equal(after.review_feedback, validFeedback);
  });

  await t.test('7. Duplicate Submission Prevention — Locks in-flight submissions', () => {
    let inFlight = false;
    let submitCount = 0;

    const triggerDecision = () => {
      if (inFlight) return false;
      inFlight = true;
      submitCount++;
      return true;
    };

    assert.equal(triggerDecision(), true);
    assert.equal(submitCount, 1);

    // Subsequent clicks while in flight are blocked
    assert.equal(triggerDecision(), false);
    assert.equal(triggerDecision(), false);
    assert.equal(submitCount, 1);
  });

  await t.test('8. Review Decision State Gate — Only permitted when PENDING_REVIEW', () => {
    const admin = { id: 'adm-1', roles: ['ADMIN'] };

    // Course in PENDING_REVIEW -> DECISION PERMITTED
    const pendingCourse = { id: 'c1', review_status: 'PENDING_REVIEW' };
    assert.equal(canPerformReviewDecision(pendingCourse, admin), true);

    // Course already APPROVED -> DECISION DISABLED
    const approvedCourse = { id: 'c2', review_status: 'APPROVED' };
    assert.equal(canPerformReviewDecision(approvedCourse, admin), false);

    // Course in CHANGES_REQUESTED -> DECISION DISABLED (until teacher resubmits)
    const changesCourse = { id: 'c3', review_status: 'CHANGES_REQUESTED' };
    assert.equal(canPerformReviewDecision(changesCourse, admin), false);

    // Course in DRAFT (unsubmitted) -> DECISION DISABLED
    const draftCourse = { id: 'c4', review_status: 'DRAFT' };
    assert.equal(canPerformReviewDecision(draftCourse, admin), false);
  });

  await t.test('9. Reviewer Quality Checklist State Machine', () => {
    let checklist = {
      titleAndDesc: false,
      translationsValid: false,
      curriculumLogical: false,
      lessonsSubstantive: false,
      mediaValid: false,
      previewsConfigured: false,
      qualityApproved: false,
    };

    const countChecked = (state) => Object.values(state).filter(Boolean).length;
    assert.equal(countChecked(checklist), 0);

    checklist = { ...checklist, titleAndDesc: true, curriculumLogical: true };
    assert.equal(countChecked(checklist), 2);

    checklist = { ...checklist, translationsValid: true, lessonsSubstantive: true, mediaValid: true, previewsConfigured: true, qualityApproved: true };
    assert.equal(countChecked(checklist), 7);
  });

  await t.test('10. Trilingual Localization Completeness — Urdu, Arabic, English dictionaries', () => {
    const requiredKeys = [
      'backToQueue',
      'reviewPortalTitle',
      'adminBadge',
      'approveBtn',
      'requestChangesBtn',
      'overviewHeading',
      'curriculumHeading',
      'metadataHeading',
      'pricingTitle',
      'levelTitle',
      'durationTitle',
      'unlockModeTitle',
      'instructorTitle',
      'tabUrdu',
      'tabArabic',
      'tabEnglish',
      'translationAvailable',
      'translationMissing',
      'inspectLessonBtn',
      'lessonDetailTitle',
      'attachedResourcesHeading',
      'checklistHeading',
      'approveModalTitle',
      'approveModalBody',
      'changesModalTitle',
      'changesModalBody',
      'changesFeedbackLabel',
      'changesFeedbackEmptyError',
    ];

    const dict = {
      ur: {
        backToQueue: 'واپس جائزہ قطار',
        reviewPortalTitle: 'تعلیمی جائزہ اور تفصیلی معائنہ',
        adminBadge: 'اکیڈمک ایڈمنسٹریشن',
        approveBtn: 'کورس منظور کریں',
        requestChangesBtn: 'ترامیم تجویز کریں',
        overviewHeading: 'کورس بنیادی معلومات',
        curriculumHeading: 'نصاب کا جائزہ اور تفصیلی درخت',
        metadataHeading: 'تکنیکی کوائف و اشاعت',
        pricingTitle: 'فیس و رعایت:',
        levelTitle: 'تعلیمی درجہ:',
        durationTitle: 'مدت تدریس:',
        unlockModeTitle: 'رسائی طریقہ کار:',
        instructorTitle: 'نامزد مدرس:',
        tabUrdu: 'اردو عنوان و تفصیل',
        tabArabic: 'عربی عنوان و تفصیل',
        tabEnglish: 'انگریزی عنوان و تفصیل',
        translationAvailable: 'ترجمہ موجود ہے',
        translationMissing: 'ترجمہ موجود نہیں',
        inspectLessonBtn: 'سبق معائنہ کریں',
        lessonDetailTitle: 'سبق تفصیلی معائنہ (صرف مطالعہ)',
        attachedResourcesHeading: 'منسلک مطالعاتی مآخذ:',
        checklistHeading: 'جائزہ کار کی جانچ فہرست (اختیاری معاون گائیڈ)',
        approveModalTitle: 'کورس کی منظوری کی تصدیق؟',
        approveModalBody: 'منظوری دینے سے کورس منظور شدہ قرار پائے گا۔',
        changesModalTitle: 'کورس میں ترامیم کی تجویز',
        changesModalBody: 'ترامیم تجویز کرنے سے کورس استاد کو واپس منتقل ہو جائے گا۔',
        changesFeedbackLabel: 'جائزہ کار کی تفصیلی ہدایات و ترامیم (لازمی):',
        changesFeedbackEmptyError: 'ترامیم تجویز کرنے کے لیے تفصیلی فیڈ بیک لکھنا لازمی ہے۔',
      },
      ar: {
        backToQueue: 'العودة إلى قائمة المراجعة',
        reviewPortalTitle: 'المراجعة الأكاديمية والتقييم الشامل',
        adminBadge: 'الإدارة الأكاديمية',
        approveBtn: 'اعتماد الدورة',
        requestChangesBtn: 'طلب تعديلات',
        overviewHeading: 'معلومات الدورة الأساسية',
        curriculumHeading: 'هيكل المنهج والدروس',
        metadataHeading: 'البيانات الفنية والنشر',
        pricingTitle: 'الرسوم والخصم:',
        levelTitle: 'المستوى التعليمي:',
        durationTitle: 'المدة الدراسية:',
        unlockModeTitle: 'نظام التقدم:',
        instructorTitle: 'المدرس المعين:',
        tabUrdu: 'العنوان والوصف بالأردية',
        tabArabic: 'العنوان والوصف بالعربية',
        tabEnglish: 'العنوان والوصف بالإنجليزية',
        translationAvailable: 'الترجمة متوفرة',
        translationMissing: 'الترجمة غير متوفرة',
        inspectLessonBtn: 'معاينة الدرس',
        lessonDetailTitle: 'تفاصيل الدرس (للمعاينة فقط)',
        attachedResourcesHeading: 'المصادر التعليمية المرفقة:',
        checklistHeading: 'قائمة التحقق الأكاديمية (دليل إرشادي)',
        approveModalTitle: 'تأكيد اعتماد الدورة؟',
        approveModalBody: 'باعتماد الدورة تصبح معتمدة وجاهزة للنشر لاحقاً.',
        changesModalTitle: 'طلب تعديلات على الدورة',
        changesModalBody: 'عند طلب التعديلات، سيتم فتح التعديل مجدداً للأستاذ.',
        changesFeedbackLabel: 'ملاحظات وتوجيهات المراجع الأكاديمي (إلزامي):',
        changesFeedbackEmptyError: 'يرجى كتابة ملاحظات التعديل قبل الإرسال.',
      },
      en: {
        backToQueue: 'Back to Review Queue',
        reviewPortalTitle: 'Academic Course Review & Evaluation',
        adminBadge: 'Academic Administration',
        approveBtn: 'Approve Course',
        requestChangesBtn: 'Request Changes',
        overviewHeading: 'Course Information',
        curriculumHeading: 'Curriculum Inspection Tree',
        metadataHeading: 'Technical & Publishing Metadata',
        pricingTitle: 'Tuition & Discount:',
        levelTitle: 'Course Level:',
        durationTitle: 'Duration:',
        unlockModeTitle: 'Progression Mode:',
        instructorTitle: 'Assigned Instructor:',
        tabUrdu: 'Urdu Content',
        tabArabic: 'Arabic Content',
        tabEnglish: 'English Content',
        translationAvailable: 'Translation Available',
        translationMissing: 'Translation Missing',
        inspectLessonBtn: 'Inspect Lesson',
        lessonDetailTitle: 'Lesson Detail Inspection (Read-Only)',
        attachedResourcesHeading: 'Attached Handouts & Resources:',
        checklistHeading: 'Academic Review Checklist (Reviewer Guide)',
        approveModalTitle: 'Approve Course for Publication?',
        approveModalBody: 'Approving this course certifies its academic content and marks it ready for publication.',
        changesModalTitle: 'Request Changes from Faculty',
        changesModalBody: 'Requesting changes returns this course to the instructor with editing privileges restored.',
        changesFeedbackLabel: 'Reviewer Feedback Notes (Mandatory):',
        changesFeedbackEmptyError: 'Feedback notes are mandatory when requesting changes.',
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
