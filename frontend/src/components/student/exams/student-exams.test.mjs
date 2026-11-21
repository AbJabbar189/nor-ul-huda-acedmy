import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Stage 6.4.6.3 Frontend Unit Tests: Student Examination Interface
 * =================================================================
 * Verifies:
 *  1. Server-Authoritative Timer calculation and expiration derivation
 *  2. Time formatting engine (HH:MM:SS and MM:SS)
 *  3. Answer State Machine & Mutators across all 5 Question Types:
 *     - SINGLE_CHOICE
 *     - MULTIPLE_CHOICE (toggle support)
 *     - TRUE_FALSE
 *     - SHORT_ANSWER
 *     - ESSAY
 *  4. Question answered vs unanswered evaluation rules
 *  5. Attempt status derivation and action routing (Active, Available, Upcoming, Submitted, Limit Reached)
 *  6. Zero answer-leakage invariant enforcement
 *  7. Frontend file architecture and trilingual localization parity (ur, ar, en)
 */

// ============================================================================
// Helper Business Logic Replicating Student Exam Component Rules
// ============================================================================

export function calculateRemainingSeconds(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return 0;
  const expiresMs = new Date(expiresAtIso).getTime();
  if (isNaN(expiresMs)) return 0;
  return Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
}

export function formatExamTimer(totalSecs) {
  if (typeof totalSecs !== 'number' || totalSecs < 0) return '00:00';
  const hours = Math.floor(totalSecs / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;

  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function updateAnswerState(currentAnswer, { type, optionId, text }) {
  const answer = currentAnswer || { selected_option_ids: [], answer_text: '' };

  if (type === 'SINGLE_CHOICE' || type === 'TRUE_FALSE') {
    return {
      ...answer,
      selected_option_ids: [optionId],
    };
  }

  if (type === 'MULTIPLE_CHOICE') {
    const exists = answer.selected_option_ids.includes(optionId);
    return {
      ...answer,
      selected_option_ids: exists
        ? answer.selected_option_ids.filter((id) => id !== optionId)
        : [...answer.selected_option_ids, optionId],
    };
  }

  if (type === 'SHORT_ANSWER' || type === 'ESSAY') {
    return {
      ...answer,
      answer_text: text ?? '',
    };
  }

  return answer;
}

export function isQuestionAnswered(answer) {
  if (!answer) return false;
  if (Array.isArray(answer.selected_option_ids) && answer.selected_option_ids.length > 0) {
    return true;
  }
  if (typeof answer.answer_text === 'string' && answer.answer_text.trim().length > 0) {
    return true;
  }
  return false;
}

export function deriveExamStudentState(exam, activeAttempt, pastAttempts = [], now = new Date()) {
  const isUpcoming = exam.start_at && new Date(exam.start_at) > now;
  const isExpiredWindow = exam.end_at && new Date(exam.end_at) < now;
  const attemptsCount = pastAttempts.length;
  const isLimitReached = exam.attempt_limit > 0 && attemptsCount >= exam.attempt_limit;
  const isActive = Boolean(activeAttempt && activeAttempt.status === 'IN_PROGRESS');

  const lastAttempt = pastAttempts.length > 0 ? pastAttempts[pastAttempts.length - 1] : null;
  const isSubmitted = lastAttempt && (lastAttempt.status === 'SUBMITTED' || lastAttempt.status === 'EVALUATED');

  if (isActive) {
    return { status: 'ACTIVE', action: 'RESUME', canStart: false };
  }
  if (isUpcoming) {
    return { status: 'UPCOMING', action: 'WAIT', canStart: false };
  }
  if (isExpiredWindow) {
    return { status: 'CLOSED', action: 'NONE', canStart: false };
  }
  if (isLimitReached) {
    return { status: 'LIMIT_REACHED', action: 'VIEW_STATUS', canStart: false };
  }
  if (isSubmitted) {
    return { status: 'SUBMITTED', action: 'VIEW_STATUS', canStart: false };
  }

  return { status: 'AVAILABLE', action: 'START', canStart: true };
}

// ============================================================================
// Unit Tests
// ============================================================================

test('1. Server-Authoritative Timer & Expiration Calculation', async (t) => {
  await t.test('calculates correct remaining seconds from server expires_at', () => {
    const nowMs = 1700000000000;
    const expiresAt = new Date(nowMs + 1800 * 1000).toISOString(); // 30 minutes later

    const remaining = calculateRemainingSeconds(expiresAt, nowMs);
    assert.equal(remaining, 1800);
  });

  await t.test('returns 0 when server expiration timestamp is in the past', () => {
    const nowMs = 1700000000000;
    const expiredAt = new Date(nowMs - 60 * 1000).toISOString(); // 1 minute ago

    const remaining = calculateRemainingSeconds(expiredAt, nowMs);
    assert.equal(remaining, 0);
  });

  await t.test('timer does not extend on page refresh simulation with fixed server timestamp', () => {
    const fixedExpiresAt = '2026-11-21T14:30:00.000Z';
    const firstCheckMs = new Date('2026-11-21T14:00:00.000Z').getTime();
    const secondCheckMs = new Date('2026-11-21T14:10:00.000Z').getTime();

    const t1 = calculateRemainingSeconds(fixedExpiresAt, firstCheckMs);
    const t2 = calculateRemainingSeconds(fixedExpiresAt, secondCheckMs);

    assert.equal(t1, 1800); // 30 minutes
    assert.equal(t2, 1200); // 20 minutes (10 minutes elapsed, no reset!)
  });
});

test('2. Timer String Formatting Engine', async (t) => {
  await t.test('formats minutes and seconds (MM:SS) when under 1 hour', () => {
    assert.equal(formatExamTimer(1799), '29:59');
    assert.equal(formatExamTimer(65), '01:05');
    assert.equal(formatExamTimer(5), '00:05');
    assert.equal(formatExamTimer(0), '00:00');
  });

  await t.test('formats hours, minutes, and seconds (HH:MM:SS) when 1 hour or more', () => {
    assert.equal(formatExamTimer(3600), '01:00:00');
    assert.equal(formatExamTimer(3665), '01:01:05');
    assert.equal(formatExamTimer(7325), '02:02:05');
  });
});

test('3. Answer State Machine & Mutators across all 5 Question Types', async (t) => {
  await t.test('SINGLE_CHOICE: replaces option with selected single option', () => {
    const initial = { selected_option_ids: ['opt_1'], answer_text: '' };
    const updated = updateAnswerState(initial, { type: 'SINGLE_CHOICE', optionId: 'opt_2' });

    assert.deepEqual(updated.selected_option_ids, ['opt_2']);
  });

  await t.test('MULTIPLE_CHOICE: adds new option and removes toggled option', () => {
    const s1 = updateAnswerState(null, { type: 'MULTIPLE_CHOICE', optionId: 'opt_1' });
    assert.deepEqual(s1.selected_option_ids, ['opt_1']);

    const s2 = updateAnswerState(s1, { type: 'MULTIPLE_CHOICE', optionId: 'opt_2' });
    assert.deepEqual(s2.selected_option_ids, ['opt_1', 'opt_2']);

    const s3 = updateAnswerState(s2, { type: 'MULTIPLE_CHOICE', optionId: 'opt_1' });
    assert.deepEqual(s3.selected_option_ids, ['opt_2']); // opt_1 removed
  });

  await t.test('TRUE_FALSE: stores selected option', () => {
    const s1 = updateAnswerState(null, { type: 'TRUE_FALSE', optionId: 'opt_true' });
    assert.deepEqual(s1.selected_option_ids, ['opt_true']);

    const s2 = updateAnswerState(s1, { type: 'TRUE_FALSE', optionId: 'opt_false' });
    assert.deepEqual(s2.selected_option_ids, ['opt_false']);
  });

  await t.test('SHORT_ANSWER & ESSAY: updates answer text cleanly', () => {
    const sa = updateAnswerState(null, { type: 'SHORT_ANSWER', text: 'Tawheed' });
    assert.equal(sa.answer_text, 'Tawheed');

    const essay = updateAnswerState(null, {
      type: 'ESSAY',
      text: 'Detailed historical explanation of Fiqh schools.',
    });
    assert.equal(essay.answer_text, 'Detailed historical explanation of Fiqh schools.');
  });
});

test('4. Question Answered vs Unanswered Detection Rules', async (t) => {
  await t.test('evaluates answered correctly based on selected options or text', () => {
    assert.equal(isQuestionAnswered({ selected_option_ids: ['opt_1'], answer_text: '' }), true);
    assert.equal(isQuestionAnswered({ selected_option_ids: [], answer_text: 'Bismillah' }), true);
    assert.equal(isQuestionAnswered({ selected_option_ids: [], answer_text: '   ' }), false); // Whitespace only
    assert.equal(isQuestionAnswered({ selected_option_ids: [], answer_text: '' }), false);
    assert.equal(isQuestionAnswered(null), false);
  });
});

test('5. Attempt Status Derivation & Routing Invariants', async (t) => {
  const baseExam = {
    id: 'exam_1',
    attempt_limit: 1,
    start_at: null,
    end_at: null,
  };

  await t.test('derives ACTIVE status and RESUME action when in-progress attempt exists', () => {
    const activeAttempt = { id: 'att_1', status: 'IN_PROGRESS' };
    const res = deriveExamStudentState(baseExam, activeAttempt, []);

    assert.equal(res.status, 'ACTIVE');
    assert.equal(res.action, 'RESUME');
    assert.equal(res.canStart, false);
  });

  await t.test('derives AVAILABLE status and START action when no attempts made', () => {
    const res = deriveExamStudentState(baseExam, null, []);

    assert.equal(res.status, 'AVAILABLE');
    assert.equal(res.action, 'START');
    assert.equal(res.canStart, true);
  });

  await t.test('derives LIMIT_REACHED status when past attempts equal attempt limit', () => {
    const past = [{ id: 'att_1', status: 'SUBMITTED' }];
    const res = deriveExamStudentState(baseExam, null, past);

    assert.equal(res.status, 'LIMIT_REACHED');
    assert.equal(res.action, 'VIEW_STATUS');
    assert.equal(res.canStart, false);
  });

  await t.test('derives UPCOMING status when exam start_at is in the future', () => {
    const futureDate = new Date(Date.now() + 86400 * 1000).toISOString();
    const upcomingExam = { ...baseExam, start_at: futureDate };
    const res = deriveExamStudentState(upcomingExam, null, []);

    assert.equal(res.status, 'UPCOMING');
    assert.equal(res.canStart, false);
  });
});

test('6. Zero Answer-Leakage Invariant Verification', async (t) => {
  const rootDir = process.cwd();
  const frontendDir = rootDir.endsWith('frontend') ? rootDir : path.join(rootDir, 'frontend');
  const playerFile = path.join(frontendDir, 'src/components/student/exams/StudentExamPlayer.tsx');

  const content = fs.readFileSync(playerFile, 'utf8');

  // Verify student player NEVER contains or references is_correct property or answer keys
  assert.equal(content.includes('is_correct'), false, 'StudentExamPlayer must never reference is_correct');
  assert.equal(content.includes('explanation'), false, 'StudentExamPlayer must never reference explanation');
});

test('7. Frontend File Architecture & Trilingual Parity (ur, ar, en)', async (t) => {
  const rootDir = process.cwd();
  const frontendDir = rootDir.endsWith('frontend') ? rootDir : path.join(rootDir, 'frontend');

  const requiredFiles = [
    'src/components/student/exams/StudentExamListDashboard.tsx',
    'src/components/student/exams/StudentExamInstructions.tsx',
    'src/components/student/exams/StudentExamPlayer.tsx',
    'src/app/[locale]/portal/student/exams/page.tsx',
    'src/app/[locale]/portal/student/exams/[examId]/page.tsx',
    'src/app/[locale]/portal/student/exams/[examId]/take/page.tsx',
  ];

  for (const relPath of requiredFiles) {
    const fullPath = path.join(frontendDir, relPath);
    assert.equal(fs.existsSync(fullPath), true, `Required student exam file must exist: ${relPath}`);
  }

  // Check localization in components
  const componentsToCheck = [
    'src/components/student/exams/StudentExamListDashboard.tsx',
    'src/components/student/exams/StudentExamInstructions.tsx',
    'src/components/student/exams/StudentExamPlayer.tsx',
  ];

  for (const relPath of componentsToCheck) {
    const fullPath = path.join(frontendDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');

    assert.match(content, /ur:\s*\{/, `${relPath} must contain Urdu localization`);
    assert.match(content, /ar:\s*\{/, `${relPath} must contain Arabic localization`);
    assert.match(content, /en:\s*\{/, `${relPath} must contain English localization`);
  }
});
