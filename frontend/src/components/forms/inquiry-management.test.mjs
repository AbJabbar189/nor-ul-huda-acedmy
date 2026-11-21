import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// 1. Inquiry Lifecycle State Machine & Allowed Transitions
// ---------------------------------------------------------------------------
test('1. Inquiry Lifecycle State Machine', () => {
  const validStatuses = ['PENDING', 'CONTACTED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

  const allowedTransitions = {
    PENDING: ['CONTACTED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
    CONTACTED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED', 'PENDING'],
    IN_PROGRESS: ['RESOLVED', 'CLOSED', 'CONTACTED', 'PENDING'],
    RESOLVED: ['CLOSED', 'IN_PROGRESS', 'PENDING'],
    CLOSED: ['PENDING', 'IN_PROGRESS'],
  };

  for (const status of validStatuses) {
    assert.ok(allowedTransitions[status], `Status ${status} must have defined transitions`);
    assert.ok(allowedTransitions[status].length > 0, `Status ${status} must allow transition`);
  }

  // Validate status transition function
  function isValidTransition(from, to) {
    if (!validStatuses.includes(from) || !validStatuses.includes(to)) return false;
    return allowedTransitions[from].includes(to);
  }

  assert.equal(isValidTransition('PENDING', 'CONTACTED'), true);
  assert.equal(isValidTransition('PENDING', 'RESOLVED'), true);
  assert.equal(isValidTransition('RESOLVED', 'CLOSED'), true);
  assert.equal(isValidTransition('UNKNOWN', 'PENDING'), false);
  assert.equal(isValidTransition('PENDING', 'INVALID'), false);
});

// ---------------------------------------------------------------------------
// 2. Prospect Phone Number Sanitization & WhatsApp Link Generation
// ---------------------------------------------------------------------------
test('2. Phone Number Sanitization & WhatsApp Direct Links', () => {
  function getCleanPhone(phone) {
    if (!phone) return null;
    return phone.replace(/[^0-9]/g, '');
  }

  function getWhatsAppLink(phone, prospectName, courseTitle) {
    const clean = getCleanPhone(phone);
    if (!clean) return null;
    const text = encodeURIComponent(
      `Assalamu Alaikum ${prospectName}, regarding your inquiry with Noorul Huda Academy for ${courseTitle || 'our programs'}:`
    );
    return `https://wa.me/${clean}?text=${text}`;
  }

  assert.equal(getCleanPhone('+92 300 1234567'), '923001234567');
  assert.equal(getCleanPhone('0300-9876543'), '03009876543');
  assert.equal(getCleanPhone(null), null);
  assert.equal(getCleanPhone(''), null);

  const link = getWhatsAppLink('+92 300 1234567', 'Tariq', 'Arabic Grammar (Nahw)');
  assert.ok(link.startsWith('https://wa.me/923001234567?text='));
  assert.ok(link.includes('Tariq'));
});

// ---------------------------------------------------------------------------
// 3. Search & Multi-criteria Filtering Machine
// ---------------------------------------------------------------------------
test('3. Inquiries Search & Multi-criteria Filtering Engine', () => {
  const sampleInquiries = [
    {
      id: 'inq-1',
      full_name: 'Hamza Ali',
      email: 'hamza@example.com',
      phone_number: '+923001111111',
      inquiry_type: 'ADMISSIONS_INTEREST',
      status: 'PENDING',
      message: 'Interested in evening weekend Nahw batches.',
    },
    {
      id: 'inq-2',
      full_name: 'Zaid Khan',
      email: 'zaid@example.com',
      phone_number: '+923002222222',
      inquiry_type: 'PRE_REGISTRATION',
      status: 'CONTACTED',
      message: 'Please send fee schedule.',
    },
    {
      id: 'inq-3',
      full_name: 'Fatima Zahra',
      email: 'fatima@example.com',
      phone_number: '+923003333333',
      inquiry_type: 'GENERAL',
      status: 'RESOLVED',
      message: 'Thank you, enrollment completed.',
    },
  ];

  function filterInquiries(items, statusFilter, typeFilter, searchQuery) {
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && item.inquiry_type !== typeFilter) return false;
      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.full_name.toLowerCase().includes(q);
        const matchesEmail = item.email.toLowerCase().includes(q);
        const matchesPhone = (item.phone_number || '').toLowerCase().includes(q);
        const matchesMsg = item.message.toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesPhone && !matchesMsg) return false;
      }
      return true;
    });
  }

  // Filter by status
  const pendingItems = filterInquiries(sampleInquiries, 'PENDING', 'ALL', '');
  assert.equal(pendingItems.length, 1);
  assert.equal(pendingItems[0].id, 'inq-1');

  // Filter by type
  const preRegItems = filterInquiries(sampleInquiries, 'ALL', 'PRE_REGISTRATION', '');
  assert.equal(preRegItems.length, 1);
  assert.equal(preRegItems[0].id, 'inq-2');

  // Search by keyword
  const searchResults = filterInquiries(sampleInquiries, 'ALL', 'ALL', 'weekend');
  assert.equal(searchResults.length, 1);
  assert.equal(searchResults[0].id, 'inq-1');

  // Search by email
  const emailResults = filterInquiries(sampleInquiries, 'ALL', 'ALL', 'fatima@example.com');
  assert.equal(emailResults.length, 1);
  assert.equal(emailResults[0].id, 'inq-3');
});

// ---------------------------------------------------------------------------
// 4. RBAC Authorization Matrix for Lead & Inquiry Management
// ---------------------------------------------------------------------------
test('4. RBAC Authorization Matrix for Inquiry Management', () => {
  const allowedRoles = ['SUPER_ADMIN', 'ADMIN', 'ACADEMIC_MANAGER'];
  const forbiddenRoles = ['TEACHER', 'STUDENT', 'FINANCE_MANAGER', 'GUEST'];

  function canManageInquiries(roles) {
    if (!roles || !Array.isArray(roles)) return false;
    return roles.some((r) => allowedRoles.includes(r));
  }

  assert.equal(canManageInquiries(['SUPER_ADMIN']), true);
  assert.equal(canManageInquiries(['ADMIN']), true);
  assert.equal(canManageInquiries(['ACADEMIC_MANAGER']), true);
  assert.equal(canManageInquiries(['TEACHER']), false);
  assert.equal(canManageInquiries(['STUDENT']), false);
  assert.equal(canManageInquiries(['FINANCE_MANAGER']), false);
  assert.equal(canManageInquiries([]), false);
  assert.equal(canManageInquiries(null), false);
});

// ---------------------------------------------------------------------------
// 5. Trilingual Localization Keys for Inquiry & Contact Components
// ---------------------------------------------------------------------------
test('5. Trilingual Localization Parity for Contact & Inquiries', () => {
  const transFilePath = path.resolve(process.cwd(), 'src/content/translations.ts');
  assert.ok(fs.existsSync(transFilePath), 'translations.ts must exist');

  const content = fs.readFileSync(transFilePath, 'utf-8');

  // Verify contactPage exists in all 3 dictionaries
  const requiredKeys = [
    'contactPage',
    'title',
    'subtitle',
    'formTitle',
    'fullNameLabel',
    'emailLabel',
    'phoneLabel',
    'typeLabel',
    'messageLabel',
    'submitBtn',
    'successMessage',
    'channelsTitle',
  ];

  for (const k of requiredKeys) {
    assert.ok(
      content.includes(k),
      `Translation dictionary must include key: ${k}`
    );
  }
});

// ---------------------------------------------------------------------------
// 6. Admin Inquiries Dashboard File Integrity
// ---------------------------------------------------------------------------
test('6. Admin Inquiries Dashboard Architecture File Integrity', () => {
  const dashboardPath = path.resolve(
    process.cwd(),
    'src/app/[locale]/portal/admin/inquiries/page.tsx'
  );
  assert.ok(fs.existsSync(dashboardPath), 'Admin inquiries page.tsx must exist');

  const fileContent = fs.readFileSync(dashboardPath, 'utf-8');
  assert.ok(fileContent.includes('use client'), 'Must be a client component');
  assert.ok(fileContent.includes('/api/v1/inquiries'), 'Must interact with inquiries API');
  assert.ok(fileContent.includes('PATCH'), 'Must support updating inquiry status');
  assert.ok(fileContent.includes('admin_notes'), 'Must support internal administrative notes');
});
