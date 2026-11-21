import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Stage 6.4.6.2 Frontend Unit Tests: Teacher Question Bank & Exam Builder UI
 * ===========================================================================
 * Verifies:
 *  1. Question validation engine across all 5 types (SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, SHORT_ANSWER, ESSAY)
 *  2. Marks range validation (0.1 to 100.0) and prompt length requirements
 *  3. Question bank local search and multi-criteria filtering
 *  4. Exam configuration payload validation and bounds
 *  5. Marks reconciliation calculator (question marks sum vs exam total marks)
 *  6. Question reordering logic (move up, move down, re-indexing)
 *  7. Role-based examination publishing authorization (Teachers cannot publish; Academic Managers can)
 *  8. Frontend file architecture and trilingual localization completeness (ur, ar, en)
 */

// ============================================================================
// Business Logic Functions matching Frontend Components
// ============================================================================

export function validateQuestionPayload(payload) {
  const { question_text, question_type, default_marks, options } = payload;

  if (!question_text || question_text.trim().length < 3) {
    return { valid: false, error: 'Question prompt must be at least 3 characters.' };
  }

  if (typeof default_marks !== 'number' || default_marks < 0.1 || default_marks > 100.0) {
    return { valid: false, error: 'Marks must be between 0.1 and 100.0.' };
  }

  if (question_type === 'SINGLE_CHOICE') {
    if (!options || options.length < 2) {
      return { valid: false, error: 'At least 2 options are required for single choice.' };
    }
    if (options.some((o) => !o.option_text || !o.option_text.trim())) {
      return { valid: false, error: 'Option text cannot be empty.' };
    }
    const correct = options.filter((o) => o.is_correct);
    if (correct.length !== 1) {
      return { valid: false, error: 'Exactly one correct option must be selected.' };
    }
  } else if (question_type === 'MULTIPLE_CHOICE') {
    if (!options || options.length < 2) {
      return { valid: false, error: 'At least 2 options are required for multiple choice.' };
    }
    if (options.some((o) => !o.option_text || !o.option_text.trim())) {
      return { valid: false, error: 'Option text cannot be empty.' };
    }
    const correct = options.filter((o) => o.is_correct);
    if (correct.length < 1) {
      return { valid: false, error: 'At least one correct option must be selected.' };
    }
  } else if (question_type === 'TRUE_FALSE') {
    if (!options || options.length !== 2) {
      return { valid: false, error: 'TRUE_FALSE must have exactly 2 options.' };
    }
    const correct = options.filter((o) => o.is_correct);
    if (correct.length !== 1) {
      return { valid: false, error: 'Exactly one correct option must be selected.' };
    }
  } else if (question_type === 'SHORT_ANSWER' || question_type === 'ESSAY') {
    // Options not required
  } else {
    return { valid: false, error: `Invalid question type: ${question_type}` };
  }

  return { valid: true, error: null };
}

export function filterQuestionsLocally(questions, { search = '', type = 'ALL', difficulty = 'ALL' }) {
  if (!Array.isArray(questions)) return [];

  return questions.filter((q) => {
    if (search.trim() && !q.question_text.toLowerCase().includes(search.toLowerCase().trim())) {
      return false;
    }
    if (type !== 'ALL' && q.question_type !== type) {
      return false;
    }
    if (difficulty !== 'ALL' && q.difficulty !== difficulty) {
      return false;
    }
    return true;
  });
}

export function validateExamConfiguration(config) {
  const { title, course_id, duration_minutes, total_marks, passing_percentage, attempt_limit, start_at, end_at } = config;

  if (!title || title.trim().length < 2) {
    return { valid: false, error: 'Exam title must be at least 2 characters.' };
  }
  if (!course_id || !course_id.trim()) {
    return { valid: false, error: 'Course selection is mandatory.' };
  }
  if (typeof duration_minutes !== 'number' || duration_minutes < 1 || duration_minutes > 360) {
    return { valid: false, error: 'Duration must be between 1 and 360 minutes.' };
  }
  if (typeof total_marks !== 'number' || total_marks < 1.0) {
    return { valid: false, error: 'Total marks must be at least 1.0.' };
  }
  if (typeof passing_percentage !== 'number' || passing_percentage < 0.0 || passing_percentage > 100.0) {
    return { valid: false, error: 'Passing percentage must be between 0 and 100.' };
  }
  if (typeof attempt_limit !== 'number' || attempt_limit < 0 || attempt_limit > 100) {
    return { valid: false, error: 'Attempt limit must be between 0 (unlimited) and 100.' };
  }
  if (start_at && end_at) {
    const start = new Date(start_at);
    const end = new Date(end_at);
    if (start >= end) {
      return { valid: false, error: 'start_at must be before end_at.' };
    }
  }

  return { valid: true, error: null };
}

export function reconcileExamMarks(attachedQuestions, targetTotalMarks) {
  const sum = (attachedQuestions || []).reduce((acc, q) => acc + (q.marks || 0), 0);
  const roundedSum = Math.round(sum * 100) / 100;
  const difference = Math.round((roundedSum - targetTotalMarks) * 100) / 100;
  const isReconciled = Math.abs(difference) < 0.001;

  return {
    sum: roundedSum,
    target: targetTotalMarks,
    difference,
    isReconciled,
  };
}

export function reorderQuestions(items, index, direction) {
  if (direction === 'up' && index === 0) return items;
  if (direction === 'down' && index === items.length - 1) return items;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  const copy = [...items];
  const temp = copy[index];
  copy[index] = copy[targetIndex];
  copy[targetIndex] = temp;

  return copy.map((item, idx) => ({
    ...item,
    display_order: idx + 1,
  }));
}

export function canUserPublishExam(userRoles) {
  const allowed = ['SUPER_ADMIN', 'ADMIN', 'ACADEMIC_MANAGER'];
  if (Array.isArray(userRoles)) {
    return userRoles.some((r) => allowed.includes(r));
  }
  return allowed.includes(userRoles);
}

// ============================================================================
// Unit Tests
// ============================================================================

test('1. Question Type Validation Engine', async (t) => {
  await t.test('SINGLE_CHOICE: accepts valid single choice with exactly 1 correct option', () => {
    const res = validateQuestionPayload({
      question_text: 'What is the first pillar of Islam?',
      question_type: 'SINGLE_CHOICE',
      default_marks: 2.0,
      options: [
        { option_text: 'Shahadah', is_correct: true },
        { option_text: 'Salah', is_correct: false },
        { option_text: 'Zakah', is_correct: false },
      ],
    });
    assert.equal(res.valid, true);
  });

  await t.test('SINGLE_CHOICE: rejects when 0 correct options marked', () => {
    const res = validateQuestionPayload({
      question_text: 'What is the capital of Pakistan?',
      question_type: 'SINGLE_CHOICE',
      default_marks: 1.0,
      options: [
        { option_text: 'Karachi', is_correct: false },
        { option_text: 'Islamabad', is_correct: false },
      ],
    });
    assert.equal(res.valid, false);
    assert.match(res.error, /Exactly one correct option/i);
  });

  await t.test('SINGLE_CHOICE: rejects when multiple options marked correct', () => {
    const res = validateQuestionPayload({
      question_text: 'Pick one',
      question_type: 'SINGLE_CHOICE',
      default_marks: 1.0,
      options: [
        { option_text: 'A', is_correct: true },
        { option_text: 'B', is_correct: true },
      ],
    });
    assert.equal(res.valid, false);
  });

  await t.test('MULTIPLE_CHOICE: accepts 2 or more correct options', () => {
    const res = validateQuestionPayload({
      question_text: 'Select the mandatory acts of Wudu',
      question_type: 'MULTIPLE_CHOICE',
      default_marks: 3.0,
      options: [
        { option_text: 'Washing face', is_correct: true },
        { option_text: 'Washing arms to elbows', is_correct: true },
        { option_text: 'Using fragrance', is_correct: false },
      ],
    });
    assert.equal(res.valid, true);
  });

  await t.test('MULTIPLE_CHOICE: rejects when 0 options marked correct', () => {
    const res = validateQuestionPayload({
      question_text: 'Select acts',
      question_type: 'MULTIPLE_CHOICE',
      default_marks: 2.0,
      options: [
        { option_text: 'Act A', is_correct: false },
        { option_text: 'Act B', is_correct: false },
      ],
    });
    assert.equal(res.valid, false);
    assert.match(res.error, /At least one correct option/i);
  });

  await t.test('TRUE_FALSE: requires exactly 2 options with 1 correct', () => {
    const valid = validateQuestionPayload({
      question_text: 'Fajr prayer consists of 2 Farz Rakats.',
      question_type: 'TRUE_FALSE',
      default_marks: 1.0,
      options: [
        { option_text: 'True', is_correct: true },
        { option_text: 'False', is_correct: false },
      ],
    });
    assert.equal(valid.valid, true);

    const invalid = validateQuestionPayload({
      question_text: 'Statement',
      question_type: 'TRUE_FALSE',
      default_marks: 1.0,
      options: [
        { option_text: 'True', is_correct: true },
        { option_text: 'False', is_correct: true },
      ],
    });
    assert.equal(invalid.valid, false);
  });

  await t.test('SHORT_ANSWER & ESSAY: valid without options', () => {
    const sa = validateQuestionPayload({
      question_text: 'Define Tajweed and its linguistic meaning.',
      question_type: 'SHORT_ANSWER',
      default_marks: 5.0,
      options: [],
    });
    assert.equal(sa.valid, true);

    const essay = validateQuestionPayload({
      question_text: 'Discuss the historical compilation of the Holy Quran during the Caliphate.',
      question_type: 'ESSAY',
      default_marks: 15.0,
      options: [],
    });
    assert.equal(essay.valid, true);
  });
});

test('2. Question Bank Local Search & Multi-criteria Filtering', async (t) => {
  const pool = [
    { question_text: 'What is Tajweed?', question_type: 'SHORT_ANSWER', difficulty: 'EASY' },
    { question_text: 'Rules of Noon Saakin and Tanween', question_type: 'SINGLE_CHOICE', difficulty: 'MEDIUM' },
    { question_text: 'Detailed derivation of Qiyas in Usul al-Fiqh', question_type: 'ESSAY', difficulty: 'HARD' },
    { question_text: 'Is Wudu required for Tawaf?', question_type: 'TRUE_FALSE', difficulty: 'EASY' },
  ];

  await t.test('filters by search keyword', () => {
    const res = filterQuestionsLocally(pool, { search: 'Noon' });
    assert.equal(res.length, 1);
    assert.equal(res[0].question_type, 'SINGLE_CHOICE');
  });

  await t.test('filters by question type', () => {
    const res = filterQuestionsLocally(pool, { type: 'ESSAY' });
    assert.equal(res.length, 1);
    assert.equal(res[0].difficulty, 'HARD');
  });

  await t.test('filters by difficulty level', () => {
    const res = filterQuestionsLocally(pool, { difficulty: 'EASY' });
    assert.equal(res.length, 2);
  });
});

test('3. Exam Configuration Validation & Bounds', async (t) => {
  await t.test('accepts valid exam configuration', () => {
    const res = validateExamConfiguration({
      title: 'Midterm Examination',
      course_id: 'crs_123',
      duration_minutes: 60,
      total_marks: 100.0,
      passing_percentage: 50.0,
      attempt_limit: 1,
    });
    assert.equal(res.valid, true);
  });

  await t.test('rejects duration outside bounds', () => {
    const resLow = validateExamConfiguration({
      title: 'Exam',
      course_id: 'crs_123',
      duration_minutes: 0,
      total_marks: 50.0,
      passing_percentage: 50.0,
      attempt_limit: 1,
    });
    assert.equal(resLow.valid, false);

    const resHigh = validateExamConfiguration({
      title: 'Exam',
      course_id: 'crs_123',
      duration_minutes: 400,
      total_marks: 50.0,
      passing_percentage: 50.0,
      attempt_limit: 1,
    });
    assert.equal(resHigh.valid, false);
  });

  await t.test('rejects end_at earlier than start_at', () => {
    const res = validateExamConfiguration({
      title: 'Exam',
      course_id: 'crs_123',
      duration_minutes: 60,
      total_marks: 100.0,
      passing_percentage: 50.0,
      attempt_limit: 1,
      start_at: '2026-12-01T10:00:00Z',
      end_at: '2026-12-01T09:00:00Z',
    });
    assert.equal(res.valid, false);
    assert.match(res.error, /start_at must be before end_at/i);
  });
});

test('4. Marks Reconciliation & Question Reordering', async (t) => {
  const attached = [
    { question_id: 'q1', marks: 20, display_order: 1 },
    { question_id: 'q2', marks: 30, display_order: 2 },
    { question_id: 'q3', marks: 50, display_order: 3 },
  ];

  await t.test('marks reconcile when sum matches target', () => {
    const rec = reconcileExamMarks(attached, 100);
    assert.equal(rec.sum, 100);
    assert.equal(rec.difference, 0);
    assert.equal(rec.isReconciled, true);
  });

  await t.test('detects mismatch when sum differs from target', () => {
    const rec = reconcileExamMarks(attached, 90);
    assert.equal(rec.sum, 100);
    assert.equal(rec.difference, 10);
    assert.equal(rec.isReconciled, false);
  });

  await t.test('reorders items and correctly updates display_order', () => {
    // Move second item up to first position
    const reordered = reorderQuestions(attached, 1, 'up');
    assert.equal(reordered[0].question_id, 'q2');
    assert.equal(reordered[0].display_order, 1);
    assert.equal(reordered[1].question_id, 'q1');
    assert.equal(reordered[1].display_order, 2);
    assert.equal(reordered[2].question_id, 'q3');
    assert.equal(reordered[2].display_order, 3);
  });

  await t.test('cannot move first item up or last item down', () => {
    const noMoveUp = reorderQuestions(attached, 0, 'up');
    assert.equal(noMoveUp[0].question_id, 'q1');

    const noMoveDown = reorderQuestions(attached, 2, 'down');
    assert.equal(noMoveDown[2].question_id, 'q3');
  });
});

test('5. RBAC Examination Publish Permission Matrix', async (t) => {
  await t.test('SUPER_ADMIN, ADMIN, and ACADEMIC_MANAGER are authorized to publish', () => {
    assert.equal(canUserPublishExam('SUPER_ADMIN'), true);
    assert.equal(canUserPublishExam('ADMIN'), true);
    assert.equal(canUserPublishExam('ACADEMIC_MANAGER'), true);
  });

  await t.test('TEACHER and STUDENT cannot publish examinations', () => {
    assert.equal(canUserPublishExam('TEACHER'), false);
    assert.equal(canUserPublishExam('STUDENT'), false);
    assert.equal(canUserPublishExam('STAFF'), false);
  });
});

test('6. Frontend File Architecture & Component Completeness', async (t) => {
  const rootDir = process.cwd();
  const frontendDir = rootDir.endsWith('frontend') ? rootDir : path.join(rootDir, 'frontend');

  const requiredFiles = [
    'src/components/teacher/exams/QuestionEditorModal.tsx',
    'src/components/teacher/exams/QuestionBankManager.tsx',
    'src/components/teacher/exams/ExamPreviewModal.tsx',
    'src/components/teacher/exams/ExamQuestionSelector.tsx',
    'src/components/teacher/exams/ExamBuilder.tsx',
    'src/components/teacher/exams/ExamListDashboard.tsx',
    'src/app/[locale]/portal/teacher/question-bank/page.tsx',
    'src/app/[locale]/portal/teacher/exams/page.tsx',
    'src/app/[locale]/portal/teacher/exams/new/page.tsx',
    'src/app/[locale]/portal/teacher/exams/[examId]/page.tsx',
  ];

  for (const relPath of requiredFiles) {
    const fullPath = path.join(frontendDir, relPath);
    assert.equal(fs.existsSync(fullPath), true, `Required file must exist: ${relPath}`);
  }
});

test('7. Trilingual Localization Keys Completeness in Teacher Components', async (t) => {
  const rootDir = process.cwd();
  const frontendDir = rootDir.endsWith('frontend') ? rootDir : path.join(rootDir, 'frontend');
  const componentsToCheck = [
    'src/components/teacher/exams/QuestionEditorModal.tsx',
    'src/components/teacher/exams/QuestionBankManager.tsx',
    'src/components/teacher/exams/ExamPreviewModal.tsx',
    'src/components/teacher/exams/ExamQuestionSelector.tsx',
    'src/components/teacher/exams/ExamBuilder.tsx',
    'src/components/teacher/exams/ExamListDashboard.tsx',
  ];

  for (const relPath of componentsToCheck) {
    const fullPath = path.join(frontendDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');

    // Confirm presence of ur, ar, en localization dictionaries
    assert.match(content, /ur:\s*\{/, `${relPath} must contain Urdu localization`);
    assert.match(content, /ar:\s*\{/, `${relPath} must contain Arabic localization`);
    assert.match(content, /en:\s*\{/, `${relPath} must contain English localization`);
  }
});
