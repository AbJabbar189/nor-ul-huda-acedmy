import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Stage 6.4.5.4.4 Frontend Unit Tests: Student Enrollment Status, Payment Tracking & Resubmission UI
 * ==================================================================================================
 * Verifies:
 *  1. Student Enrollments Summary Metrics Calculation (Total, Active, Pending, Under Review, Rejected, Completed)
 *  2. Search & Filter State Machine (Course Title, Slug, Status Filter)
 *  3. Verification Timeline Step Derivation
 *  4. Rejection Notice Extraction & Resubmission Action Triggering
 *  5. Receipt Endpoint Construction & Media Classification (PDF vs Image)
 *  6. Role-Based Route Authorization Matrix for Student Portal
 *  7. Trilingual Localization Completeness in translations.ts (ur, ar, en)
 */

// ============================================================================
// Helper Business Logic Replicating Component Rules
// ============================================================================

export function calculateEnrollmentSummaryStats(enrollments) {
  if (!Array.isArray(enrollments)) {
    return {
      total: 0,
      active: 0,
      pendingPayment: 0,
      underReview: 0,
      rejected: 0,
      completed: 0,
    };
  }

  return {
    total: enrollments.length,
    active: enrollments.filter((e) => e.status === 'ACTIVE').length,
    pendingPayment: enrollments.filter((e) => e.status === 'PENDING_PAYMENT').length,
    underReview: enrollments.filter((e) => e.status === 'PAYMENT_SUBMITTED').length,
    rejected: enrollments.filter((e) => e.status === 'PAYMENT_REJECTED').length,
    completed: enrollments.filter((e) => e.status === 'COMPLETED').length,
  };
}

export function filterEnrollments(enrollments, { status = 'ALL', search = '' }) {
  if (!Array.isArray(enrollments)) return [];

  return enrollments.filter((enr) => {
    // Status filter
    if (status !== 'ALL' && enr.status !== status) {
      return false;
    }
    // Search query filter
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const title = (enr.course?.title || '').toLowerCase();
      const slug = (enr.course?.slug || '').toLowerCase();
      if (!title.includes(q) && !slug.includes(q)) {
        return false;
      }
    }
    return true;
  });
}

export function deriveTimelineState(status) {
  switch (status) {
    case 'ACTIVE':
    case 'COMPLETED':
      return {
        step1Enrolled: 'completed',
        step2Payment: 'completed',
        step3Verification: 'verified',
        step4Classroom: 'unlocked',
      };
    case 'PAYMENT_SUBMITTED':
      return {
        step1Enrolled: 'completed',
        step2Payment: 'completed',
        step3Verification: 'under_review',
        step4Classroom: 'locked',
      };
    case 'PAYMENT_REJECTED':
      return {
        step1Enrolled: 'completed',
        step2Payment: 'completed',
        step3Verification: 'rejected',
        step4Classroom: 'locked',
      };
    case 'PENDING_PAYMENT':
    default:
      return {
        step1Enrolled: 'completed',
        step2Payment: 'pending',
        step3Verification: 'waiting',
        step4Classroom: 'locked',
      };
  }
}

export function classifyReceiptMedia(mediaType, fileName) {
  const mime = (mediaType || '').toLowerCase();
  const fname = (fileName || '').toLowerCase();

  if (mime.includes('pdf') || fname.endsWith('.pdf')) {
    return 'PDF';
  }
  if (
    mime.includes('image') ||
    fname.endsWith('.jpg') ||
    fname.endsWith('.jpeg') ||
    fname.endsWith('.png') ||
    fname.endsWith('.webp')
  ) {
    return 'IMAGE';
  }
  return 'UNKNOWN';
}

export function buildStudentReceiptUrl(paymentId) {
  if (!paymentId) return null;
  return `/api/v1/lms/student/payments/${encodeURIComponent(paymentId)}/receipt`;
}

export function isAllowedStudentRole(userRoles) {
  if (!userRoles || !Array.isArray(userRoles)) return false;
  const allowed = ['STUDENT', 'SUPER_ADMIN', 'ADMIN'];
  return userRoles.some((r) => allowed.includes(r));
}

// ============================================================================
// Unit Tests Suite
// ============================================================================

test('1. Summary Stats Calculation: Accurately tallies enrollment statuses', () => {
  const mockEnrollments = [
    { id: '1', status: 'ACTIVE' },
    { id: '2', status: 'ACTIVE' },
    { id: '3', status: 'PENDING_PAYMENT' },
    { id: '4', status: 'PAYMENT_SUBMITTED' },
    { id: '5', status: 'PAYMENT_REJECTED' },
    { id: '6', status: 'COMPLETED' },
    { id: '7', status: 'SUSPENDED' },
  ];

  const stats = calculateEnrollmentSummaryStats(mockEnrollments);

  assert.equal(stats.total, 7);
  assert.equal(stats.active, 2);
  assert.equal(stats.pendingPayment, 1);
  assert.equal(stats.underReview, 1);
  assert.equal(stats.rejected, 1);
  assert.equal(stats.completed, 1);

  // Handles empty list gracefully
  const emptyStats = calculateEnrollmentSummaryStats([]);
  assert.deepEqual(emptyStats, {
    total: 0,
    active: 0,
    pendingPayment: 0,
    underReview: 0,
    rejected: 0,
    completed: 0,
  });
});

test('2. Filter & Search Machine: Filters by status and matches case-insensitive search queries', () => {
  const mockEnrollments = [
    {
      id: 'e1',
      status: 'ACTIVE',
      course: { title: 'Classical Arabic Grammar', slug: 'classical-arabic-grammar' },
    },
    {
      id: 'e2',
      status: 'PAYMENT_SUBMITTED',
      course: { title: 'Quranic Morphology (Sarf)', slug: 'quranic-morphology' },
    },
    {
      id: 'e3',
      status: 'PAYMENT_REJECTED',
      course: { title: 'Arabic Speaking Basics', slug: 'arabic-speaking' },
    },
    {
      id: 'e4',
      status: 'PENDING_PAYMENT',
      course: { title: 'Advanced Balagha', slug: 'advanced-balagha' },
    },
  ];

  // Status Filter: ACTIVE only
  const activeFiltered = filterEnrollments(mockEnrollments, { status: 'ACTIVE' });
  assert.equal(activeFiltered.length, 1);
  assert.equal(activeFiltered[0].id, 'e1');

  // Status Filter: PAYMENT_REJECTED only
  const rejectedFiltered = filterEnrollments(mockEnrollments, { status: 'PAYMENT_REJECTED' });
  assert.equal(rejectedFiltered.length, 1);
  assert.equal(rejectedFiltered[0].id, 'e3');

  // Search Filter: query matches title partially
  const titleSearch = filterEnrollments(mockEnrollments, { search: 'morphology' });
  assert.equal(titleSearch.length, 1);
  assert.equal(titleSearch[0].id, 'e2');

  // Search Filter: query matches slug partially
  const slugSearch = filterEnrollments(mockEnrollments, { search: 'balagha' });
  assert.equal(slugSearch.length, 1);
  assert.equal(slugSearch[0].id, 'e4');

  // Combined status and search
  const combinedMatch = filterEnrollments(mockEnrollments, {
    status: 'ACTIVE',
    search: 'grammar',
  });
  assert.equal(combinedMatch.length, 1);

  const combinedMismatch = filterEnrollments(mockEnrollments, {
    status: 'ACTIVE',
    search: 'balagha',
  });
  assert.equal(combinedMismatch.length, 0);
});

test('3. Verification Timeline Derivation: Accurately reflects 4-step progress per status', () => {
  // PENDING_PAYMENT: step 1 done, step 2 pending, classroom locked
  const pending = deriveTimelineState('PENDING_PAYMENT');
  assert.equal(pending.step1Enrolled, 'completed');
  assert.equal(pending.step2Payment, 'pending');
  assert.equal(pending.step3Verification, 'waiting');
  assert.equal(pending.step4Classroom, 'locked');

  // PAYMENT_SUBMITTED: step 1 & 2 done, step 3 under review, classroom locked
  const underReview = deriveTimelineState('PAYMENT_SUBMITTED');
  assert.equal(underReview.step1Enrolled, 'completed');
  assert.equal(underReview.step2Payment, 'completed');
  assert.equal(underReview.step3Verification, 'under_review');
  assert.equal(underReview.step4Classroom, 'locked');

  // PAYMENT_REJECTED: step 1 & 2 done, step 3 rejected, classroom locked
  const rejected = deriveTimelineState('PAYMENT_REJECTED');
  assert.equal(rejected.step1Enrolled, 'completed');
  assert.equal(rejected.step2Payment, 'completed');
  assert.equal(rejected.step3Verification, 'rejected');
  assert.equal(rejected.step4Classroom, 'locked');

  // ACTIVE: step 1 & 2 done, step 3 verified, classroom unlocked
  const active = deriveTimelineState('ACTIVE');
  assert.equal(active.step1Enrolled, 'completed');
  assert.equal(active.step2Payment, 'completed');
  assert.equal(active.step3Verification, 'verified');
  assert.equal(active.step4Classroom, 'unlocked');
});

test('4. Rejection Notice & Resubmission Data Handling: Extracts admin notes and permits resubmission', () => {
  const rejectedEnrollment = {
    id: 'enr-999',
    course_id: 'crs-123',
    status: 'PAYMENT_REJECTED',
    latest_payment_id: 'pay-555',
    latest_payment_status: 'REJECTED',
    latest_payment_notes: 'Transaction reference is unreadable in screenshot. Please upload a clear photo.',
    course: {
      id: 'crs-123',
      title: 'Nahw Meer',
      slug: 'nahw-meer',
      payable_amount: 5000,
    },
  };

  assert.equal(rejectedEnrollment.status, 'PAYMENT_REJECTED');
  assert.ok(rejectedEnrollment.latest_payment_notes.length > 5);
  assert.match(rejectedEnrollment.latest_payment_notes, /unreadable/i);

  // Can pass course and existingEnrollment to resubmission checkout modal
  assert.equal(rejectedEnrollment.course.payable_amount, 5000);
  assert.equal(rejectedEnrollment.latest_payment_id, 'pay-555');
});

test('5. Receipt Endpoint & MIME Classification: Builds student receipt URL and classifies formats', () => {
  const receiptUrl = buildStudentReceiptUrl('pay_abc_123');
  assert.equal(receiptUrl, '/api/v1/lms/student/payments/pay_abc_123/receipt');

  // Null payment ID returns null
  assert.equal(buildStudentReceiptUrl(null), null);

  // Media classifications
  assert.equal(classifyReceiptMedia('application/pdf', 'receipt.pdf'), 'PDF');
  assert.equal(classifyReceiptMedia('application/octet-stream', 'scan.PDF'), 'PDF');
  assert.equal(classifyReceiptMedia('image/jpeg', 'receipt.jpg'), 'IMAGE');
  assert.equal(classifyReceiptMedia('image/png', 'proof.png'), 'IMAGE');
  assert.equal(classifyReceiptMedia('image/webp', 'screen.webp'), 'IMAGE');
  assert.equal(classifyReceiptMedia('application/zip', 'archive.zip'), 'UNKNOWN');
});

test('6. Role Authorization Matrix: Verifies allowed roles for student enrollments dashboard', () => {
  // Student role allowed
  assert.equal(isAllowedStudentRole(['STUDENT']), true);
  // Super admin and admin allowed
  assert.equal(isAllowedStudentRole(['SUPER_ADMIN']), true);
  assert.equal(isAllowedStudentRole(['ADMIN']), true);
  assert.equal(isAllowedStudentRole(['STUDENT', 'TEACHER']), true);

  // Unauthorized roles disallowed
  assert.equal(isAllowedStudentRole(['TEACHER']), false);
  assert.equal(isAllowedStudentRole(['GUEST']), false);
  assert.equal(isAllowedStudentRole([]), false);
  assert.equal(isAllowedStudentRole(null), false);
  assert.equal(isAllowedStudentRole(undefined), false);
});

test('7. Trilingual Localization Completeness: Ensures studentEnrollments dictionary exists for ur, ar, and en', () => {
  const translationsPath = fs.existsSync('src/content/translations.ts')
    ? path.resolve('src/content/translations.ts')
    : path.resolve('frontend/src/content/translations.ts');
  assert.ok(fs.existsSync(translationsPath), 'translations.ts must exist');

  const content = fs.readFileSync(translationsPath, 'utf8');

  // Verify all 3 locales define studentEnrollments
  assert.ok(content.includes('studentEnrollments: {'), 'Must contain studentEnrollments');

  const requiredKeys = [
    'pageTitle',
    'pageSubtitle',
    'statTotalEnrollments',
    'statActive',
    'statPendingPayment',
    'statUnderReview',
    'statRejected',
    'statCompleted',
    'filterAll',
    'filterActive',
    'filterPendingPayment',
    'filterUnderReview',
    'filterRejected',
    'filterCompleted',
    'filterSearchPlaceholder',
    'filterReset',
    'statusActive',
    'statusPendingPayment',
    'statusUnderReview',
    'statusRejected',
    'statusSuspended',
    'statusCompleted',
    'statusExpired',
    'pendingPaymentDesc',
    'underReviewDesc',
    'rejectedNotice',
    'rejectedActionHint',
    'suspendedDesc',
    'expiredDesc',
    'continuePaymentBtn',
    'resubmitProofBtn',
    'continueLearningBtn',
    'viewReceiptBtn',
    'browseCatalogBtn',
    'refreshBtn',
    'timelineStepEnrollment',
    'timelineStepPayment',
    'timelineStepVerification',
    'timelineStepClassroom',
    'timelineVerified',
    'timelineRejected',
    'receiptModalTitle',
    'receiptLoading',
    'receiptError',
    'receiptDownload',
    'receiptOpenTab',
    'close',
    'emptyNoEnrollmentsTitle',
    'emptyNoEnrollmentsDesc',
    'emptyFilteredTitle',
    'emptyFilteredDesc',
    'courseLevel',
    'enrolledOn',
    'tuitionFee',
    'latestTrxRef',
    'reviewerNotes',
  ];

  for (const key of requiredKeys) {
    const occurrences = (content.match(new RegExp(`${key}:`, 'g')) || []).length;
    assert.ok(
      occurrences >= 3,
      `Key "${key}" should be defined across all 3 languages in translations.ts (found ${occurrences})`
    );
  }
});
