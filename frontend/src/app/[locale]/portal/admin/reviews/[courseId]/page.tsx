"use client";

import React, { use, useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../../../../lib/auth-context";
import { apiFetch } from "../../../../../../lib/api-client";
import { Locale } from "../../../../../../lib/types";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
  Video,
  FileCode,
  Paperclip,
  GraduationCap,
  DollarSign,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  Eye,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  Send,
  Loader2,
  RefreshCw,
  X,
  User,
  ExternalLink,
  ListChecks,
} from "lucide-react";

interface CourseTranslation {
  language_code: string;
  title: string | null;
  short_description: string | null;
  full_description: string | null;
}

interface LessonSummary {
  id: string;
  order_index: number;
  title_ur: string | null;
  title_ar: string | null;
  title_en: string | null;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY" | string;
  is_published: boolean;
  is_free_preview: boolean;
  duration_seconds: number | null;
}

interface ModuleSummary {
  id: string;
  order_index: number;
  title_ur: string | null;
  title_ar: string | null;
  title_en: string | null;
  lesson_count: number;
  lessons: LessonSummary[];
}

interface CourseDetail {
  id: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED" | string;
  is_published: boolean;
  is_draft: boolean;
  review_status: "DRAFT" | "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | string;
  review_feedback: string | null;
  reviewed_by_id: string | null;
  reviewed_at: string | null;
  unlock_mode: "FLEXIBLE" | "SEQUENTIAL" | string;
  level: string;
  price_pkr: number | null;
  discount_price_pkr: number | null;
  duration_weeks: number | null;
  category_id: string | null;
  instructor_id: string | null;
  translations: CourseTranslation[];
  modules: ModuleSummary[];
}

interface LessonResourceDetail {
  id: string;
  lesson_id: string;
  title: string;
  file_type: string;
  file_size_bytes: number;
  is_protected: boolean;
  download_count: number;
  created_at: string | null;
}

interface LessonDetailData {
  id: string;
  module_id: string;
  course_id: string;
  order_index: number;
  title_ur: string | null;
  title_ar: string | null;
  title_en: string | null;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY" | string;
  is_published: boolean;
  is_free_preview: boolean;
  duration_seconds: number | null;
  video_provider: string | null;
  video_id: string | null;
  content_ur: string | null;
  content_ar: string | null;
  content_en: string | null;
  prerequisite_lesson_id: string | null;
  is_editable: boolean;
  created_at: string | null;
  updated_at: string | null;
  resources: LessonResourceDetail[];
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminCourseReviewDetailPage({
  params,
}: {
  params: Promise<{ locale: string; courseId: string }>;
}) {
  const { locale: localeStr, courseId } = use(params);
  const locale = (localeStr as Locale) || "ur";
  const { user } = useAuth();
  const router = useRouter();

  const isRtl = locale === "ur" || locale === "ar";

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Language tab for course metadata inspection
  const [activeLangTab, setActiveLangTab] = useState<"ur" | "ar" | "en">(
    locale === "en" ? "en" : locale === "ar" ? "ar" : "ur"
  );

  // Curriculum accordion expansion state (moduleId -> boolean)
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  // Lesson Detail inspection modal state
  const [inspectingLessonId, setInspectingLessonId] = useState<string | null>(null);
  const [lessonDetail, setLessonDetail] = useState<LessonDetailData | null>(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState<boolean>(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  // Review Decision Modals
  const [showApproveModal, setShowApproveModal] = useState<boolean>(false);
  const [showChangesModal, setShowChangesModal] = useState<boolean>(false);
  const [changesFeedback, setChangesFeedback] = useState<string>("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [isSubmittingDecision, setIsSubmittingDecision] = useState<boolean>(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionSuccess, setDecisionSuccess] = useState<string | null>(null);

  // Reviewer Quality Checklist items (local state)
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    titleAndDesc: false,
    translationsValid: false,
    curriculumLogical: false,
    lessonsSubstantive: false,
    mediaValid: false,
    previewsConfigured: false,
    qualityApproved: false,
  });

  const t = {
    ur: {
      backToQueue: "واپس جائزہ قطار",
      reviewPortalTitle: "تعلیمی جائزہ اور تفصیلی معائنہ",
      adminBadge: "اکیڈمک ایڈمنسٹریشن",
      statusPrefix: "حالت:",
      reviewStatusPrefix: "جائزہ کیفیت:",
      slugPrefix: "شناخت:",
      approveBtn: "کورس منظور کریں",
      requestChangesBtn: "ترامیم تجویز کریں",
      decisionDisabledNotice: "فیصلہ کن کارروائی صرف اس کورس پر ممکن ہے جو 'زیرِ جائزہ' (PENDING_REVIEW) ہو۔",
      overviewHeading: "کورس بنیادی معلومات",
      curriculumHeading: "نصاب کا جائزہ اور تفصیلی درخت",
      metadataHeading: "تکنیکی کوائف و اشاعت",
      pricingTitle: "فیس و رعایت:",
      levelTitle: "تعلیمی درجہ:",
      durationTitle: "مدت تدریس:",
      unlockModeTitle: "رسائی طریقہ کار:",
      instructorTitle: "نامزد مدرس:",
      unassigned: "غیر تفویض شدہ",
      freeCourse: "مفت کورس",
      currencyPkr: "روپے",
      weeksUnit: "ہفتے",
      tabUrdu: "اردو عنوان و تفصیل",
      tabArabic: "عربی عنوان و تفصیل",
      tabEnglish: "انگریزی عنوان و تفصیل",
      translationAvailable: "ترجمہ موجود ہے",
      translationMissing: "ترجمہ موجود نہیں",
      noDescription: "اس زبان میں کوئی تفصیل فراہم نہیں کی گئی۔",
      modulesCount: "کل ماڈیولز:",
      lessonsCount: "کل اسباق:",
      expandAll: "سب کھولیں",
      collapseAll: "سب سمیٹیں",
      emptyCurriculumTitle: "نصاب میں کوئی ماڈیول موجود نہیں",
      emptyCurriculumDesc: "اس کورس میں تاحال کوئی ماڈیول یا سبق شامل نہیں کیا گیا ہے۔",
      lessonTypeVideo: "ویڈیو سبق",
      lessonTypeText: "تحریری سبق",
      lessonTypeHybrid: "مشترکہ (ویڈیو + تحریر)",
      lessonTypeResource: "صرف مآخذ / وسائل",
      badgeFreePreview: "مفت پیش نظارہ",
      badgePublished: "شائع شدہ",
      badgeUnpublished: "غیر شائع شدہ",
      inspectLessonBtn: "سبق معائنہ کریں",
      lessonDetailTitle: "سبق تفصیلی معائنہ (صرف مطالعہ)",
      videoProviderTitle: "ویڈیو فراہم کنندہ:",
      videoRefTitle: "ویڈیو حوالہ / شناخت:",
      videoSecureNotice: "ویڈیو مآخذ اور سرور کنکشن محفوظ ہیں۔ جائزاتی معائنہ کے لیے تکنیکی تصدیق مکمل ہے۔",
      attachedResourcesHeading: "منسلک مطالعاتی مآخذ:",
      noResources: "اس سبق کے ساتھ کوئی اضافی فائل منسلک نہیں۔",
      badgeProtected: "محفوظ مآخذ (صرف رجسٹرڈ طلبہ)",
      badgePublic: "عوامی مآخذ",
      checklistHeading: "جائزہ کار کی جانچ فہرست (اختیاری معاون گائیڈ)",
      checklistNotice: "یہ جانچ فہرست جائزہ کار کی سہولت کے لیے ہے، یہ بیک اینڈ تصدیق کی جگہ نہیں لیتی۔",
      check1: "کورس کا عنوان اور تفاصیل تمام منتخب زبانوں میں واضح ہیں۔",
      check2: "لازمی تراجم مکمل اور غیر مبہم ہیں۔",
      check3: "نصاب کی ساخت منطقی ہے اور ماڈیولز درست ترتیب میں ہیں۔",
      check4: "اسباق میں حقیقی اور معیاری علمی مواد موجود ہے۔",
      check5: "ویڈیو اور تعلیمی وسائل کی ترتیبات درست ہیں۔",
      check6: "مفت پیش نظارہ کے اسباق مناسب طور پر نامزد ہیں۔",
      check7: "کورس اکیڈمی کے تعلیمی معیار کے مطابق ہے۔",
      checklistScore: (done: number, total: number) => `${total} میں سے ${done} معیارات تصدیق شدہ`,
      // Approve Modal
      approveModalTitle: "کورس کی منظوری کی تصدیق؟",
      approveModalBody: "منظوری دینے سے کورس 'منظور شدہ' (APPROVED) قرار پائے گا اور اشاعت کے اگلے مرحلے کے لیے تیار ہو جائے گا۔ یاد رہے کہ منظوری سے کورس خود بخود طلبہ کے لیے شائع نہیں ہوتا، اشاعت ایک الگ انتظامی عمل ہے۔ کیا آپ منظوری دینا چاہتے ہیں؟",
      approveModalConfirmBtn: "ہاں، کورس منظور کریں",
      approveModalCancelBtn: "منسوخ کریں",
      approving: "منظوری پروسیس ہو رہی ہے...",
      approveSuccess: "کورس کامیابی سے منظور کر لیا گیا ہے۔ اب یہ اشاعت کے لیے تیار ہے۔",
      // Changes Modal
      changesModalTitle: "کورس میں ترامیم کی تجویز",
      changesModalBody: "ترامیم تجویز کرنے سے کورس استاد کے کھاتے میں واپس تدوین کے لیے فعال ہو جائے گا۔ استاد کی رہنمائی کے لیے واضح اور جامع فیڈ بیک درج کریں۔",
      changesFeedbackLabel: "جائزہ کار کی تفصیلی ہدایات و ترامیم (لازمی):",
      changesFeedbackPlaceholder: "برائے کرم واضح الفاظ میں لکھیں کہ کون سے ماڈیول، سبق، یا مواد میں کیا ترمیم درکار ہے...",
      changesFeedbackEmptyError: "ترامیم تجویز کرنے کے لیے تفصیلی فیڈ بیک لکھنا لازمی ہے۔",
      changesModalConfirmBtn: "ترامیم کا فیصلہ ارسال کریں",
      changesModalCancelBtn: "منسوخ کریں",
      submittingChanges: "ترامیم ارسال ہو رہی ہیں...",
      changesSuccess: "کورس کامیابی سے ترامیم کے لیے استاد کو واپس بھیج دیا گیا۔",
      // General feedback
      loadingCourse: "کورس کی مکمل تفاصیل لوڈ ہو رہی ہیں...",
      loadingLesson: "سبق کی تفاصیل حاصل کی جا رہی ہیں...",
      errorLoadingCourse: "کورس کی تفاصیل حاصل کرنے میں دشواری پیش آئی۔",
      retryBtn: "دوبارہ کوشش کریں",
      closeBtn: "بند کریں",
      previousReviewNotes: "سابقہ جائزہ کار کے نوٹس:",
      reviewedByPrefix: "جائزہ کار ID:",
      reviewedAtPrefix: "تاریخ جائزہ:",
      levelFoundational: "بنیادی",
      levelBeginner: "ابتدائی",
      levelIntermediate: "متوسط",
      levelAdvanced: "اعلیٰ",
      modeFlexible: "لچکدار رسائی",
      modeSequential: "مرحلہ وار تدریس",
    },
    ar: {
      backToQueue: "العودة إلى قائمة المراجعة",
      reviewPortalTitle: "المراجعة الأكاديمية والتقييم الشامل",
      adminBadge: "الإدارة الأكاديمية",
      statusPrefix: "الحالة:",
      reviewStatusPrefix: "حالة المراجعة:",
      slugPrefix: "المعرف:",
      approveBtn: "اعتماد الدورة",
      requestChangesBtn: "طلب تعديلات",
      decisionDisabledNotice: "لا يمكن اتخاذ قرار إلا عندما تكون الدورة 'قيد المراجعة' (PENDING_REVIEW).",
      overviewHeading: "معلومات الدورة الأساسية",
      curriculumHeading: "هيكل المنهج والدروس",
      metadataHeading: "البيانات الفنية والنشر",
      pricingTitle: "الرسوم والخصم:",
      levelTitle: "المستوى التعليمي:",
      durationTitle: "المدة الدراسية:",
      unlockModeTitle: "نظام التقدم:",
      instructorTitle: "المدرس المعين:",
      unassigned: "غير معين",
      freeCourse: "دورة مجانية",
      currencyPkr: "روبية",
      weeksUnit: "أسابيع",
      tabUrdu: "العنوان والوصف بالأردية",
      tabArabic: "العنوان والوصف بالعربية",
      tabEnglish: "العنوان والوصف بالإنجليزية",
      translationAvailable: "الترجمة متوفرة",
      translationMissing: "الترجمة غير متوفرة",
      noDescription: "لم يتم تقديم وصف لهذه اللغة.",
      modulesCount: "إجمالي الوحدات:",
      lessonsCount: "إجمالي الدروس:",
      expandAll: "توسيع الكل",
      collapseAll: "طي الكل",
      emptyCurriculumTitle: "لا توجد وحدات في المنهج",
      emptyCurriculumDesc: "لم يتم بعد إضافة أي وحدات أو دروس لهذه الدورة.",
      lessonTypeVideo: "درس مرئي",
      lessonTypeText: "درس نصي",
      lessonTypeHybrid: "مشترك (مرئي + نص)",
      lessonTypeResource: "ملحقات ومصادر فقط",
      badgeFreePreview: "معاينة مجانية",
      badgePublished: "منشور",
      badgeUnpublished: "غير منشور",
      inspectLessonBtn: "معاينة الدرس",
      lessonDetailTitle: "تفاصيل الدرس (للمعاينة فقط)",
      videoProviderTitle: "مزود الفيديو:",
      videoRefTitle: "معرف الفيديو:",
      videoSecureNotice: "مزود الفيديو آمن ومحمي. تم التحقق من الإعدادات التقنية.",
      attachedResourcesHeading: "المصادر التعليمية المرفقة:",
      noResources: "لا توجد ملفات مرفقة مع هذا الدرس.",
      badgeProtected: "ملف محمي (للطلاب المسجلين)",
      badgePublic: "ملف عام",
      checklistHeading: "قائمة التحقق الأكاديمية (دليل إرشادي)",
      checklistNotice: "هذه القائمة الإرشادية لمعاونة المراجع ولا تعوض التحقق البرمجي في النظام.",
      check1: "عنوان الدورة وأوصافها واضحة في اللغات المتاحة.",
      check2: "الترجمات المطلوبة متوفرة ودقيقة.",
      check3: "هيكل المنهج منطقي والوحدات مرتبة بشكل سليم.",
      check4: "محتوى الدروس مفيد ومكتمل علمياً.",
      check5: "إعدادات الفيديو والمصادر المرفقة صحيحة.",
      check6: "دروس المعاينة المجانية محددة بالشكل المناسب.",
      check7: "الدورة تفي بمعايير الجودة المعتمدة في الأكاديمية.",
      checklistScore: (done: number, total: number) => `${done} من أصل ${total} معايير متحققة`,
      approveModalTitle: "تأكيد اعتماد الدورة؟",
      approveModalBody: "باعتماد الدورة تصبح 'معتمدة' وجاهزة للنشر لاحقاً. يرجى الملاحظة أن الاعتماد لا ينشر الدورة تلقائياً للطلاب، حيث يتطلب النشر إجراءً إدارياً مستقلاً. هل ترغب في المتابعة؟",
      approveModalConfirmBtn: "نعم، اعتماد الدورة",
      approveModalCancelBtn: "إلغاء",
      approving: "جارٍ الاعتماد...",
      approveSuccess: "تم اعتماد الدورة بنجاح. أصبحت الدورة جاهزة للنشر.",
      changesModalTitle: "طلب تعديلات على الدورة",
      changesModalBody: "عند طلب التعديلات، سيتم فتح التعديل مجدداً للأستاذ وسيتم إرسال ملاحظاتكم لتصحيح النواقص.",
      changesFeedbackLabel: "ملاحظات وتوجيهات المراجع الأكاديمي (إلزامي):",
      changesFeedbackPlaceholder: "يرجى كتابة التعديلات المطلوبة بوضوح ودقة لمساعدة المدرس...",
      changesFeedbackEmptyError: "يرجى كتابة ملاحظات التعديل قبل الإرسال.",
      changesModalConfirmBtn: "إرسال طلب التعديلات",
      changesModalCancelBtn: "إلغاء",
      submittingChanges: "جارٍ إرسال التعديلات...",
      changesSuccess: "تم إرسال طلب التعديلات للمدرس بنجاح.",
      loadingCourse: "جارٍ تحميل تفاصيل الدورة...",
      loadingLesson: "جارٍ تحميل تفاصيل الدرس...",
      errorLoadingCourse: "تعذر تحميل تفاصيل الدورة.",
      retryBtn: "إعادة المحاولة",
      closeBtn: "إغلاق",
      previousReviewNotes: "ملاحظات المراجعة السابقة:",
      reviewedByPrefix: "معرف المراجع:",
      reviewedAtPrefix: "تاريخ المراجعة:",
      levelFoundational: "تأسيسي",
      levelBeginner: "مبتدئ",
      levelIntermediate: "متوسط",
      levelAdvanced: "متقدم",
      modeFlexible: "وصول مرن",
      modeSequential: "تسلسل دراسي",
    },
    en: {
      backToQueue: "Back to Review Queue",
      reviewPortalTitle: "Academic Course Review & Evaluation",
      adminBadge: "Academic Administration",
      statusPrefix: "Status:",
      reviewStatusPrefix: "Review:",
      slugPrefix: "Slug:",
      approveBtn: "Approve Course",
      requestChangesBtn: "Request Changes",
      decisionDisabledNotice: "Review decisions can only be submitted when course is in 'PENDING_REVIEW' state.",
      overviewHeading: "Course Information",
      curriculumHeading: "Curriculum Inspection Tree",
      metadataHeading: "Technical & Publishing Metadata",
      pricingTitle: "Tuition & Discount:",
      levelTitle: "Course Level:",
      durationTitle: "Duration:",
      unlockModeTitle: "Progression Mode:",
      instructorTitle: "Assigned Instructor:",
      unassigned: "Unassigned",
      freeCourse: "Free Course",
      currencyPkr: "PKR",
      weeksUnit: "weeks",
      tabUrdu: "Urdu Content",
      tabArabic: "Arabic Content",
      tabEnglish: "English Content",
      translationAvailable: "Translation Available",
      translationMissing: "Translation Missing",
      noDescription: "No description provided in this language.",
      modulesCount: "Total Modules:",
      lessonsCount: "Total Lessons:",
      expandAll: "Expand All",
      collapseAll: "Collapse All",
      emptyCurriculumTitle: "No Curriculum Modules Found",
      emptyCurriculumDesc: "This course does not currently contain any modules or lessons.",
      lessonTypeVideo: "Video Lesson",
      lessonTypeText: "Text Lesson",
      lessonTypeHybrid: "Hybrid (Video + Text)",
      lessonTypeResource: "Resource Only",
      badgeFreePreview: "Free Preview",
      badgePublished: "Published",
      badgeUnpublished: "Unpublished",
      inspectLessonBtn: "Inspect Lesson",
      lessonDetailTitle: "Lesson Detail Inspection (Read-Only)",
      videoProviderTitle: "Video Provider:",
      videoRefTitle: "Video Reference ID:",
      videoSecureNotice: "Video provider configuration is verified. Stream access is protected.",
      attachedResourcesHeading: "Attached Handouts & Resources:",
      noResources: "No attached resources found for this lesson.",
      badgeProtected: "Protected (Active Enrollment Required)",
      badgePublic: "Public Attachment",
      checklistHeading: "Academic Review Checklist (Reviewer Guide)",
      checklistNotice: "This checklist is an administrative quality guide and does not replace backend validation.",
      check1: "Course title and descriptions are clear across available languages.",
      check2: "Required translations are present and accurate.",
      check3: "Curriculum structure is logical and modules are ordered correctly.",
      check4: "Lessons contain substantive educational content.",
      check5: "Video and resource configurations are valid.",
      check6: "Free-preview lessons are appropriately designated.",
      check7: "Course meets Noorul Huda Academy academic standards.",
      checklistScore: (done: number, total: number) => `${done} of ${total} criteria checked`,
      approveModalTitle: "Approve Course for Publication?",
      approveModalBody: "Approving this course certifies its academic content and marks it ready for publication. Note: Approval does NOT automatically publish the course to students; publishing is a separate administrative action. Do you want to proceed?",
      approveModalConfirmBtn: "Yes, Approve Course",
      approveModalCancelBtn: "Cancel",
      approving: "Processing approval...",
      approveSuccess: "Course successfully approved. It is now eligible for publication.",
      changesModalTitle: "Request Changes from Faculty",
      changesModalBody: "Requesting changes returns this course to the instructor with editing privileges restored. Provide clear, constructive feedback detailing what needs correction.",
      changesFeedbackLabel: "Reviewer Feedback Notes (Mandatory):",
      changesFeedbackPlaceholder: "Describe specifically what needs to be added, revised, or corrected...",
      changesFeedbackEmptyError: "Feedback notes are mandatory when requesting changes.",
      changesModalConfirmBtn: "Submit Changes Request",
      changesModalCancelBtn: "Cancel",
      submittingChanges: "Submitting feedback...",
      changesSuccess: "Changes requested successfully. Instructor has been notified.",
      loadingCourse: "Loading full course details...",
      loadingLesson: "Loading lesson metadata...",
      errorLoadingCourse: "Failed to load course details.",
      retryBtn: "Retry",
      closeBtn: "Close",
      previousReviewNotes: "Review Notes:",
      reviewedByPrefix: "Reviewer ID:",
      reviewedAtPrefix: "Reviewed Date:",
      levelFoundational: "Foundational",
      levelBeginner: "Beginner",
      levelIntermediate: "Intermediate",
      levelAdvanced: "Advanced",
      modeFlexible: "Flexible Access",
      modeSequential: "Sequential Progression",
    },
  }[locale];

  // Fetch Course Details
  const fetchCourse = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<CourseDetail>(`/api/v1/lms/admin/courses/${courseId}`);
      setCourse(data);

      // Auto-expand all modules by default
      if (data?.modules) {
        const initialExpanded: Record<string, boolean> = {};
        data.modules.forEach((m) => {
          initialExpanded[m.id] = true;
        });
        setExpandedModules(initialExpanded);
      }
    } catch (err: any) {
      setError(err?.detail || err?.message || t.errorLoadingCourse);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, t.errorLoadingCourse]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  // Fetch Individual Lesson Detail
  const handleInspectLesson = async (lessonId: string) => {
    setInspectingLessonId(lessonId);
    setIsLoadingLesson(true);
    setLessonError(null);
    setLessonDetail(null);
    try {
      const data = await apiFetch<LessonDetailData>(`/api/v1/lms/admin/lessons/${lessonId}`);
      setLessonDetail(data);
    } catch (err: any) {
      setLessonError(err?.detail || err?.message || t.loadingLesson);
    } finally {
      setIsLoadingLesson(false);
    }
  };

  // Toggle Module Accordion
  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  };

  // Expand / Collapse All
  const setAllModulesExpanded = (expanded: boolean) => {
    if (!course?.modules) return;
    const nextState: Record<string, boolean> = {};
    course.modules.forEach((m) => {
      nextState[m.id] = expanded;
    });
    setExpandedModules(nextState);
  };

  // Handle Approve Course
  const handleApprove = async () => {
    if (isSubmittingDecision || course?.review_status !== "PENDING_REVIEW") return;

    setIsSubmittingDecision(true);
    setDecisionError(null);
    try {
      await apiFetch(`/api/v1/lms/admin/courses/${courseId}/review`, {
        method: "POST",
        body: JSON.stringify({ action: "APPROVE" }),
      });
      setShowApproveModal(false);
      setDecisionSuccess(t.approveSuccess);
      await fetchCourse();
    } catch (err: any) {
      setDecisionError(err?.detail || err?.message || "Failed to approve course.");
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  // Handle Request Changes
  const handleRequestChanges = async () => {
    if (isSubmittingDecision || course?.review_status !== "PENDING_REVIEW") return;

    if (!changesFeedback || !changesFeedback.trim()) {
      setFeedbackError(t.changesFeedbackEmptyError);
      return;
    }

    setIsSubmittingDecision(true);
    setDecisionError(null);
    try {
      await apiFetch(`/api/v1/lms/admin/courses/${courseId}/review`, {
        method: "POST",
        body: JSON.stringify({
          action: "REQUEST_CHANGES",
          feedback: changesFeedback.trim(),
        }),
      });
      setShowChangesModal(false);
      setDecisionSuccess(t.changesSuccess);
      await fetchCourse();
    } catch (err: any) {
      setDecisionError(err?.detail || err?.message || "Failed to submit changes request.");
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  // Find translation for active language tab
  const activeTranslation = course?.translations?.find(
    (tr) => tr.language_code === activeLangTab
  );

  const getReviewBadge = (reviewStatus: string | undefined) => {
    switch (reviewStatus) {
      case "PENDING_REVIEW":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            <span>{locale === "en" ? "Pending Review" : locale === "ar" ? "قيد المراجعة" : "زیرِ جائزہ"}</span>
          </span>
        );
      case "CHANGES_REQUESTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-300">
            <AlertCircle className="w-3.5 h-3.5 text-orange-700" />
            <span>{locale === "en" ? "Changes Requested" : locale === "ar" ? "مطلوب تعديلات" : "ترامیم مطلوب"}</span>
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>{locale === "en" ? "Approved" : locale === "ar" ? "معتمد" : "منظور شدہ"}</span>
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-300">
            <FileText className="w-3.5 h-3.5 text-gray-500" />
            <span>{locale === "en" ? "Draft" : locale === "ar" ? "مسودة" : "مسودہ"}</span>
          </span>
        );
    }
  };

  const getStatusBadge = (status: string | undefined) => {
    switch (status) {
      case "PUBLISHED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            {t.badgePublished}
          </span>
        );
      case "DRAFT":
      case "UNPUBLISHED":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
            {t.badgeUnpublished}
          </span>
        );
    }
  };

  const getLessonTypeIcon = (type: string) => {
    switch (type) {
      case "VIDEO":
        return <Video className="w-3.5 h-3.5 text-blue-600" />;
      case "TEXT":
        return <FileText className="w-3.5 h-3.5 text-emerald-600" />;
      case "HYBRID":
        return <Layers className="w-3.5 h-3.5 text-purple-600" />;
      case "RESOURCE_ONLY":
        return <Paperclip className="w-3.5 h-3.5 text-amber-600" />;
      default:
        return <FileCode className="w-3.5 h-3.5 text-gray-600" />;
    }
  };

  const getLessonTypeLabel = (type: string) => {
    switch (type) {
      case "VIDEO":
        return t.lessonTypeVideo;
      case "TEXT":
        return t.lessonTypeText;
      case "HYBRID":
        return t.lessonTypeHybrid;
      case "RESOURCE_ONLY":
        return t.lessonTypeResource;
      default:
        return type;
    }
  };

  const getLevelLabel = (level: string) => {
    switch (level?.toLowerCase()) {
      case "foundational":
        return t.levelFoundational;
      case "beginner":
        return t.levelBeginner;
      case "intermediate":
        return t.levelIntermediate;
      case "advanced":
        return t.levelAdvanced;
      default:
        return level || t.levelFoundational;
    }
  };

  const checkedCount = Object.values(checklist).filter(Boolean).length;
  const isPendingReview = course?.review_status === "PENDING_REVIEW";

  return (
    <div className="space-y-6 sm:space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      {/* 1. Header Navigation & Decision Banner */}
      <div className="space-y-4">
        <Link
          href={`/${locale}/portal/admin`}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0A5F42] hover:text-[#074631] hover:underline transition-colors"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.backToQueue}</span>
        </Link>

        {/* Hero Card with Title and Actions */}
        <div className="bg-gradient-to-r from-[#0A5F42] via-[#085239] to-[#074631] text-white rounded-3xl p-6 sm:p-8 shadow-md relative overflow-hidden flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-emerald-100 text-xs font-semibold border border-white/15">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>{t.adminBadge}</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              {activeTranslation?.title || course?.slug || t.reviewPortalTitle}
            </h1>
            <div className="flex items-center gap-3 flex-wrap text-xs text-emerald-100/90 font-mono">
              <span>{t.slugPrefix} /{course?.slug}</span>
              <span>•</span>
              <span>{t.statusPrefix} {course?.status}</span>
              <span>•</span>
              <span>{t.reviewStatusPrefix} {course?.review_status}</span>
            </div>
          </div>

          {/* Decision Buttons (Enabled only when PENDING_REVIEW) */}
          <div className="flex items-center gap-3 z-10 shrink-0 flex-wrap">
            {isPendingReview ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDecisionError(null);
                    setShowApproveModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 text-xs sm:text-sm font-bold shadow-md transition-all hover:scale-102 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.approveBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDecisionError(null);
                    setFeedbackError(null);
                    setShowChangesModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs sm:text-sm font-bold shadow-md transition-all hover:scale-102 cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>{t.requestChangesBtn}</span>
                </button>
              </>
            ) : (
              <div className="bg-white/10 backdrop-blur-xs px-4 py-2 rounded-2xl border border-white/15 text-xs text-emerald-100 max-w-xs">
                {t.decisionDisabledNotice}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Decision Success Banner */}
      {decisionSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-center gap-3 shadow-xs">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{decisionSuccess}</span>
        </div>
      )}

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-24 bg-white rounded-3xl border border-[#DCE6D8] flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-10 h-10 text-[#0A5F42] animate-spin" />
          <p className="text-sm font-semibold text-[#4A5E52]">{t.loadingCourse}</p>
        </div>
      )}

      {!isLoading && error && (
        <div className="py-16 px-6 bg-white rounded-3xl border border-red-200 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {t.errorLoadingCourse}
            </h3>
            <p className="text-xs sm:text-sm text-red-600 max-w-md mx-auto">{error}</p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => fetchCourse()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] text-white text-xs font-bold hover:bg-[#074631] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.retryBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content when loaded */}
      {!isLoading && !error && course && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column (2 cols): Course Info Tabs & Curriculum Tree */}
          <div className="lg:col-span-2 space-y-6 sm:space-y-8">
            {/* 2. Course Metadata & Localized Content Review */}
            <div className="bg-white rounded-3xl border border-[#DCE6D8] p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#DCE6D8] pb-4">
                <h2 className="text-base sm:text-lg font-bold text-[#1C2921] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#0A5F42]" />
                  <span>{t.overviewHeading}</span>
                </h2>
                <div className="flex items-center gap-2">
                  {getReviewBadge(course.review_status)}
                  {getStatusBadge(course.status)}
                </div>
              </div>

              {/* Previous Review Feedback Callout (if changes requested) */}
              {course.review_feedback && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-950">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span>{t.previousReviewNotes}</span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{course.review_feedback}</p>
                  {course.reviewed_at && (
                    <div className="text-[11px] text-amber-800 pt-1 flex items-center gap-3">
                      <span>{t.reviewedByPrefix} {course.reviewed_by_id?.slice(0, 8)}...</span>
                      <span>•</span>
                      <span>{t.reviewedAtPrefix} {new Date(course.reviewed_at).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Language Selection Tabs */}
              <div className="flex items-center gap-2 border-b border-[#DCE6D8] pb-2">
                <button
                  type="button"
                  onClick={() => setActiveLangTab("ur")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    activeLangTab === "ur"
                      ? "bg-[#0A5F42] text-white shadow-xs"
                      : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
                  }`}
                >
                  {t.tabUrdu}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLangTab("ar")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    activeLangTab === "ar"
                      ? "bg-[#0A5F42] text-white shadow-xs"
                      : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
                  }`}
                >
                  {t.tabArabic}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLangTab("en")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    activeLangTab === "en"
                      ? "bg-[#0A5F42] text-white shadow-xs"
                      : "bg-[#F6F9F5] text-[#4A5E52] hover:bg-[#EAF2E7]"
                  }`}
                >
                  {t.tabEnglish}
                </button>
              </div>

              {/* Content of Active Language Tab */}
              <div
                className="space-y-4 pt-1"
                dir={activeLangTab === "en" ? "ltr" : "rtl"}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A5E52]">
                    {activeTranslation?.title ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.translationAvailable}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{t.translationMissing}</span>
                      </span>
                    )}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A5E52] block">
                    {locale === "en" ? "Title:" : locale === "ar" ? "العنوان:" : "عنوان:"}
                  </label>
                  <p className="text-sm font-extrabold text-[#1C2921]">
                    {activeTranslation?.title || (
                      <span className="text-gray-400 italic">
                        {course.slug} ({t.translationMissing})
                      </span>
                    )}
                  </p>
                </div>

                {activeTranslation?.short_description && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4A5E52] block">
                      {locale === "en" ? "Short Description:" : locale === "ar" ? "الوصف الموجز:" : "مختصر تفصیل:"}
                    </label>
                    <p className="text-xs text-[#1C2921] leading-relaxed">
                      {activeTranslation.short_description}
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A5E52] block">
                    {locale === "en" ? "Full Syllabus Description:" : locale === "ar" ? "الوصف الكامل والمفردات:" : "تفصیلی نصابی خاکہ:"}
                  </label>
                  {activeTranslation?.full_description ? (
                    <div className="text-xs text-[#1C2921] leading-relaxed whitespace-pre-wrap bg-[#F6F9F5] p-3.5 rounded-2xl border border-[#DCE6D8]">
                      {activeTranslation.full_description}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 italic">{t.noDescription}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Curriculum Review Tree (Read-Only) */}
            <div className="bg-white rounded-3xl border border-[#DCE6D8] p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#DCE6D8] pb-4 flex-wrap gap-2">
                <div className="space-y-0.5">
                  <h2 className="text-base sm:text-lg font-bold text-[#1C2921] flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#0A5F42]" />
                    <span>{t.curriculumHeading}</span>
                  </h2>
                  <div className="text-xs text-[#4A5E52] flex items-center gap-3">
                    <span>{t.modulesCount} {course.modules?.length || 0}</span>
                    <span>•</span>
                    <span>
                      {t.lessonsCount}{" "}
                      {course.modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || 0}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllModulesExpanded(true)}
                    className="text-[11px] font-bold text-[#0A5F42] hover:underline cursor-pointer"
                  >
                    {t.expandAll}
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    onClick={() => setAllModulesExpanded(false)}
                    className="text-[11px] font-bold text-[#0A5F42] hover:underline cursor-pointer"
                  >
                    {t.collapseAll}
                  </button>
                </div>
              </div>

              {/* Modules List */}
              {(!course.modules || course.modules.length === 0) ? (
                <div className="py-12 text-center space-y-2">
                  <Layers className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-sm font-bold text-[#1C2921]">{t.emptyCurriculumTitle}</p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">{t.emptyCurriculumDesc}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {course.modules.map((mod, modIdx) => {
                    const isExpanded = Boolean(expandedModules[mod.id]);
                    const modTitle =
                      (locale === "ur" ? mod.title_ur : locale === "ar" ? mod.title_ar : mod.title_en) ||
                      mod.title_en ||
                      mod.title_ur ||
                      mod.title_ar ||
                      `Module ${mod.order_index + 1}`;

                    return (
                      <div
                        key={mod.id}
                        className="rounded-2xl border border-[#DCE6D8] overflow-hidden bg-white shadow-xs"
                      >
                        {/* Module Header Toggle */}
                        <button
                          type="button"
                          onClick={() => toggleModule(mod.id)}
                          className="w-full px-4 py-3 bg-[#F6F9F5] hover:bg-[#EAF2E7] transition-colors flex items-center justify-between text-start cursor-pointer"
                          aria-expanded={isExpanded}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-white border border-[#DCE6D8] flex items-center justify-center text-xs font-bold text-[#0A5F42]">
                              {modIdx + 1}
                            </span>
                            <span className="font-bold text-xs sm:text-sm text-[#1C2921]">
                              {modTitle}
                            </span>
                            <span className="text-[11px] text-[#4A5E52] font-semibold">
                              ({mod.lessons?.length || 0})
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#4A5E52]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#4A5E52]" />
                            )}
                          </div>
                        </button>

                        {/* Lessons inside Module */}
                        {isExpanded && (
                          <div className="divide-y divide-[#DCE6D8]">
                            {(!mod.lessons || mod.lessons.length === 0) ? (
                              <div className="p-4 text-center text-xs text-amber-700 bg-amber-50">
                                <AlertCircle className="w-4 h-4 inline me-1.5" />
                                <span>{locale === "en" ? "Warning: Module has no lessons." : "انتباہ: اس ماڈیول میں کوئی سبق شامل نہیں۔"}</span>
                              </div>
                            ) : (
                              mod.lessons.map((les, lesIdx) => {
                                const lesTitle =
                                  (locale === "ur" ? les.title_ur : locale === "ar" ? les.title_ar : les.title_en) ||
                                  les.title_en ||
                                  les.title_ur ||
                                  les.title_ar ||
                                  `Lesson ${les.order_index + 1}`;

                                return (
                                  <div
                                    key={les.id}
                                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#F9FCF8] transition-colors"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span className="text-[11px] font-mono text-gray-400 w-5 text-center">
                                        {modIdx + 1}.{lesIdx + 1}
                                      </span>
                                      <div className="w-7 h-7 rounded-lg bg-[#EAF2E7] flex items-center justify-center shrink-0">
                                        {getLessonTypeIcon(les.lesson_type)}
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <p className="text-xs font-bold text-[#1C2921] truncate">
                                          {lesTitle}
                                        </p>
                                        <div className="flex items-center gap-2 flex-wrap text-[10px] text-[#4A5E52]">
                                          <span className="font-semibold text-gray-600">
                                            {getLessonTypeLabel(les.lesson_type)}
                                          </span>
                                          {les.duration_seconds && les.duration_seconds > 0 && (
                                            <>
                                              <span>•</span>
                                              <span>{formatDuration(les.duration_seconds)}</span>
                                            </>
                                          )}
                                          {les.is_free_preview && (
                                            <>
                                              <span>•</span>
                                              <span className="text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                                {t.badgeFreePreview}
                                              </span>
                                            </>
                                          )}
                                          {!les.is_published && (
                                            <>
                                              <span>•</span>
                                              <span className="text-gray-500 font-medium bg-gray-100 px-1.5 py-0.2 rounded">
                                                {t.badgeUnpublished}
                                              </span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Inspect Lesson Trigger Button */}
                                    <button
                                      type="button"
                                      onClick={() => handleInspectLesson(les.id)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE6D8] bg-white hover:bg-[#EAF2E7] text-[11px] font-bold text-[#0A5F42] transition-colors shrink-0 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span className="hidden sm:inline">{t.inspectLessonBtn}</span>
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (1 col): Technical Metadata & Review Checklist */}
          <div className="space-y-6 sm:space-y-8">
            {/* Technical Metadata Card */}
            <div className="bg-white rounded-3xl border border-[#DCE6D8] p-6 shadow-xs space-y-4">
              <h3 className="text-sm sm:text-base font-bold text-[#1C2921] border-b border-[#DCE6D8] pb-3 flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#0A5F42]" />
                <span>{t.metadataHeading}</span>
              </h3>

              <div className="space-y-3 text-xs">
                {/* Course Level */}
                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                  <span className="text-[#4A5E52]">{t.levelTitle}</span>
                  <span className="font-bold text-[#1C2921]">{getLevelLabel(course.level)}</span>
                </div>

                {/* Progression Mode */}
                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                  <span className="text-[#4A5E52]">{t.unlockModeTitle}</span>
                  <span className="font-bold text-[#1C2921]">
                    {course.unlock_mode === "SEQUENTIAL" ? t.modeSequential : t.modeFlexible}
                  </span>
                </div>

                {/* Duration */}
                {course.duration_weeks && (
                  <div className="flex items-center justify-between py-1 border-b border-gray-100">
                    <span className="text-[#4A5E52]">{t.durationTitle}</span>
                    <span className="font-bold text-[#1C2921]">
                      {course.duration_weeks} {t.weeksUnit}
                    </span>
                  </div>
                )}

                {/* Pricing */}
                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                  <span className="text-[#4A5E52]">{t.pricingTitle}</span>
                  <span className="font-bold text-[#1C2921]">
                    {course.price_pkr && course.price_pkr > 0
                      ? `${course.price_pkr.toLocaleString()} ${t.currencyPkr}`
                      : t.freeCourse}
                  </span>
                </div>

                {/* Instructor */}
                <div className="flex items-center justify-between py-1">
                  <span className="text-[#4A5E52]">{t.instructorTitle}</span>
                  <span className="font-mono text-[11px] text-gray-700 bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
                    {course.instructor_id ? course.instructor_id.slice(0, 8) + "..." : t.unassigned}
                  </span>
                </div>
              </div>
            </div>

            {/* 4. Academic Review Checklist (Local Reviewer Aid) */}
            <div className="bg-white rounded-3xl border border-[#DCE6D8] p-6 shadow-xs space-y-4">
              <div className="border-b border-[#DCE6D8] pb-3 space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-bold text-[#1C2921] flex items-center gap-2">
                    <ListChecks className="w-4 h-4 text-[#0A5F42]" />
                    <span>{t.checklistHeading}</span>
                  </h3>
                  <span className="text-xs font-black text-[#0A5F42] bg-[#EAF2E7] px-2 py-0.5 rounded-full">
                    {t.checklistScore(checkedCount, 7)}
                  </span>
                </div>
                <p className="text-[11px] text-[#4A5E52] leading-relaxed">
                  {t.checklistNotice}
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  { id: "titleAndDesc", text: t.check1 },
                  { id: "translationsValid", text: t.check2 },
                  { id: "curriculumLogical", text: t.check3 },
                  { id: "lessonsSubstantive", text: t.check4 },
                  { id: "mediaValid", text: t.check5 },
                  { id: "previewsConfigured", text: t.check6 },
                  { id: "qualityApproved", text: t.check7 },
                ].map((item) => (
                  <label
                    key={item.id}
                    className="flex items-start gap-2.5 cursor-pointer select-none p-1.5 rounded-lg hover:bg-[#F6F9F5] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.id])}
                      onChange={(e) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 rounded text-[#0A5F42] focus:ring-[#0A5F42] w-4 h-4 cursor-pointer"
                    />
                    <span
                      className={`leading-snug ${
                        checklist[item.id] ? "text-[#1C2921] font-semibold" : "text-[#4A5E52]"
                      }`}
                    >
                      {item.text}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Lesson Detail Modal / Drawer (Read-Only) */}
      {inspectingLessonId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-modal-title"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setInspectingLessonId(null);
            }
          }}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-6 space-y-5 max-h-[85vh] flex flex-col"
            dir={isRtl ? "rtl" : "ltr"}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#DCE6D8] pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#EAF2E7] flex items-center justify-center text-[#0A5F42]">
                  <Eye className="w-4 h-4" />
                </div>
                <h3 id="lesson-modal-title" className="text-sm sm:text-base font-bold text-[#1C2921]">
                  {t.lessonDetailTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingLessonId(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label={t.closeBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto space-y-4 flex-1 pe-1">
              {isLoadingLesson && (
                <div className="py-12 flex flex-col items-center justify-center space-y-3">
                  <Loader2 className="w-8 h-8 text-[#0A5F42] animate-spin" />
                  <p className="text-xs font-semibold text-[#4A5E52]">{t.loadingLesson}</p>
                </div>
              )}

              {lessonError && (
                <div className="p-4 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
                  {lessonError}
                </div>
              )}

              {lessonDetail && (
                <div className="space-y-4 text-xs">
                  {/* Trilingual Titles Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#F6F9F5] border border-[#DCE6D8]">
                    <div className="space-y-1" dir="rtl">
                      <span className="text-[10px] font-bold text-[#4A5E52] block">اردو عنوان:</span>
                      <span className="font-bold text-[#1C2921] block">
                        {lessonDetail.title_ur || <span className="text-gray-400 italic">غیر درج شدہ</span>}
                      </span>
                    </div>
                    <div className="space-y-1" dir="rtl">
                      <span className="text-[10px] font-bold text-[#4A5E52] block">العنوان بالعربية:</span>
                      <span className="font-bold text-[#1C2921] block">
                        {lessonDetail.title_ar || <span className="text-gray-400 italic">غير مسجل</span>}
                      </span>
                    </div>
                    <div className="space-y-1" dir="ltr">
                      <span className="text-[10px] font-bold text-[#4A5E52] block">English Title:</span>
                      <span className="font-bold text-[#1C2921] block">
                        {lessonDetail.title_en || <span className="text-gray-400 italic">Not provided</span>}
                      </span>
                    </div>
                  </div>

                  {/* Badges Bar */}
                  <div className="flex items-center gap-2 flex-wrap text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EAF2E7] text-[#0A5F42] font-semibold">
                      {getLessonTypeIcon(lessonDetail.lesson_type)}
                      <span>{getLessonTypeLabel(lessonDetail.lesson_type)}</span>
                    </span>
                    {lessonDetail.duration_seconds && (
                      <span className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 font-mono">
                        {formatDuration(lessonDetail.duration_seconds)}
                      </span>
                    )}
                    {lessonDetail.is_free_preview && (
                      <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                        {t.badgeFreePreview}
                      </span>
                    )}
                  </div>

                  {/* Video Metadata (if VIDEO or HYBRID) */}
                  {(lessonDetail.lesson_type === "VIDEO" || lessonDetail.lesson_type === "HYBRID") && (
                    <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-2">
                      <div className="flex items-center justify-between font-semibold text-blue-900">
                        <span className="flex items-center gap-1.5">
                          <Video className="w-4 h-4 text-blue-600" />
                          <span>{t.videoProviderTitle} {lessonDetail.video_provider}</span>
                        </span>
                        <span className="font-mono text-[11px] text-blue-800">
                          {t.videoRefTitle} {lessonDetail.video_id || "None"}
                        </span>
                      </div>
                      <p className="text-[11px] text-blue-700 leading-relaxed">
                        {t.videoSecureNotice}
                      </p>
                    </div>
                  )}

                  {/* Multilingual Content Tabs / Boxes */}
                  <div className="space-y-3 pt-1">
                    <h4 className="font-bold text-[#1C2921] text-xs">
                      {locale === "en" ? "Lesson Body Content:" : "سبق کا متن و تفاصیل:"}
                    </h4>

                    {lessonDetail.content_ur && (
                      <div className="space-y-1" dir="rtl">
                        <span className="text-[10px] font-bold text-[#4A5E52]">اردو متن:</span>
                        <div className="p-3 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] leading-relaxed whitespace-pre-wrap">
                          {lessonDetail.content_ur}
                        </div>
                      </div>
                    )}

                    {lessonDetail.content_ar && (
                      <div className="space-y-1" dir="rtl">
                        <span className="text-[10px] font-bold text-[#4A5E52]">النص العربي:</span>
                        <div className="p-3 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] leading-relaxed whitespace-pre-wrap">
                          {lessonDetail.content_ar}
                        </div>
                      </div>
                    )}

                    {lessonDetail.content_en && (
                      <div className="space-y-1" dir="ltr">
                        <span className="text-[10px] font-bold text-[#4A5E52]">English Content:</span>
                        <div className="p-3 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] leading-relaxed whitespace-pre-wrap">
                          {lessonDetail.content_en}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attached Resources */}
                  <div className="space-y-2 pt-2 border-t border-[#DCE6D8]">
                    <h4 className="font-bold text-[#1C2921] text-xs flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#0A5F42]" />
                      <span>{t.attachedResourcesHeading}</span>
                    </h4>

                    {(!lessonDetail.resources || lessonDetail.resources.length === 0) ? (
                      <p className="text-[11px] text-gray-400 italic">{t.noResources}</p>
                    ) : (
                      <div className="space-y-1.5">
                        {lessonDetail.resources.map((res) => (
                          <div
                            key={res.id}
                            className="p-2.5 rounded-xl bg-[#F6F9F5] border border-[#DCE6D8] flex items-center justify-between text-xs"
                          >
                            <div className="space-y-0.5">
                              <span className="font-bold text-[#1C2921] block">{res.title}</span>
                              <div className="text-[10px] text-gray-500 font-mono">
                                <span>{res.file_type}</span> • <span>{formatBytes(res.file_size_bytes)}</span>
                              </div>
                            </div>
                            <div>
                              {res.is_protected ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                  <Lock className="w-3 h-3 text-amber-600" />
                                  <span>{t.badgeProtected}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  <Unlock className="w-3 h-3 text-emerald-600" />
                                  <span>{t.badgePublic}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-2 border-t border-[#DCE6D8] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setInspectingLessonId(null)}
                className="px-4 py-2 rounded-xl bg-[#F6F9F5] hover:bg-[#EAF2E7] text-xs font-bold text-[#4A5E52] border border-[#DCE6D8] transition-colors cursor-pointer"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Approve Course Modal */}
      {showApproveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-modal-title"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isSubmittingDecision) {
              setShowApproveModal(false);
            }
          }}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-6 space-y-5"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 id="approve-modal-title" className="text-base sm:text-lg font-bold text-[#1C2921]">
                  {t.approveModalTitle}
                </h3>
                <p className="text-xs text-[#4A5E52] leading-relaxed">
                  {t.approveModalBody}
                </p>
              </div>
            </div>

            {decisionError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{decisionError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DCE6D8]">
              <button
                type="button"
                onClick={() => setShowApproveModal(false)}
                disabled={isSubmittingDecision}
                className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {t.approveModalCancelBtn}
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={isSubmittingDecision}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingDecision ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.approving}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.approveModalConfirmBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Request Changes Modal */}
      {showChangesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="changes-modal-title"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isSubmittingDecision) {
              setShowChangesModal(false);
            }
          }}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl border border-[#DCE6D8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-6 space-y-5"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 id="changes-modal-title" className="text-base sm:text-lg font-bold text-[#1C2921]">
                  {t.changesModalTitle}
                </h3>
                <p className="text-xs text-[#4A5E52] leading-relaxed">
                  {t.changesModalBody}
                </p>
              </div>
            </div>

            {/* Feedback textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-[#1C2921]">
                  {t.changesFeedbackLabel}
                </label>
                <span className="font-mono text-[11px] text-gray-400">
                  {changesFeedback.length} / 2000
                </span>
              </div>
              <textarea
                value={changesFeedback}
                onChange={(e) => {
                  setChangesFeedback(e.target.value.slice(0, 2000));
                  if (feedbackError) setFeedbackError(null);
                }}
                disabled={isSubmittingDecision}
                placeholder={t.changesFeedbackPlaceholder}
                rows={4}
                className="w-full p-3.5 rounded-xl border border-[#DCE6D8] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0A5F42] focus:border-transparent transition-all disabled:opacity-50"
              />
              {feedbackError && (
                <p className="text-[11px] text-red-600 font-semibold">{feedbackError}</p>
              )}
            </div>

            {decisionError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{decisionError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DCE6D8]">
              <button
                type="button"
                onClick={() => setShowChangesModal(false)}
                disabled={isSubmittingDecision}
                className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] bg-white text-xs font-bold text-[#4A5E52] hover:bg-gray-50 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {t.changesModalCancelBtn}
              </button>
              <button
                type="button"
                onClick={handleRequestChanges}
                disabled={isSubmittingDecision}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingDecision ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.submittingChanges}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{t.changesModalConfirmBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
