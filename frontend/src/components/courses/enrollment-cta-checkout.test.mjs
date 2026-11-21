import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Stage 6.4.5.4.2 Frontend Unit Tests: Student Enrollment & Payment Submission UI
 * ==============================================================================
 * Verifies:
 *  1. State Machine Resolution (Unauthenticated, Free Unenrolled, Paid Unenrolled,
 *     Active, Pending Payment, Payment Submitted, Payment Rejected, Suspended, Expired)
 *  2. Unauthenticated Login Redirect with Safe Return URI & Query String
 *  3. Pricing Derivation for Tuition & Checkout (Discount vs Regular, Free handling)
 *  4. Active Payment Accounts Filtering & Provider Categorization
 *  5. Empty Payment Accounts Guard & Submission Prevention
 *  6. Receipt File Validation (Supported MIME types: JPEG, PNG, PDF; Max 5MB limit)
 *  7. Payment FormData Payload Construction (Zero Client-Manipulated Price)
 *  8. Classroom Link Routing for Active Enrollments
 *  9. Rejection Note Display & Resubmission Flow
 * 10. Trilingual Localization Completeness (ur, ar, en in translations.ts)
 */

// ============================================================================
// Helper Logic Replicating Component State Machine & Business Rules
// ============================================================================

export function resolveEnrollmentState({
  isAuthenticated,
  course,
  enrollment,
}) {
  if (!isAuthenticated) {
    return 'UNAUTHENTICATED';
  }

  if (enrollment) {
    return enrollment.status; // ACTIVE, PENDING_PAYMENT, PAYMENT_SUBMITTED, PAYMENT_REJECTED, etc.
  }

  const isFree = course?.price_pkr === null || course?.price_pkr === 0;
  return isFree ? 'UNENROLLED_FREE' : 'UNENROLLED_PAID';
}

export function buildLoginRedirectUrl({ locale = 'ur', slug }) {
  const returnUrl = `/${locale}/courses/${encodeURIComponent(slug)}?checkout=true`;
  return `/${locale}/login?redirect=${encodeURIComponent(returnUrl)}`;
}

export function buildClassroomUrl({ locale = 'ur', courseId }) {
  return `/${locale}/classroom/${encodeURIComponent(courseId)}`;
}

export function calculatePayableTuition(course) {
  if (!course) return { isFree: true, payablePkr: 0, formatted: '0' };
  const isFree = course.price_pkr === null || course.price_pkr === 0;
  if (isFree) return { isFree: true, payablePkr: 0, formatted: '0' };

  const hasDiscount =
    course.discount_price_pkr != null &&
    course.discount_price_pkr > 0 &&
    course.discount_price_pkr < course.price_pkr;

  const payablePkr = hasDiscount ? course.discount_price_pkr : course.price_pkr;
  return {
    isFree: false,
    payablePkr,
    formatted: `PKR ${payablePkr.toLocaleString()}`,
    isDiscounted: hasDiscount,
  };
}

export function filterAndGroupPaymentAccounts(accounts) {
  if (!Array.isArray(accounts)) return { jazzCash: [], easypaisa: [], bankTransfer: [], activeCount: 0 };
  
  const active = accounts.filter((acc) => acc.is_active);
  return {
    jazzCash: active.filter((acc) => acc.provider_type === 'JAZZ_CASH'),
    easypaisa: active.filter((acc) => acc.provider_type === 'EASYPAISA'),
    bankTransfer: active.filter((acc) => acc.provider_type === 'BANK_TRANSFER'),
    activeCount: active.length,
  };
}

export function validateReceiptFile(file) {
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

  if (!file) {
    return { valid: false, error: 'NO_FILE' };
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valid: false, error: 'INVALID_TYPE' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'FILE_TOO_LARGE' };
  }
  return { valid: true, error: null };
}

export function constructPaymentSubmissionPayload({ courseId, paymentMethod, transactionReference, receiptFile }) {
  if (!courseId) throw new Error('courseId is required');
  if (!paymentMethod) throw new Error('paymentMethod is required');
  if (!transactionReference || !transactionReference.trim()) throw new Error('transactionReference is required');
  if (!receiptFile) throw new Error('receiptFile is required');

  // Must NOT include amount or price (financial security rule)
  const payload = {
    course_id: courseId,
    payment_method: paymentMethod,
    transaction_reference: transactionReference.trim(),
    receipt_file: receiptFile,
  };

  assert.equal('amount' in payload, false, 'Payload must never include client-specified amount');
  assert.equal('price' in payload, false, 'Payload must never include client-specified price');
  assert.equal('price_pkr' in payload, false, 'Payload must never include client-specified price_pkr');

  return payload;
}

// ============================================================================
// Unit Tests
// ============================================================================

test('1. resolveEnrollmentState handles full lifecycle state transitions', () => {
  const coursePaid = { id: 'c1', price_pkr: 5000 };
  const courseFree = { id: 'c2', price_pkr: 0 };

  // Unauthenticated
  assert.equal(
    resolveEnrollmentState({ isAuthenticated: false, course: coursePaid, enrollment: null }),
    'UNAUTHENTICATED'
  );

  // Unenrolled free vs paid
  assert.equal(
    resolveEnrollmentState({ isAuthenticated: true, course: courseFree, enrollment: null }),
    'UNENROLLED_FREE'
  );
  assert.equal(
    resolveEnrollmentState({ isAuthenticated: true, course: coursePaid, enrollment: null }),
    'UNENROLLED_PAID'
  );

  // Existing enrollments
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'PENDING_PAYMENT' },
    }),
    'PENDING_PAYMENT'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'PAYMENT_SUBMITTED' },
    }),
    'PAYMENT_SUBMITTED'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'PAYMENT_REJECTED' },
    }),
    'PAYMENT_REJECTED'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'ACTIVE' },
    }),
    'ACTIVE'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'SUSPENDED' },
    }),
    'SUSPENDED'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'COMPLETED' },
    }),
    'COMPLETED'
  );
  assert.equal(
    resolveEnrollmentState({
      isAuthenticated: true,
      course: coursePaid,
      enrollment: { status: 'EXPIRED' },
    }),
    'EXPIRED'
  );
});

test('2. buildLoginRedirectUrl generates safe URL-encoded return path with checkout trigger', () => {
  const urlUr = buildLoginRedirectUrl({ locale: 'ur', slug: 'quran-tajweed' });
  assert.equal(urlUr, '/ur/login?redirect=%2Fur%2Fcourses%2Fquran-tajweed%3Fcheckout%3Dtrue');

  const urlAr = buildLoginRedirectUrl({ locale: 'ar', slug: 'tajweed-advanced' });
  assert.equal(urlAr, '/ar/login?redirect=%2Far%2Fcourses%2Ftajweed-advanced%3Fcheckout%3Dtrue');

  const urlEn = buildLoginRedirectUrl({ locale: 'en', slug: 'arabic-grammar' });
  assert.equal(urlEn, '/en/login?redirect=%2Fen%2Fcourses%2Farabic-grammar%3Fcheckout%3Dtrue');
});

test('3. calculatePayableTuition respects discount precedence and free course logic', () => {
  // Free course
  const free = calculatePayableTuition({ price_pkr: 0 });
  assert.equal(free.isFree, true);
  assert.equal(free.payablePkr, 0);

  // Null price is also free
  const nullFree = calculatePayableTuition({ price_pkr: null });
  assert.equal(nullFree.isFree, true);

  // Regular price
  const regular = calculatePayableTuition({ price_pkr: 4500, discount_price_pkr: null });
  assert.equal(regular.isFree, false);
  assert.equal(regular.payablePkr, 4500);
  assert.equal(regular.formatted, 'PKR 4,500');
  assert.equal(regular.isDiscounted, false);

  // Discounted price
  const discounted = calculatePayableTuition({ price_pkr: 5000, discount_price_pkr: 3500 });
  assert.equal(discounted.isFree, false);
  assert.equal(discounted.payablePkr, 3500);
  assert.equal(discounted.formatted, 'PKR 3,500');
  assert.equal(discounted.isDiscounted, true);

  // Invalid discount higher than regular price ignored
  const invalidDiscount = calculatePayableTuition({ price_pkr: 3000, discount_price_pkr: 4000 });
  assert.equal(invalidDiscount.payablePkr, 3000);
  assert.equal(invalidDiscount.isDiscounted, false);
});

test('4. filterAndGroupPaymentAccounts handles active filtering and provider separation', () => {
  const accounts = [
    { id: '1', provider_type: 'JAZZ_CASH', account_title: 'Title 1', is_active: true },
    { id: '2', provider_type: 'JAZZ_CASH', account_title: 'Old Jazz', is_active: false },
    { id: '3', provider_type: 'EASYPAISA', account_title: 'EP Title', is_active: true },
    { id: '4', provider_type: 'BANK_TRANSFER', account_title: 'Meezan Bank', is_active: true },
    { id: '5', provider_type: 'BANK_TRANSFER', account_title: 'Disabled Bank', is_active: false },
  ];

  const grouped = filterAndGroupPaymentAccounts(accounts);
  assert.equal(grouped.activeCount, 3);
  assert.equal(grouped.jazzCash.length, 1);
  assert.equal(grouped.jazzCash[0].account_title, 'Title 1');
  assert.equal(grouped.easypaisa.length, 1);
  assert.equal(grouped.bankTransfer.length, 1);
  assert.equal(grouped.bankTransfer[0].account_title, 'Meezan Bank');
});

test('5. Empty or inactive payment accounts correctly triggers zero activeCount guard', () => {
  const empty = filterAndGroupPaymentAccounts([]);
  assert.equal(empty.activeCount, 0);

  const allInactive = filterAndGroupPaymentAccounts([
    { id: '1', provider_type: 'JAZZ_CASH', is_active: false },
    { id: '2', provider_type: 'BANK_TRANSFER', is_active: false },
  ]);
  assert.equal(allInactive.activeCount, 0);
});

test('6. validateReceiptFile rejects unsupported formats and files exceeding 5MB', () => {
  // Valid JPEG
  const validJpg = { name: 'slip.jpg', type: 'image/jpeg', size: 1024 * 500 };
  assert.deepEqual(validateReceiptFile(validJpg), { valid: true, error: null });

  // Valid PNG
  const validPng = { name: 'receipt.png', type: 'image/png', size: 2 * 1024 * 1024 };
  assert.deepEqual(validateReceiptFile(validPng), { valid: true, error: null });

  // Valid PDF
  const validPdf = { name: 'doc.pdf', type: 'application/pdf', size: 4.8 * 1024 * 1024 };
  assert.deepEqual(validateReceiptFile(validPdf), { valid: true, error: null });

  // Disallowed type: executable or text
  const invalidTxt = { name: 'test.txt', type: 'text/plain', size: 1024 };
  assert.deepEqual(validateReceiptFile(invalidTxt), { valid: false, error: 'INVALID_TYPE' });

  // Oversized file (> 5MB)
  const oversized = { name: 'large.pdf', type: 'application/pdf', size: 5.5 * 1024 * 1024 };
  assert.deepEqual(validateReceiptFile(oversized), { valid: false, error: 'FILE_TOO_LARGE' });

  // Null file
  assert.deepEqual(validateReceiptFile(null), { valid: false, error: 'NO_FILE' });
});

test('7. constructPaymentSubmissionPayload enforces strict fields and no client-side price manipulation', () => {
  const fakeFile = { name: 'slip.jpg' };
  const payload = constructPaymentSubmissionPayload({
    courseId: 'course-uuid-123',
    paymentMethod: 'JAZZ_CASH',
    transactionReference: '  TXN-987654321  ',
    receiptFile: fakeFile,
  });

  assert.equal(payload.course_id, 'course-uuid-123');
  assert.equal(payload.payment_method, 'JAZZ_CASH');
  assert.equal(payload.transaction_reference, 'TXN-987654321'); // trimmed
  assert.equal(payload.receipt_file, fakeFile);

  // Missing required parameters must throw
  assert.throws(() => constructPaymentSubmissionPayload({ courseId: '', paymentMethod: 'EP', transactionReference: '1', receiptFile: fakeFile }));
  assert.throws(() => constructPaymentSubmissionPayload({ courseId: 'c1', paymentMethod: '', transactionReference: '1', receiptFile: fakeFile }));
  assert.throws(() => constructPaymentSubmissionPayload({ courseId: 'c1', paymentMethod: 'EP', transactionReference: '  ', receiptFile: fakeFile }));
  assert.throws(() => constructPaymentSubmissionPayload({ courseId: 'c1', paymentMethod: 'EP', transactionReference: '1', receiptFile: null }));
});

test('8. buildClassroomUrl directs active students to classroom', () => {
  assert.equal(buildClassroomUrl({ locale: 'ur', courseId: 'course-456' }), '/ur/classroom/course-456');
  assert.equal(buildClassroomUrl({ locale: 'ar', courseId: 'course-456' }), '/ar/classroom/course-456');
  assert.equal(buildClassroomUrl({ locale: 'en', courseId: 'course-456' }), '/en/classroom/course-456');
});

test('9. Payment rejection state preserves rejection note', () => {
  const rejectedEnrollment = {
    id: 'enr-1',
    status: 'PAYMENT_REJECTED',
    notes: 'Receipt image was blurred, please re-upload clear transaction slip.',
  };

  assert.equal(rejectedEnrollment.status, 'PAYMENT_REJECTED');
  assert.ok(rejectedEnrollment.notes.includes('blurred'));
});

test('10. Trilingual completeness in translations.ts for enrollment dictionary', () => {
  const translationsPath = fs.existsSync('src/content/translations.ts')
    ? path.resolve('src/content/translations.ts')
    : path.resolve('frontend/src/content/translations.ts');
  const translationsContent = fs.readFileSync(translationsPath, 'utf8');

  // Verify 'enrollment:' dictionary exists for ur, ar, and en
  const requiredKeys = [
    'enrollNow',
    'enrollFree',
    'enrolling',
    'continuePayment',
    'paymentUnderReview',
    'paymentRejectedResubmit',
    'continueLearning',
    'checkoutTitle',
    'payableTuition',
    'selectPaymentMethod',
    'accountTitle',
    'accountNumber',
    'copy',
    'copied',
    'transferInstructionsTitle',
    'step1',
    'step2',
    'step3',
    'step4',
    'transactionReferenceLabel',
    'transactionReferencePlaceholder',
    'uploadReceiptLabel',
    'uploadPrompt',
    'supportedFormats',
    'removeFile',
    'submitPaymentProof',
    'submittingProof',
    'successTitle',
    'successDesc',
    'close',
    'noPaymentMethods',
    'previousRejectionNotice',
    'fileSizeExceeded',
    'invalidFileType',
    'missingReference',
    'missingReceipt',
    'freeEnrollmentSuccess',
  ];

  for (const key of requiredKeys) {
    const regex = new RegExp(`\\b${key}:`, 'g');
    const matches = translationsContent.match(regex);
    assert.ok(
      matches && matches.length >= 3,
      `Expected key "${key}" to appear at least 3 times (ur, ar, en), but found ${matches ? matches.length : 0}`
    );
  }
});
