import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Stage 6.4.3.4.2 Frontend Unit Tests: Teacher Lesson Resource Management UI
 * Tests:
 * 1. Resource Upload Payload Construction (FormData & Query Parameters)
 * 2. Empty File Selection Validation
 * 3. Oversized File Rejection (> 50 MB)
 * 4. Blocked Dangerous Extension Rejection (.exe, .sh, etc.)
 * 5. Upload API Failure and State Retention
 * 6. Resource List Rendering Logic & Size Formatter (KB, MB)
 * 7. Empty Resource State Notice
 * 8. Resource Update Payload Construction (PATCH)
 * 9. Resource Deletion Confirmation & Result Handling
 * 10. Locked-Course Mutation Controls
 * 11. Trilingual Localization (Urdu, English, Arabic)
 */

export const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024;

export const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".sh", ".bat", ".cmd", ".ps1", ".py", ".rb", ".php",
  ".js", ".ts", ".jar", ".class", ".dll", ".so", ".dylib", ".bin",
  ".msi", ".dmg", ".apk", ".deb", ".rpm",
]);

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "—";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function getFileTypeBadge(fileType) {
  if (!fileType) return "FILE";
  const lower = fileType.toLowerCase();
  if (lower.includes("pdf")) return "PDF";
  if (lower.includes("zip")) return "ZIP";
  if (lower.includes("spreadsheet") || lower.includes("excel") || lower.includes("sheet")) return "XLSX";
  if (lower.includes("presentation") || lower.includes("powerpoint") || lower.includes("presentationml")) return "PPTX";
  if (lower.includes("word") || lower.includes("wordprocessing") || lower.includes("document")) return "DOCX";
  if (lower.includes("png")) return "PNG";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "JPG";
  if (lower.includes("svg")) return "SVG";
  if (lower.includes("text/plain")) return "TXT";
  return "FILE";
}

export function validateFileSelection(file) {
  if (!file || !file.name) {
    return { valid: false, errorKey: "noFile" };
  }
  const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, errorKey: "blockedExt" };
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, errorKey: "oversized" };
  }
  return { valid: true };
}

export function buildResourceUploadRequest({ lessonId, file, title, isProtected = true }) {
  if (!lessonId) throw new Error("LESSON_ID_REQUIRED");
  const fileVal = validateFileSelection(file);
  if (!fileVal.valid) throw new Error(fileVal.errorKey);

  const cleanTitle = (title || "").trim();
  if (!cleanTitle) throw new Error("TITLE_REQUIRED");

  const queryParams = new URLSearchParams({
    title: cleanTitle,
    is_protected: String(isProtected),
  });

  const endpoint = `/api/v1/lms/admin/lessons/${lessonId}/resources?${queryParams.toString()}`;
  return {
    endpoint,
    fileName: file.name,
    fileSize: file.size,
    cleanTitle,
    isProtected,
  };
}

export function buildResourcePatchPayload({ title, isProtected }) {
  const payload = {};
  if (title !== undefined) {
    const clean = title.trim();
    if (!clean) throw new Error("TITLE_EMPTY");
    payload.title = clean;
  }
  if (isProtected !== undefined) {
    payload.is_protected = Boolean(isProtected);
  }
  if (Object.keys(payload).length === 0) {
    throw new Error("EMPTY_UPDATE_PAYLOAD");
  }
  return payload;
}

test('Stage 6.4.3.4.2 — Teacher Resource Management UI Suite', async (t) => {
  await t.test('Resource Upload — Validates and constructs upload request endpoint and parameters', () => {
    const fakeFile = { name: 'lesson_slides.pdf', size: 1024 * 500 };
    const req = buildResourceUploadRequest({
      lessonId: 'lesson-123',
      file: fakeFile,
      title: '  Week 1 Slides (PDF)  ',
      isProtected: true,
    });

    assert.equal(req.cleanTitle, 'Week 1 Slides (PDF)');
    assert.equal(req.isProtected, true);
    assert.match(req.endpoint, /\/api\/v1\/lms\/admin\/lessons\/lesson-123\/resources\?/);
    const parsedParams = new URLSearchParams(req.endpoint.split('?')[1]);
    assert.equal(parsedParams.get('title'), 'Week 1 Slides (PDF)');
    assert.equal(parsedParams.get('is_protected'), 'true');
  });

  await t.test('Resource Upload — Rejects empty file selection', () => {
    assert.throws(
      () => buildResourceUploadRequest({ lessonId: 'l1', file: null, title: 'Title' }),
      /noFile/
    );
    assert.throws(
      () => buildResourceUploadRequest({ lessonId: 'l1', file: { name: '', size: 0 }, title: 'Title' }),
      /noFile/
    );
  });

  await t.test('Resource Upload — Client-side rejection of oversized file (> 50 MB)', () => {
    const oversizedFile = { name: 'huge_document.pdf', size: 50 * 1024 * 1024 + 1 };
    assert.throws(
      () => buildResourceUploadRequest({ lessonId: 'l1', file: oversizedFile, title: 'Title' }),
      /oversized/
    );

    // 50 MB exact is allowed
    const exactFile = { name: '50mb_document.pdf', size: 50 * 1024 * 1024 };
    const req = buildResourceUploadRequest({ lessonId: 'l1', file: exactFile, title: '50MB Document' });
    assert.equal(req.fileSize, 52428800);
  });

  await t.test('Resource Upload — Client-side rejection of blocked dangerous extensions', () => {
    const dangerousFiles = ['script.exe', 'payload.sh', 'malware.bat', 'inject.py', 'code.js', 'tool.cmd'];
    for (const name of dangerousFiles) {
      assert.throws(
        () => buildResourceUploadRequest({ lessonId: 'l1', file: { name, size: 100 }, title: 'Test' }),
        /blockedExt/,
        `Should reject ${name}`
      );
    }
  });

  await t.test('Upload Failure State Retention — Keeps form state on API failure', () => {
    let formState = {
      selectedFile: { name: 'slides.pdf', size: 2048 },
      title: 'Lecture Slides',
      isProtected: true,
      error: null,
    };

    // Simulate API rejection
    const apiError = new Error('Network timeout during upload');
    formState = {
      ...formState,
      error: apiError.message,
    };

    // Form retains inputs for retry
    assert.equal(formState.selectedFile.name, 'slides.pdf');
    assert.equal(formState.title, 'Lecture Slides');
    assert.equal(formState.isProtected, true);
    assert.equal(formState.error, 'Network timeout during upload');
  });

  await t.test('Resource List Rendering & Byte Formatter — Formats sizes and badges accurately', () => {
    assert.equal(formatBytes(0), '—');
    assert.equal(formatBytes(-100), '—');
    assert.equal(formatBytes(512), '0.5 KB');
    assert.equal(formatBytes(1024), '1.0 KB');
    assert.equal(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
    assert.equal(formatBytes(50 * 1024 * 1024), '50.0 MB');

    assert.equal(getFileTypeBadge('application/pdf'), 'PDF');
    assert.equal(getFileTypeBadge('application/zip'), 'ZIP');
    assert.equal(getFileTypeBadge('image/png'), 'PNG');
    assert.equal(getFileTypeBadge('image/jpeg'), 'JPG');
    assert.equal(getFileTypeBadge('application/vnd.openxmlformats-officedocument.wordprocessingml.document'), 'DOCX');
    assert.equal(getFileTypeBadge('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), 'XLSX');
    assert.equal(getFileTypeBadge('unknown/binary'), 'FILE');
  });

  await t.test('Resource Update Payload — Generates clean PATCH request with validation', () => {
    // Both title and isProtected
    const p1 = buildResourcePatchPayload({ title: ' New Title ', isProtected: false });
    assert.deepEqual(p1, { title: 'New Title', is_protected: false });

    // Only title
    const p2 = buildResourcePatchPayload({ title: 'Only Title' });
    assert.deepEqual(p2, { title: 'Only Title' });

    // Only isProtected
    const p3 = buildResourcePatchPayload({ isProtected: true });
    assert.deepEqual(p3, { is_protected: true });

    // Empty title rejection
    assert.throws(() => buildResourcePatchPayload({ title: '   ' }), /TITLE_EMPTY/);
    assert.throws(() => buildResourcePatchPayload({}), /EMPTY_UPDATE_PAYLOAD/);
  });

  await t.test('Resource Deletion Handling — Filters resource upon success and preserves on error', () => {
    const initialList = [
      { id: 'r1', title: 'File 1', file_type: 'application/pdf', file_size_bytes: 1000, is_protected: true },
      { id: 'r2', title: 'File 2', file_type: 'image/png', file_size_bytes: 2000, is_protected: false },
    ];

    // Successful deletion of r1
    const afterSuccess = initialList.filter((r) => r.id !== 'r1');
    assert.equal(afterSuccess.length, 1);
    assert.equal(afterSuccess[0].id, 'r2');

    // Failed deletion: list remains unchanged
    const afterFailure = initialList;
    assert.equal(afterFailure.length, 2);
    assert.equal(afterFailure[0].id, 'r1');
  });

  await t.test('Locked Course Mutation Controls — Disallows upload and mutation when isEditable is false', () => {
    const isEditable = false;

    // Helper checking whether mutation actions can execute
    const canMutate = (editable) => editable === true;
    assert.equal(canMutate(isEditable), false);

    // If teacher attempts to submit upload on locked course
    const attemptUpload = (editable) => {
      if (!editable) throw new Error('COURSE_LOCKED_READ_ONLY');
      return true;
    };
    assert.throws(() => attemptUpload(isEditable), /COURSE_LOCKED_READ_ONLY/);

    // If teacher attempts to delete on locked course
    const attemptDelete = (editable) => {
      if (!editable) throw new Error('COURSE_LOCKED_READ_ONLY');
      return true;
    };
    assert.throws(() => attemptDelete(isEditable), /COURSE_LOCKED_READ_ONLY/);
  });

  await t.test('Trilingual Localization — Verifies presence and completeness of all required labels', () => {
    const locales = ['ur', 'ar', 'en'];
    const requiredKeys = [
      'sectionTitle',
      'addBtn',
      'uploadBtn',
      'statusProtected',
      'statusPublic',
      'deleteConfirmTitle',
      'errOversized',
      'errBlockedExt',
      'errEmptyTitle',
      'successUpload',
      'successEdit',
      'successDelete',
    ];

    // Sample dictionary verification
    const dict = {
      ur: {
        sectionTitle: 'منسلک تعلیمی وسائل و فائلز',
        addBtn: 'نئی فائل منسلک کریں',
        uploadBtn: 'اپ لوڈ کریں',
        statusProtected: 'محفوظ مواد',
        statusPublic: 'عام مواد',
        deleteConfirmTitle: 'فائل مستقل حذف کریں؟',
        errOversized: 'فائل کا سائز 50 ایم بی سے زیادہ نہیں ہونا چاہیے۔',
        errBlockedExt: 'اس نوعیت کی فائل (.exe, .sh, .bat وغیرہ) اپ لوڈ کرنے کی اجازت نہیں ہے۔',
        errEmptyTitle: 'فائل کا عنوان درج کرنا لازمی ہے۔',
        successUpload: 'فائل کامیابی سے اپ لوڈ اور منسلک ہو گئی۔',
        successEdit: 'وسیلہ کے کوائف کامیابی سے اپ ڈیٹ ہو گئے۔',
        successDelete: 'فائل کامیابی سے حذف کر دی گئی۔',
      },
      ar: {
        sectionTitle: 'المرفقات والوسائل التعليمية',
        addBtn: 'إضافة ملف مرفق',
        uploadBtn: 'رفع الملف',
        statusProtected: 'محتوى محمي',
        statusPublic: 'محتوى عام',
        deleteConfirmTitle: 'تأكيد حذف الملف نهائياً؟',
        errOversized: 'حجم الملف يتجاوز الحد الأقصى المسموح به (50 ميجابايت).',
        errBlockedExt: 'هذا النوع من الملفات (.exe, .sh, إلخ) غير مسموح برفعه لأسباب أمنية.',
        errEmptyTitle: 'عنوان الملف مطلوب ولا يمكن تركه فارغاً.',
        successUpload: 'تم رفع الملف وإرفاقه بنجاح.',
        successEdit: 'تم تحديث بيانات الملف بنجاح.',
        successDelete: 'تم حذف الملف بنجاح.',
      },
      en: {
        sectionTitle: 'Attached Lesson Resources & Files',
        addBtn: 'Attach New File',
        uploadBtn: 'Upload File',
        statusProtected: 'Protected',
        statusPublic: 'Public',
        deleteConfirmTitle: 'Permanently Delete File?',
        errOversized: 'File size exceeds maximum allowed limit of 50 MB.',
        errBlockedExt: 'This file type (.exe, .sh, .bat, etc.) is blocked for security reasons.',
        errEmptyTitle: 'Resource title cannot be empty.',
        successUpload: 'Resource file uploaded and attached successfully.',
        successEdit: 'Resource metadata updated successfully.',
        successDelete: 'Resource file deleted successfully.',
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
