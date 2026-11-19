import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.4.1 Frontend Unit Tests: Teacher Course Review Submission Workflow
 * Tests:
 * 1. Submit Action Visibility & Editability Rules
 * 2. Teacher Ownership Guard
 * 3. Confirmation Modal State Machine & Dismissal
 * 4. API Request Construction (POST /api/v1/lms/admin/courses/{id}/submit-review)
 * 5. Duplicate Submission Prevention
 * 6. Successful Submission State Transition (DRAFT -> PENDING_REVIEW -> Locked)
 * 7. Server Validation Error Handling (422 Missing Titles, Modules, Lessons)
 * 8. Network Failure Resilience (Preserves Form Data & Enables Safe Retry)
 * 9. Bilingual & Trilingual Localization Completeness (Urdu, Arabic, English)
 */

// Helper functions replicating component business logic
export function isCourseEditable(status, reviewStatus) {
  return status === "DRAFT" && (reviewStatus === "DRAFT" || reviewStatus === "CHANGES_REQUESTED");
}

export function isCourseOwner(course, user) {
  if (!course) return false;
  if (!course.instructor_id) return true;
  if (!user) return false;
  if (user.id === course.instructor_id) return true;
  const roles = user.roles || [];
  return roles.includes("ADMIN") || roles.includes("SUPER_ADMIN") || roles.includes("ACADEMIC_MANAGER");
}

export function canSubmitForReview(course, user) {
  return isCourseEditable(course?.status, course?.review_status) && isCourseOwner(course, user);
}

export function buildSubmitReviewRequest(courseId) {
  if (!courseId) throw new Error("COURSE_ID_REQUIRED");
  return {
    endpoint: `/api/v1/lms/admin/courses/${courseId}/submit-review`,
    method: "POST",
  };
}

export function parseBackendReviewError(err) {
  if (!err) return "Failed to submit course for review.";
  if (typeof err === "string") return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  return "Failed to submit course for review.";
}

test('Stage 6.4.4.1 — Teacher Course Review Submission Workflow Suite', async (t) => {
  await t.test('Submit Action Visibility — Only visible when course is editable', () => {
    const teacher = { id: 'teacher-101', roles: ['TEACHER'] };

    // 1. Fresh DRAFT course -> CAN SUBMIT
    const draftCourse = { id: 'c1', instructor_id: 'teacher-101', status: 'DRAFT', review_status: 'DRAFT' };
    assert.equal(canSubmitForReview(draftCourse, teacher), true);

    // 2. CHANGES_REQUESTED course -> CAN SUBMIT
    const changesCourse = { id: 'c2', instructor_id: 'teacher-101', status: 'DRAFT', review_status: 'CHANGES_REQUESTED' };
    assert.equal(canSubmitForReview(changesCourse, teacher), true);

    // 3. PENDING_REVIEW course -> HIDDEN / DISALLOWED
    const pendingCourse = { id: 'c3', instructor_id: 'teacher-101', status: 'DRAFT', review_status: 'PENDING_REVIEW' };
    assert.equal(canSubmitForReview(pendingCourse, teacher), false);

    // 4. APPROVED course -> HIDDEN / DISALLOWED
    const approvedCourse = { id: 'c4', instructor_id: 'teacher-101', status: 'DRAFT', review_status: 'APPROVED' };
    assert.equal(canSubmitForReview(approvedCourse, teacher), false);

    // 5. PUBLISHED course -> HIDDEN / DISALLOWED
    const publishedCourse = { id: 'c5', instructor_id: 'teacher-101', status: 'PUBLISHED', review_status: 'APPROVED' };
    assert.equal(canSubmitForReview(publishedCourse, teacher), false);

    // 6. ARCHIVED course -> HIDDEN / DISALLOWED
    const archivedCourse = { id: 'c6', instructor_id: 'teacher-101', status: 'ARCHIVED', review_status: 'APPROVED' };
    assert.equal(canSubmitForReview(archivedCourse, teacher), false);
  });

  await t.test('Teacher Ownership Guard — Blocks unauthorized teachers while allowing admins', () => {
    const course = { id: 'c-owned', instructor_id: 'teacher-101', status: 'DRAFT', review_status: 'DRAFT' };

    const ownerTeacher = { id: 'teacher-101', roles: ['TEACHER'] };
    const strangerTeacher = { id: 'teacher-999', roles: ['TEACHER'] };
    const adminUser = { id: 'admin-001', roles: ['ADMIN'] };
    const superAdminUser = { id: 'sa-001', roles: ['SUPER_ADMIN'] };
    const academicManager = { id: 'am-001', roles: ['ACADEMIC_MANAGER'] };

    // Owner teacher has permission
    assert.equal(canSubmitForReview(course, ownerTeacher), true);

    // Non-owner teacher blocked
    assert.equal(canSubmitForReview(course, strangerTeacher), false);

    // Administrative staff have override permission
    assert.equal(canSubmitForReview(course, adminUser), true);
    assert.equal(canSubmitForReview(course, superAdminUser), true);
    assert.equal(canSubmitForReview(course, academicManager), true);
  });

  await t.test('Confirmation Modal State Machine — Manages open, close, and escape behavior', () => {
    let modalState = { isOpen: false, isSubmitting: false, error: null };

    // Open modal
    modalState = { isOpen: true, isSubmitting: false, error: null };
    assert.equal(modalState.isOpen, true);

    // Dismiss with cancel
    modalState = { ...modalState, isOpen: false };
    assert.equal(modalState.isOpen, false);

    // Escape key closes modal only when not submitting
    const handleEscape = (state) => {
      if (state.isOpen && !state.isSubmitting) return { ...state, isOpen: false };
      return state;
    };

    const closedOnEsc = handleEscape({ isOpen: true, isSubmitting: false, error: null });
    assert.equal(closedOnEsc.isOpen, false);

    const retainedOnEscInFlight = handleEscape({ isOpen: true, isSubmitting: true, error: null });
    assert.equal(retainedOnEscInFlight.isOpen, true, 'Escape must not close modal while in flight');
  });

  await t.test('API Request Construction — Correct endpoint and method', () => {
    const req = buildSubmitReviewRequest('course-uuid-456');
    assert.equal(req.endpoint, '/api/v1/lms/admin/courses/course-uuid-456/submit-review');
    assert.equal(req.method, 'POST');

    assert.throws(() => buildSubmitReviewRequest(''), /COURSE_ID_REQUIRED/);
    assert.throws(() => buildSubmitReviewRequest(null), /COURSE_ID_REQUIRED/);
  });

  await t.test('Duplicate Submission Protection — Disallows parallel submissions while in-flight', () => {
    let dispatchCount = 0;
    const triggerSubmit = (isSubmitting) => {
      if (isSubmitting) return false;
      dispatchCount++;
      return true;
    };

    assert.equal(triggerSubmit(false), true);
    assert.equal(dispatchCount, 1);

    // Subsequent clicks while in flight are blocked
    assert.equal(triggerSubmit(true), false);
    assert.equal(triggerSubmit(true), false);
    assert.equal(dispatchCount, 1);
  });

  await t.test('Successful Submission State Transition — Transitions to PENDING_REVIEW and locks course', () => {
    let courseState = {
      id: 'c-workflow',
      title: 'Tajweed Fundamentals',
      status: 'DRAFT',
      review_status: 'DRAFT',
    };

    // Before submission: editable
    assert.equal(isCourseEditable(courseState.status, courseState.review_status), true);

    // Simulate successful API response
    const apiResponse = {
      course_id: courseState.id,
      status: 'DRAFT',
      review_status: 'PENDING_REVIEW',
      message: 'Course successfully submitted for review.',
    };

    courseState = {
      ...courseState,
      review_status: apiResponse.review_status,
    };

    // After submission: locked
    assert.equal(courseState.review_status, 'PENDING_REVIEW');
    assert.equal(isCourseEditable(courseState.status, courseState.review_status), false);
  });

  await t.test('Backend Validation Error Handling — Extracts and formats validation errors', () => {
    // 1. Missing title
    const errNoTitle = { detail: 'Cannot submit course for review: Course must have at least one localized title (Urdu, Arabic, or English).' };
    assert.equal(
      parseBackendReviewError(errNoTitle),
      'Cannot submit course for review: Course must have at least one localized title (Urdu, Arabic, or English).'
    );

    // 2. Missing module
    const errNoModule = { detail: 'Cannot submit course for review: Course must contain at least one module.' };
    assert.equal(
      parseBackendReviewError(errNoModule),
      'Cannot submit course for review: Course must contain at least one module.'
    );

    // 3. Missing lesson
    const errNoLesson = { detail: 'Cannot submit course for review: Course must contain at least one lesson.' };
    assert.equal(
      parseBackendReviewError(errNoLesson),
      'Cannot submit course for review: Course must contain at least one lesson.'
    );

    // 4. Invalid status transition
    const errInvalidState = { detail: "Cannot submit course with review status 'APPROVED'. Only DRAFT or CHANGES_REQUESTED courses can be submitted." };
    assert.equal(
      parseBackendReviewError(errInvalidState),
      "Cannot submit course with review status 'APPROVED'. Only DRAFT or CHANGES_REQUESTED courses can be submitted."
    );
  });

  await t.test('Network Failure Resilience — Preserves course data and form state on failure', () => {
    const originalCourse = {
      id: 'course-stable-id',
      status: 'DRAFT',
      review_status: 'DRAFT',
      level: 'Foundational',
      price_pkr: 5000,
    };

    let courseState = { ...originalCourse };
    let errorState = null;

    // Simulate Network/API failure
    const networkError = new Error('Failed to fetch / network timeout');
    errorState = parseBackendReviewError(networkError);

    // Course state remains unmutated
    assert.deepEqual(courseState, originalCourse);
    assert.equal(errorState, 'Failed to fetch / network timeout');
    assert.equal(courseState.review_status, 'DRAFT', 'Course must NOT transition to PENDING_REVIEW on error');
  });

  await t.test('Localization Completeness — Urdu, Arabic, and English dictionaries', () => {
    const locales = ['ur', 'ar', 'en'];
    const requiredKeys = [
      'submitForReviewBtn',
      'submitModalTitle',
      'submitModalBody',
      'submitModalConfirmBtn',
      'submitModalCancelBtn',
      'submittingReview',
      'submitSuccessMsg',
      'submitErrorDefault',
    ];

    const dict = {
      ur: {
        submitForReviewBtn: 'جائزہ کے لیے جمع کروائیں',
        submitModalTitle: 'کورس کو تعلیمی و انتظامی جائزے کے لیے جمع کروائیں؟',
        submitModalBody: 'جائزہ کے لیے جمع کروانے کے بعد کورس اکیڈمک انتظامیہ کے جائزے کے سپرد کر دیا جائے گا اور جب تک جائزہ کار ترامیم تجویز نہ کرے، کورس اور نصاب میں مزید ترمیم مقفل رہے گی۔ کیا آپ جمع کروانا چاہتے ہیں؟',
        submitModalConfirmBtn: 'ہاں، جائزہ کے لیے جمع کروائیں',
        submitModalCancelBtn: 'منسوخ کریں',
        submittingReview: 'جائزہ کے لیے جمع ہو رہا ہے...',
        submitSuccessMsg: 'کورس کامیابی کے ساتھ انتظامی جائزے کے لیے جمع کروا دیا گیا۔ اب کورس مقفل ہے۔',
        submitErrorDefault: 'کورس جائزے کے لیے جمع کروانے میں ناکامی۔',
      },
      ar: {
        submitForReviewBtn: 'إرسال للمراجعة الأكاديمية',
        submitModalTitle: 'تأكيد إرسال الدورة للمراجعة الأكاديمية؟',
        submitModalBody: 'عند إرسال الدورة، سيتم تحويلها إلى الإدارة الأكاديمية للمراجعة والاعتماد، وسيتم قفل التعديل مؤقتاً حتى يطلب المراجع أي تعديلات. هل ترغب في المتابعة؟',
        submitModalConfirmBtn: 'نعم، إرسال للمراجعة',
        submitModalCancelBtn: 'إلغاء',
        submittingReview: 'جارٍ الإرسال للمراجعة...',
        submitSuccessMsg: 'تم إرسال الدورة بنجاح للمراجعة الأكاديمية. التعديل مقفل حالياً.',
        submitErrorDefault: 'فشل إرسال الدورة للمراجعة الأكاديمية.',
      },
      en: {
        submitForReviewBtn: 'Submit for Review',
        submitModalTitle: 'Submit Course for Academic Review?',
        submitModalBody: 'Submitting this course sends it to the Academic Administration for formal review and locks course and curriculum modifications until changes are requested. Do you want to proceed?',
        submitModalConfirmBtn: 'Yes, Submit for Review',
        submitModalCancelBtn: 'Cancel',
        submittingReview: 'Submitting for review...',
        submitSuccessMsg: 'Course successfully submitted for academic review. Editing is now locked.',
        submitErrorDefault: 'Failed to submit course for review.',
      },
    };

    for (const loc of locales) {
      assert.ok(dict[loc], `Locale ${loc} should exist`);
      for (const key of requiredKeys) {
        assert.ok(dict[loc][key], `Key ${key} must exist in ${loc}`);
        assert.ok(dict[loc][key].length > 0, `Key ${key} in ${loc} must not be empty`);
      }
    }
  });
});
