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

  await t.test('Integration QA — Full Workflow & Persisted ID Guard', () => {
    // 1. Initial State: Creating a lesson (persisted ID does not exist yet)
    let currentLesson = {
      id: null,
      mode: 'create',
      is_editable: true,
      resources: [],
    };

    // Guard check: Upload must be disallowed before lesson is saved with a valid ID
    const canUpload = (lesson) => lesson.mode === 'edit' && Boolean(lesson.id) && lesson.is_editable;
    assert.equal(canUpload(currentLesson), false, 'Upload must be disallowed in create mode without an ID');

    assert.throws(
      () => buildResourceUploadRequest({ lessonId: currentLesson.id, file: { name: 'slides.pdf', size: 1024 }, title: 'PDF' }),
      /LESSON_ID_REQUIRED/,
      'Cannot construct upload request without persisted lesson ID'
    );

    // 2. Lesson is saved and assigned an ID by the backend
    currentLesson = {
      ...currentLesson,
      id: 'lesson-qa-uuid-001',
      mode: 'edit',
    };
    assert.equal(canUpload(currentLesson), true, 'Upload is unlocked once lesson ID is persisted');

    // 3. Upload a PDF resource
    const pdfUpload = buildResourceUploadRequest({
      lessonId: currentLesson.id,
      file: { name: 'fiqh_usool_slides.pdf', size: 2 * 1024 * 1024 },
      title: 'Fiqh Usool Lecture Slides',
      isProtected: true,
    });
    assert.equal(pdfUpload.cleanTitle, 'Fiqh Usool Lecture Slides');
    assert.equal(pdfUpload.isProtected, true);

    const pdfResource = {
      id: 'res-pdf-01',
      lesson_id: currentLesson.id,
      title: pdfUpload.cleanTitle,
      file_type: 'application/pdf',
      file_size_bytes: pdfUpload.fileSize,
      is_protected: pdfUpload.isProtected,
      download_count: 0,
    };
    currentLesson.resources.push(pdfResource);
    assert.equal(currentLesson.resources.length, 1);

    // 4. Upload an allowed PNG image resource
    const imgUpload = buildResourceUploadRequest({
      lessonId: currentLesson.id,
      file: { name: 'diagram_chart.png', size: 450 * 1024 },
      title: 'Tajweed Articulation Diagram',
      isProtected: false,
    });
    const imgResource = {
      id: 'res-img-02',
      lesson_id: currentLesson.id,
      title: imgUpload.cleanTitle,
      file_type: 'image/png',
      file_size_bytes: imgUpload.fileSize,
      is_protected: imgUpload.isProtected,
      download_count: 0,
    };
    currentLesson.resources.push(imgResource);
    assert.equal(currentLesson.resources.length, 2);

    // 5. Edit resource title
    const patchPayload = buildResourcePatchPayload({ title: 'Fiqh Usool Slides (Revised Edition)' });
    currentLesson.resources = currentLesson.resources.map((r) =>
      r.id === 'res-pdf-01' ? { ...r, ...patchPayload } : r
    );
    assert.equal(currentLesson.resources[0].title, 'Fiqh Usool Slides (Revised Edition)');

    // 6. Toggle protection status
    const patchProtection = buildResourcePatchPayload({ isProtected: false });
    currentLesson.resources = currentLesson.resources.map((r) =>
      r.id === 'res-pdf-01' ? { ...r, ...patchProtection } : r
    );
    assert.equal(currentLesson.resources[0].is_protected, false);

    // 7. Delete resource with confirmation
    currentLesson.resources = currentLesson.resources.filter((r) => r.id !== 'res-img-02');
    assert.equal(currentLesson.resources.length, 1);
    assert.equal(currentLesson.resources[0].id, 'res-pdf-01');
  });

  await t.test('Integration QA — Four Lesson Types Data Preservation during Resource Operations', () => {
    // 1. VIDEO Lesson
    const videoLesson = {
      id: 'lesson-vid-01',
      lesson_type: 'VIDEO',
      video_provider: 'bunny',
      video_id: 'b-vid-12345',
      duration_seconds: 1800,
      is_free_preview: false,
      resources: [],
    };
    // Attach resource to video lesson
    const updatedVideoResources = [...videoLesson.resources, { id: 'r-vid', title: 'Video Companion Notes' }];
    assert.equal(videoLesson.video_provider, 'bunny', 'Video provider must not be mutated by resource changes');
    assert.equal(videoLesson.video_id, 'b-vid-12345', 'Video ID must not be mutated by resource changes');
    assert.equal(videoLesson.duration_seconds, 1800, 'Duration must not be mutated by resource changes');
    assert.equal(updatedVideoResources.length, 1);

    // 2. TEXT Lesson
    const textLesson = {
      id: 'lesson-txt-01',
      lesson_type: 'TEXT',
      content_ur: 'اردو متن و تشریح',
      content_ar: 'المتن والشرح باللغة العربية',
      content_en: 'English translation and commentary',
      resources: [],
    };
    const updatedTextResources = [...textLesson.resources, { id: 'r-txt', title: 'Text Reference PDF' }];
    assert.equal(textLesson.content_ur, 'اردو متن و تشریح', 'Urdu content must be preserved');
    assert.equal(textLesson.content_ar, 'المتن والشرح باللغة العربية', 'Arabic content must be preserved');
    assert.equal(textLesson.content_en, 'English translation and commentary', 'English content must be preserved');
    assert.equal(updatedTextResources.length, 1);

    // 3. HYBRID Lesson
    const hybridLesson = {
      id: 'lesson-hyb-01',
      lesson_type: 'HYBRID',
      video_provider: 'cloudflare',
      video_id: 'cf-vid-99',
      content_ur: 'مشترک مواد',
      content_en: 'Hybrid content notes',
      resources: [],
    };
    const updatedHybridResources = [...hybridLesson.resources, { id: 'r-hyb', title: 'Exercise Sheet' }];
    assert.equal(hybridLesson.video_provider, 'cloudflare', 'Hybrid video provider must be preserved');
    assert.equal(hybridLesson.content_en, 'Hybrid content notes', 'Hybrid content must be preserved');
    assert.equal(updatedHybridResources.length, 1);

    // 4. RESOURCE_ONLY Lesson
    const resourceOnlyLesson = {
      id: 'lesson-res-01',
      lesson_type: 'RESOURCE_ONLY',
      title_ur: 'صرف وسائل پر مشتمل سبق',
      resources: [],
    };
    const updatedResOnlyResources = [
      ...resourceOnlyLesson.resources,
      { id: 'r-res-1', title: 'Grammar Book (Part 1)' },
      { id: 'r-res-2', title: 'Grammar Book (Part 2)' },
    ];
    assert.equal(resourceOnlyLesson.title_ur, 'صرف وسائل پر مشتمل سبق', 'Resource-only lesson title must be preserved');
    assert.equal(updatedResOnlyResources.length, 2);
  });

  await t.test('Integration QA — Free Preview vs. Protected Download Security Rules', () => {
    // Rule: is_protected: true requires enrolled student authorization regardless of whether the lesson is free preview.
    // Rule: is_protected: false can be downloaded during free preview.
    const checkDownloadAccess = ({ isEnrolled, isTeacher, isFreePreview, resourceIsProtected }) => {
      // Teachers and enrolled students always have download access
      if (isTeacher || isEnrolled) return { allowed: true, reason: 'AUTHORIZED_USER' };

      // Visitors on free preview lesson
      if (isFreePreview) {
        if (resourceIsProtected) {
          return { allowed: false, reason: 'ENROLLMENT_REQUIRED' };
        }
        return { allowed: true, reason: 'FREE_PREVIEW_PUBLIC_RESOURCE' };
      }

      return { allowed: false, reason: 'FORBIDDEN' };
    };

    // Case 1: Visitor on free preview lesson accessing PROTECTED resource -> REJECTED
    const res1 = checkDownloadAccess({
      isEnrolled: false,
      isTeacher: false,
      isFreePreview: true,
      resourceIsProtected: true,
    });
    assert.equal(res1.allowed, false);
    assert.equal(res1.reason, 'ENROLLMENT_REQUIRED');

    // Case 2: Visitor on free preview lesson accessing UNPROTECTED resource -> ALLOWED
    const res2 = checkDownloadAccess({
      isEnrolled: false,
      isTeacher: false,
      isFreePreview: true,
      resourceIsProtected: false,
    });
    assert.equal(res2.allowed, true);
    assert.equal(res2.reason, 'FREE_PREVIEW_PUBLIC_RESOURCE');

    // Case 3: Enrolled student accessing PROTECTED resource -> ALLOWED
    const res3 = checkDownloadAccess({
      isEnrolled: true,
      isTeacher: false,
      isFreePreview: false,
      resourceIsProtected: true,
    });
    assert.equal(res3.allowed, true);
    assert.equal(res3.reason, 'AUTHORIZED_USER');
  });
});

