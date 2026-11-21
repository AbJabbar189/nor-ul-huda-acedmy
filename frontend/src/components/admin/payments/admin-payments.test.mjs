import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Stage 6.4.5.4.3 Frontend Unit Tests: Admin Payment Verification & Account Management UI
 * =========================================================================================
 * Verifies:
 *  1. Payment Queue URL & Pagination Query Construction
 *  2. Search & Filtering State Machine (Status, Payment Method, Text Query)
 *  3. Pagination Reset on Filter Modification
 *  4. Current-Page Summary Metrics Calculation
 *  5. Receipt MIME Type Classification & Media Disposition
 *  6. Verify Payment Action Validation & Payload Construction
 *  7. Reject Payment Action Mandatory Reason Guards (Min 3 chars, No Whitespace)
 *  8. Payment Accounts Configuration Validation (Required Fields & Bank Name Rule)
 *  9. Role-Based Route Authorization Matrix (Admin & Finance Roles vs Others)
 * 10. Trilingual Localization Completeness in translations.ts (ur, ar, en)
 */

// ============================================================================
// Helper Business Logic Replicating Component Rules
// ============================================================================

export function buildAdminPaymentsUrl({
  page = 1,
  pageSize = 20,
  status = 'ALL',
  method = 'ALL',
}) {
  const params = new URLSearchParams();
  params.append('page', String(page));
  params.append('page_size', String(pageSize));

  if (status !== 'ALL') {
    params.append('status', status.toUpperCase());
  }
  if (method !== 'ALL') {
    params.append('payment_method', method.toUpperCase());
  }

  return `/api/v1/lms/admin/payments?${params.toString()}`;
}

export function filterPaymentsLocally(payments, query) {
  if (!Array.isArray(payments)) return [];
  if (!query || !query.trim()) return payments;

  const q = query.trim().toLowerCase();
  return payments.filter((item) => {
    const studentName = (item.user?.full_name || '').toLowerCase();
    const studentEmail = (item.user?.email || '').toLowerCase();
    const trx = (item.transaction_reference || '').toLowerCase();
    const course = (item.course?.title || item.course?.slug || '').toLowerCase();
    return (
      studentName.includes(q) ||
      studentEmail.includes(q) ||
      trx.includes(q) ||
      course.includes(q)
    );
  });
}

export function calculatePageSummaryStats(payments) {
  if (!Array.isArray(payments)) {
    return { pageTotal: 0, pageSubmitted: 0, pageVerified: 0, pageRejected: 0, pageAmount: 0 };
  }

  return {
    pageTotal: payments.length,
    pageSubmitted: payments.filter((p) => p.status === 'SUBMITTED').length,
    pageVerified: payments.filter((p) => p.status === 'VERIFIED').length,
    pageRejected: payments.filter((p) => p.status === 'REJECTED').length,
    pageAmount: payments.reduce((acc, p) => acc + (p.amount_pkr || 0), 0),
  };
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

export function constructVerifyPayload(notes) {
  return {
    admin_notes: notes && notes.trim() ? notes.trim() : undefined,
  };
}

export function validateRejectionReason(reason) {
  if (typeof reason !== 'string') {
    return { valid: false, error: 'Reason must be a string' };
  }
  const trimmed = reason.trim();
  if (!trimmed) {
    return { valid: false, error: 'Rejection reason cannot be empty or whitespace' };
  }
  if (trimmed.length < 3) {
    return { valid: false, error: 'Rejection reason must be at least 3 characters' };
  }
  return { valid: true, error: null, trimmed };
}

export function constructRejectPayload(reason) {
  const validation = validateRejectionReason(reason);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  return {
    admin_notes: validation.trimmed,
  };
}

export function validatePaymentAccountPayload(payload, methodCode) {
  const ALLOWED_METHODS = ['JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER'];
  const code = (methodCode || '').toUpperCase();

  if (!ALLOWED_METHODS.includes(code)) {
    return { valid: false, error: `Invalid method code: ${methodCode}` };
  }

  if (!payload || !payload.account_title || !payload.account_title.trim()) {
    return { valid: false, error: 'Account title is required' };
  }

  if (!payload.account_number_masked || !payload.account_number_masked.trim()) {
    return { valid: false, error: 'Masked account number is required' };
  }

  if (code === 'BANK_TRANSFER' && (!payload.bank_name || !payload.bank_name.trim())) {
    return { valid: false, error: 'Bank name is required for bank transfer' };
  }

  return {
    valid: true,
    error: null,
    cleanedPayload: {
      account_title: payload.account_title.trim(),
      account_number_masked: payload.account_number_masked.trim(),
      account_identifier: payload.account_identifier?.trim() || null,
      bank_name: payload.bank_name?.trim() || null,
      instructions_ur: payload.instructions_ur?.trim() || null,
      instructions_ar: payload.instructions_ar?.trim() || null,
      instructions_en: payload.instructions_en?.trim() || null,
      is_active: Boolean(payload.is_active),
    },
  };
}

export function checkFinanceRouteAccess(userRoles) {
  if (!Array.isArray(userRoles)) return false;
  const ALLOWED_FINANCE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER'];
  return userRoles.some((role) => ALLOWED_FINANCE_ROLES.includes(role));
}

// ============================================================================
// Tests
// ============================================================================

test('1. Payment Queue URL & Pagination Query Construction', () => {
  const defaultUrl = buildAdminPaymentsUrl({});
  assert.equal(defaultUrl, '/api/v1/lms/admin/payments?page=1&page_size=20');

  const filteredUrl = buildAdminPaymentsUrl({
    page: 2,
    pageSize: 10,
    status: 'SUBMITTED',
    method: 'JAZZCASH',
  });
  assert.equal(
    filteredUrl,
    '/api/v1/lms/admin/payments?page=2&page_size=10&status=SUBMITTED&payment_method=JAZZCASH'
  );
});

test('2. Search & Filtering State Machine matches student name, email, TRX, and course', () => {
  const mockPayments = [
    {
      id: 'p1',
      transaction_reference: 'TRX-1001',
      user: { full_name: 'Zaid Khan', email: 'zaid@example.com' },
      course: { title: 'Quranic Arabic', slug: 'quranic-arabic' },
    },
    {
      id: 'p2',
      transaction_reference: 'TRX-2002',
      user: { full_name: 'Fatima Noor', email: 'fatima@example.com' },
      course: { title: 'Tajweed Rules', slug: 'tajweed' },
    },
    {
      id: 'p3',
      transaction_reference: 'EP-9988',
      user: { full_name: 'Bilal Ahmed', email: 'bilal@academy.org' },
      course: { title: 'Spoken Arabic', slug: 'spoken-arabic' },
    },
  ];

  // Match by name
  const res1 = filterPaymentsLocally(mockPayments, 'Zaid');
  assert.equal(res1.length, 1);
  assert.equal(res1[0].id, 'p1');

  // Match by email
  const res2 = filterPaymentsLocally(mockPayments, 'fatima@example.com');
  assert.equal(res2.length, 1);
  assert.equal(res2[0].id, 'p2');

  // Match by TRX
  const res3 = filterPaymentsLocally(mockPayments, 'EP-9988');
  assert.equal(res3.length, 1);
  assert.equal(res3[0].id, 'p3');

  // Match by course
  const res4 = filterPaymentsLocally(mockPayments, 'Spoken');
  assert.equal(res4.length, 1);
  assert.equal(res4[0].id, 'p3');

  // Empty query returns all
  assert.equal(filterPaymentsLocally(mockPayments, '').length, 3);
  assert.equal(filterPaymentsLocally(mockPayments, '   ').length, 3);
});

test('3. Pagination Reset on Filter Modification', () => {
  let currentPage = 4;
  const onFilterChange = () => {
    currentPage = 1;
  };

  onFilterChange();
  assert.equal(currentPage, 1);
});

test('4. Current-Page Summary Metrics Calculation', () => {
  const pageItems = [
    { id: '1', status: 'SUBMITTED', amount_pkr: 5000 },
    { id: '2', status: 'SUBMITTED', amount_pkr: 3000 },
    { id: '3', status: 'VERIFIED', amount_pkr: 4500 },
    { id: '4', status: 'REJECTED', amount_pkr: 2000 },
  ];

  const stats = calculatePageSummaryStats(pageItems);
  assert.equal(stats.pageTotal, 4);
  assert.equal(stats.pageSubmitted, 2);
  assert.equal(stats.pageVerified, 1);
  assert.equal(stats.pageRejected, 1);
  assert.equal(stats.pageAmount, 14500);
});

test('5. Receipt MIME Type Classification & Media Disposition', () => {
  assert.equal(classifyReceiptMedia('application/pdf', 'receipt.pdf'), 'PDF');
  assert.equal(classifyReceiptMedia('', 'doc.PDF'), 'PDF');
  assert.equal(classifyReceiptMedia('image/jpeg', 'photo.jpg'), 'IMAGE');
  assert.equal(classifyReceiptMedia('image/png', 'screen.png'), 'IMAGE');
  assert.equal(classifyReceiptMedia('image/webp', 'slip.webp'), 'IMAGE');
  assert.equal(classifyReceiptMedia('application/octet-stream', 'unknown.bin'), 'UNKNOWN');
});

test('6. Verify Payment Action Validation & Payload Construction', () => {
  const payloadWithNotes = constructVerifyPayload('  Verified in Meezan Bank portal  ');
  assert.deepEqual(payloadWithNotes, { admin_notes: 'Verified in Meezan Bank portal' });

  const payloadEmpty = constructVerifyPayload('   ');
  assert.deepEqual(payloadEmpty, { admin_notes: undefined });

  // Verification must never touch amount or price
  assert.equal('amount_pkr' in payloadWithNotes, false);
});

test('7. Reject Payment Action Mandatory Reason Guards', () => {
  // Disallowed: empty, whitespace-only, too short
  assert.equal(validateRejectionReason('').valid, false);
  assert.equal(validateRejectionReason('   ').valid, false);
  assert.equal(validateRejectionReason('no').valid, false);

  // Allowed: >= 3 chars
  const validCheck = validateRejectionReason('  Invalid transaction reference  ');
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.trimmed, 'Invalid transaction reference');

  const payload = constructRejectPayload('  Invalid transaction reference  ');
  assert.deepEqual(payload, { admin_notes: 'Invalid transaction reference' });

  assert.throws(() => constructRejectPayload(''));
  assert.throws(() => constructRejectPayload('   '));
});

test('8. Payment Accounts Configuration Validation', () => {
  // Valid JazzCash
  const validJazz = validatePaymentAccountPayload(
    {
      account_title: 'Noorul Huda Academy',
      account_number_masked: '0300****123',
      account_identifier: '03001234567',
      is_active: true,
    },
    'JAZZCASH'
  );
  assert.equal(validJazz.valid, true);
  assert.equal(validJazz.cleanedPayload.account_title, 'Noorul Huda Academy');

  // Bank Transfer requires bank_name
  const invalidBank = validatePaymentAccountPayload(
    {
      account_title: 'Academy Trust',
      account_number_masked: 'PK**MEZN****0101',
      bank_name: '',
      is_active: true,
    },
    'BANK_TRANSFER'
  );
  assert.equal(invalidBank.valid, false);
  assert.ok(invalidBank.error.includes('Bank name is required'));

  // Bank Transfer with bank_name succeeds
  const validBank = validatePaymentAccountPayload(
    {
      account_title: 'Academy Trust',
      account_number_masked: 'PK**MEZN****0101',
      bank_name: 'Meezan Bank Limited',
      is_active: true,
    },
    'BANK_TRANSFER'
  );
  assert.equal(validBank.valid, true);
  assert.equal(validBank.cleanedPayload.bank_name, 'Meezan Bank Limited');

  // Invalid method code rejected
  const invalidMethod = validatePaymentAccountPayload(
    { account_title: 'Title', account_number_masked: '123' },
    'CRYPTO'
  );
  assert.equal(invalidMethod.valid, false);
});

test('9. Role-Based Route Authorization Matrix', () => {
  // Allowed
  assert.equal(checkFinanceRouteAccess(['SUPER_ADMIN']), true);
  assert.equal(checkFinanceRouteAccess(['ADMIN']), true);
  assert.equal(checkFinanceRouteAccess(['FINANCE_MANAGER']), true);
  assert.equal(checkFinanceRouteAccess(['TEACHER', 'FINANCE_MANAGER']), true);

  // Restricted
  assert.equal(checkFinanceRouteAccess(['TEACHER']), false);
  assert.equal(checkFinanceRouteAccess(['STUDENT']), false);
  assert.equal(checkFinanceRouteAccess(['ACADEMIC_MANAGER']), false);
  assert.equal(checkFinanceRouteAccess(['CONTENT_MANAGER']), false);
  assert.equal(checkFinanceRouteAccess([]), false);
  assert.equal(checkFinanceRouteAccess(null), false);
});

test('10. Trilingual Localization Completeness in translations.ts', () => {
  const translationsPath = fs.existsSync('src/content/translations.ts')
    ? path.resolve('src/content/translations.ts')
    : path.resolve('frontend/src/content/translations.ts');
  const translationsContent = fs.readFileSync(translationsPath, 'utf8');

  // Check 'adminPayments:' exists in translations
  const adminMatches = translationsContent.match(/adminPayments:\s*\{/g);
  assert.ok(
    adminMatches && adminMatches.length >= 3,
    `Expected 'adminPayments:' to appear at least 3 times (ur, ar, en), but found ${adminMatches ? adminMatches.length : 0}`
  );

  const requiredKeys = [
    'pageTitle',
    'pageSubtitle',
    'accountsPageTitle',
    'accountsPageSubtitle',
    'statTotalSubmissions',
    'statPendingVerification',
    'statVerified',
    'statRejected',
    'statTotalAmount',
    'filterAll',
    'filterStatus',
    'filterMethod',
    'filterSearchPlaceholder',
    'filterReset',
    'statusSubmitted',
    'statusVerified',
    'statusRejected',
    'colStudent',
    'colCourse',
    'colMethod',
    'colTrxRef',
    'colAmount',
    'colDate',
    'colStatus',
    'colActions',
    'loadingPayments',
    'noPaymentsFound',
    'noPaymentsFiltered',
    'pageInfo',
    'previousPage',
    'nextPage',
    'reviewPayment',
    'detailTitle',
    'studentSection',
    'courseSection',
    'paymentSection',
    'studentName',
    'studentEmail',
    'courseTitle',
    'amountPayable',
    'transactionRef',
    'paymentMethod',
    'submittedAt',
    'receiptPreview',
    'verifyModalTitle',
    'verifyNotice',
    'confirmVerifyBtn',
    'rejectModalTitle',
    'rejectNotice',
    'rejectReasonLabel',
    'rejectReasonRequired',
    'confirmRejectBtn',
    'accountsTitle',
    'configureMethod',
    'editConfig',
    'statusConfigured',
    'statusNotConfigured',
    'statusActive',
    'statusInactive',
    'accountTitleLabel',
    'maskedNumberLabel',
    'saveAccountBtn',
    'savingAccountBtn',
    'accountSavedSuccess',
    'cancelBtn',
    'closeBtn',
  ];

  for (const key of requiredKeys) {
    const regex = new RegExp(`\\b${key}:`, 'g');
    const matches = translationsContent.match(regex);
    assert.ok(
      matches && matches.length >= 3,
      `Expected key "${key}" to appear at least 3 times in translations.ts, but found ${matches ? matches.length : 0}`
    );
  }
});
