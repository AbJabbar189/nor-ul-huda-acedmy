export type Locale = "ur" | "ar" | "en";

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export interface CourseData {
  id: string;
  slug: string;
  title: string;
  category: string;
  level: string;
  duration: string;
  badge: string;
  description: string;
  highlights: string[];
  statusNotice: string;
  isDraft: boolean;
  syllabusModules?: {
    moduleNumber: number;
    title: string;
    description: string;
    topics: string[];
  }[];
  learningOutcomes?: string[];
}

export interface LmsCategoryPublic {
  id: string;
  slug: string;
  title_ur: string;
  title_ar: string;
  title_en: string;
  title?: string;
}

export interface LmsCourseListItem {
  id: string;
  slug: string;
  title: string;
  title_ur?: string | null;
  title_ar?: string | null;
  title_en?: string | null;
  short_description?: string | null;
  category?: LmsCategoryPublic | null;
  level: string;
  duration_weeks?: number | null;
  price_pkr?: number | null;
  discount_price_pkr?: number | null;
  currency: string;
  instructor_name?: string | null;
  modules_count: number;
  lessons_count: number;
  has_free_preview: boolean;
  unlock_mode: string;
  available_locales: string[];
  created_at?: string | null;
}

export interface LmsCourseListResponse {
  items: LmsCourseListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface LmsLessonOutlinePublic {
  id: string;
  order_index: number;
  title: string;
  title_ur?: string;
  title_ar?: string;
  title_en?: string;
  lesson_type: "VIDEO" | "TEXT" | "HYBRID" | "RESOURCE_ONLY" | string;
  duration_seconds: number;
  is_free_preview: boolean;
}

export interface LmsModuleOutlinePublic {
  id: string;
  order_index: number;
  title: string;
  title_ur?: string;
  title_ar?: string;
  title_en?: string;
  lessons: LmsLessonOutlinePublic[];
}

export interface LmsCourseDetailPublic {
  id: string;
  slug: string;
  title: string;
  title_ur?: string | null;
  title_ar?: string | null;
  title_en?: string | null;
  short_description?: string | null;
  full_description?: string | null;
  highlights: string[];
  category?: LmsCategoryPublic | null;
  level: string;
  duration_weeks?: number | null;
  price_pkr?: number | null;
  discount_price_pkr?: number | null;
  currency: string;
  instructor_name?: string | null;
  unlock_mode: string;
  total_modules: number;
  total_lessons: number;
  has_free_preview: boolean;
  available_locales: string[];
  created_at?: string | null;
  modules: LmsModuleOutlinePublic[];
}

export interface ResourceItem {
  id: string;
  title: string;
  category: string;
  description: string;
  badge: string;
  isUpcoming: boolean;
}

export interface ArticleItem {
  slug: string;
  title: string;
  category: string;
  summary: string;
  readTime: string;
  isDraft: boolean;
  content: string[];
}

export interface FaqItem {
  question: string;
  answer: string;
  category: string;
}

export interface Dictionary {
  locale: Locale;
  direction: "rtl" | "ltr";
  site: {
    academyName: string;
    academyNameArabic: string;
    tagline: string;
    description: string;
  };
  nav: {
    home: string;
    courses: string;
    about: string;
    methodology: string;
    teachers: string;
    resources: string;
    blog: string;
    testimonials: string;
    contact: string;
    faq: string;
    studentPortal: string;
    whatsappConsult: string;
  };
  statsSection?: {
    badge: string;
    title: string;
    subtitle: string;
    stats: {
      id: string;
      targetNumber: number;
      suffix: string;
      label: string;
      description: string;
      icon: "students" | "courses" | "faculty" | "success" | "sessions";
    }[];
  };
  hero: {
    badge: string;
    heading: string;
    subheading: string;
    exploreBtn: string;
    whatsappBtn: string;
    trustFeatures: {
      feature1: string;
      feature2: string;
      feature3: string;
    };
  };
  coursesSection: {
    badge: string;
    title: string;
    description: string;
    draftNotice: string;
    viewDetailsBtn: string;
    courses: CourseData[];
  };
  aboutSection: {
    badge: string;
    title: string;
    p1: string;
    p2: string;
    pillars: {
      title: string;
      description: string;
    }[];
  };
  methodologySection: {
    badge: string;
    title: string;
    description: string;
    steps: {
      number: string;
      title: string;
      desc: string;
    }[];
  };
  facultySection: {
    badge: string;
    title: string;
    description: string;
    transparencyNote: string;
  };
  resourcesSection: {
    badge: string;
    title: string;
    description: string;
    upcomingResources: {
      title: string;
      desc: string;
      badge: string;
    }[];
  };
  testimonialsSection: {
    badge: string;
    title: string;
    description: string;
    commitmentNotice: string;
  };
  ctaSection: {
    title: string;
    description: string;
    whatsappButton: string;
    quickNotice: string;
  };
  footer: {
    aboutAcademy: string;
    quickLinks: string;
    academicPrograms: string;
    contactInfo: string;
    copyright: string;
    privacy: string;
    terms: string;
    faq: string;
    blog: string;
  };
  // Dedicated Pages
  aboutPage: {
    badge: string;
    title: string;
    subtitle: string;
    visionTitle: string;
    visionText: string;
    missionTitle: string;
    missionText: string;
    philosophyTitle: string;
    philosophyNotice: string; // "Proposed concepts pending academy-owner approval"
    pillars: {
      title: string;
      description: string;
      status: string;
    }[];
    governanceTitle: string;
    governanceText: string;
    governanceNotice: string;
    director?: {
      badge: string;
      name: string;
      nameArabic?: string;
      role: string;
      title: string;
      message: string;
      credentials: string[];
      imageAlt: string;
    };
  };
  teachersPage: {
    badge: string;
    title: string;
    subtitle: string;
    honestyNotice: string; // Explains zero-fabrication policy
    director?: {
      badge: string;
      name: string;
      nameArabic?: string;
      role: string;
      title: string;
      message: string;
      credentials: string[];
      imageAlt: string;
    };
    criteriaTitle: string;
    criteriaSubtitle: string;
    criteriaList: {
      title: string;
      desc: string;
    }[];
    placeholderTitle: string;
    placeholderDesc: string;
    joinTitle: string;
    joinDesc: string;
    joinCta: string;
  };
  coursesPage: {
    badge: string;
    title: string;
    subtitle: string;
    draftBanner: string;
    searchPlaceholder: string;
    allCategories: string;
    allLevels: string;
    viewCourseBtn: string;
    preRegisterBtn: string;
    freeBadge?: string;
    freePreviewBadge?: string;
    durationWeeks?: string;
    modulesCount?: string;
    lessonsCount?: string;
    instructor?: string;
    noCoursesFound?: string;
    noCoursesDesc?: string;
    errorLoading?: string;
    retryBtn?: string;
    previousPage?: string;
    nextPage?: string;
    pageOf?: string;
    showingCourses?: string;
  };
  courseDetailPage: {
    draftNotice: string;
    curriculumTitle: string;
    curriculumNotice: string;
    outcomesTitle: string;
    prerequisitesTitle: string;
    prerequisitesPending: string;
    admissionsNotice: string;
    inquireBtn: string;
    whatsappBtn: string;
    backToCourses: string;
    freeBadge?: string;
    freePreviewBadge?: string;
    durationWeeks?: string;
    modulesCount?: string;
    lessonsCount?: string;
    instructor?: string;
    tuition?: string;
    courseNotFoundTitle?: string;
    courseNotFoundDesc?: string;
    emptyCurriculumTitle?: string;
    emptyCurriculumDesc?: string;
    loadingCourse?: string;
    errorTitle?: string;
    errorDesc?: string;
    retryBtn?: string;
    moduleBadge?: string;
    lessonBadge?: string;
    overviewTitle?: string;
    highlightsTitle?: string;
    expandAll?: string;
    collapseAll?: string;
  };
  resourcesPage: {
    badge: string;
    title: string;
    subtitle: string;
    notice: string;
    upcomingNotice: string;
    resources: ResourceItem[];
  };
  blogPage: {
    badge: string;
    title: string;
    subtitle: string;
    editorialNotice: string;
    readTimeLabel: string;
    readMoreBtn: string;
    backToArticles: string;
    articles: ArticleItem[];
  };
  contactPage: {
    badge: string;
    title: string;
    subtitle: string;
    formTitle: string;
    formSubtitle: string;
    fullNameLabel: string;
    emailLabel: string;
    phoneLabel: string;
    typeLabel: string;
    typeGeneral: string;
    typeAdmissions: string;
    typePreReg: string;
    typeTeacher: string;
    courseLabel: string;
    courseOptional: string;
    subjectLabel: string;
    messageLabel: string;
    submitBtn: string;
    submittingBtn: string;
    successMessage: string;
    errorMessage: string;
    rateLimitMessage: string;
    channelsTitle: string;
    whatsappTitle: string;
    whatsappUnavailable: string;
    emailTitle: string;
    emailUnavailable: string;
    officeHoursTitle: string;
    officeHoursUnavailable: string;
    responseCommitmentTitle: string;
    responseCommitmentUnavailable: string;
    disclaimer: string;
  };
  faqPage: {
    badge: string;
    title: string;
    subtitle: string;
    notice: string;
    faqs: FaqItem[];
  };
  legalPages: {
    draftNotice: string;
    privacy: {
      title: string;
      subtitle: string;
      sections: {
        heading: string;
        content: string;
      }[];
    };
    terms: {
      title: string;
      subtitle: string;
      sections: {
        heading: string;
        content: string;
      }[];
    };
  };
  enrollment?: EnrollmentDictionary;
  adminPayments?: AdminPaymentsDictionary;
  studentEnrollments?: StudentEnrollmentsDictionary;
}

export interface EnrollmentDictionary {
  enrollNow: string;
  enrollFree: string;
  enrolling: string;
  continuePayment: string;
  paymentUnderReview: string;
  paymentRejectedResubmit: string;
  continueLearning: string;
  alreadyEnrolled: string;
  enrollmentSuspended: string;
  courseCompleted: string;
  checkoutTitle: string;
  payableTuition: string;
  originalPrice: string;
  discountedPrice: string;
  freeCourse: string;
  selectPaymentMethod: string;
  accountTitle: string;
  accountNumber: string;
  bankName: string;
  copy: string;
  copied: string;
  transferInstructionsTitle: string;
  step1: string;
  step2: string;
  step3: string;
  step4: string;
  transactionReferenceLabel: string;
  transactionReferencePlaceholder: string;
  uploadReceiptLabel: string;
  uploadPrompt: string;
  supportedFormats: string;
  removeFile: string;
  changeFile: string;
  submitPaymentProof: string;
  submittingProof: string;
  successTitle: string;
  successDesc: string;
  successNotice: string;
  goToStudentPortal: string;
  close: string;
  noPaymentMethods: string;
  contactAdmissions: string;
  previousRejectionNotice: string;
  pleaseResubmit: string;
  fileSizeExceeded: string;
  invalidFileType: string;
  missingReference: string;
  missingReceipt: string;
  freeEnrollmentSuccess: string;
}

export interface PaymentAccountConfigPublic {
  id: string;
  method_code: string;
  account_title: string;
  account_number_masked: string;
  account_identifier?: string | null;
  bank_name?: string | null;
  instructions_ur?: string | null;
  instructions_ar?: string | null;
  instructions_en?: string | null;
  is_active: boolean;
}

export interface EnrollmentResponseData {
  id: string;
  user_id: string;
  course_id: string;
  status: string;
  payable_amount: number;
  is_free: boolean;
  enrolled_at?: string | null;
  created_at: string;
}

export interface StudentEnrollmentCourseInfo {
  id: string;
  title: string;
  slug: string;
  category_slug?: string | null;
  level: string;
  price_pkr?: number | null;
  discount_price_pkr?: number | null;
  payable_amount: number;
  cover_image_url?: string | null;
}

export interface StudentEnrollmentData {
  id: string;
  course_id: string;
  status: string;
  enrolled_at?: string | null;
  created_at: string;
  course: StudentEnrollmentCourseInfo;
  latest_payment_status?: string | null;
  latest_payment_id?: string | null;
  latest_payment_notes?: string | null;
}

export interface PaymentSubmissionResult {
  id: string;
  user_id: string;
  course_id: string;
  enrollment_id?: string | null;
  amount_pkr: number;
  payment_method: string;
  transaction_reference: string;
  receipt_image_path?: string | null;
  status: string;
  admin_notes?: string | null;
  verified_at?: string | null;
  created_at: string;
}

export interface AdminPaymentsDictionary {
  pageTitle: string;
  pageSubtitle: string;
  accountsPageTitle: string;
  accountsPageSubtitle: string;

  // Stats
  statTotalSubmissions: string;
  statPendingVerification: string;
  statVerified: string;
  statRejected: string;
  statTotalAmount: string;

  // Filters & Search
  filterAll: string;
  filterStatus: string;
  filterMethod: string;
  filterSearchPlaceholder: string;
  filterReset: string;

  // Statuses
  statusSubmitted: string;
  statusVerified: string;
  statusRejected: string;

  // Table Columns
  colStudent: string;
  colCourse: string;
  colMethod: string;
  colTrxRef: string;
  colAmount: string;
  colDate: string;
  colStatus: string;
  colActions: string;

  // Table State
  loadingPayments: string;
  noPaymentsFound: string;
  noPaymentsFiltered: string;
  pageInfo: string;
  previousPage: string;
  nextPage: string;
  reviewPayment: string;

  // Payment Detail
  detailTitle: string;
  studentSection: string;
  courseSection: string;
  paymentSection: string;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  amountPayable: string;
  transactionRef: string;
  paymentMethod: string;
  submittedAt: string;
  verifiedAt: string;
  adminNotes: string;
  receiptPreview: string;
  loadingReceipt: string;
  noReceiptAvailable: string;
  receiptLoadError: string;
  downloadReceipt: string;
  openReceiptTab: string;

  // Verification Modal
  verifyModalTitle: string;
  verifyNotice: string;
  verifyNotesLabel: string;
  verifyNotesPlaceholder: string;
  confirmVerifyBtn: string;
  verifyingBtn: string;
  verifySuccess: string;

  // Rejection Modal
  rejectModalTitle: string;
  rejectNotice: string;
  rejectReasonLabel: string;
  rejectReasonPlaceholder: string;
  rejectReasonRequired: string;
  confirmRejectBtn: string;
  rejectingBtn: string;
  rejectSuccess: string;

  // Accounts Management
  accountsTitle: string;
  configureMethod: string;
  editConfig: string;
  statusConfigured: string;
  statusNotConfigured: string;
  statusActive: string;
  statusInactive: string;
  accountTitleLabel: string;
  maskedNumberLabel: string;
  accountIdentifierLabel: string;
  bankNameLabel: string;
  instructionsUrLabel: string;
  instructionsArLabel: string;
  instructionsEnLabel: string;
  isActiveLabel: string;
  deactivationWarning: string;
  saveAccountBtn: string;
  savingAccountBtn: string;
  accountSavedSuccess: string;
  cancelBtn: string;
  closeBtn: string;
}

export interface AdminPaymentUser {
  id: string;
  full_name: string;
  email: string;
}

export interface AdminPaymentCourse {
  id: string;
  title: string;
  slug: string;
}

export interface AdminPaymentItem {
  id: string;
  user_id: string;
  course_id: string;
  enrollment_id?: string | null;
  amount_pkr: number;
  payment_method: string;
  transaction_reference: string;
  receipt_image_path?: string | null;
  status: "SUBMITTED" | "VERIFIED" | "REJECTED" | string;
  verified_by_user_id?: string | null;
  verified_at?: string | null;
  admin_notes?: string | null;
  created_at: string;
  user?: AdminPaymentUser | null;
  course?: AdminPaymentCourse | null;
}

export interface AdminPaymentListResponse {
  items: AdminPaymentItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PaymentAccountConfigUpdatePayload {
  account_title: string;
  account_number_masked: string;
  account_identifier?: string | null;
  bank_name?: string | null;
  instructions_ur?: string | null;
  instructions_ar?: string | null;
  instructions_en?: string | null;
  is_active: boolean;
}

export interface PaymentVerifyPayload {
  admin_notes?: string;
}

export interface PaymentRejectPayload {
  admin_notes: string;
}

export interface StudentEnrollmentsDictionary {
  pageTitle: string;
  pageSubtitle: string;

  // Stats
  statTotalEnrollments: string;
  statActive: string;
  statPendingPayment: string;
  statUnderReview: string;
  statRejected: string;
  statCompleted: string;

  // Filters
  filterAll: string;
  filterActive: string;
  filterPendingPayment: string;
  filterUnderReview: string;
  filterRejected: string;
  filterCompleted: string;
  filterSearchPlaceholder: string;
  filterReset: string;

  // Statuses
  statusActive: string;
  statusPendingPayment: string;
  statusUnderReview: string;
  statusRejected: string;
  statusSuspended: string;
  statusCompleted: string;
  statusExpired: string;

  // Explanations
  pendingPaymentDesc: string;
  underReviewDesc: string;
  rejectedNotice: string;
  rejectedActionHint: string;
  suspendedDesc: string;
  expiredDesc: string;

  // Actions
  continuePaymentBtn: string;
  resubmitProofBtn: string;
  continueLearningBtn: string;
  viewReceiptBtn: string;
  browseCatalogBtn: string;
  refreshBtn: string;

  // Timeline
  timelineStepEnrollment: string;
  timelineStepPayment: string;
  timelineStepVerification: string;
  timelineStepClassroom: string;
  timelineVerified: string;
  timelineRejected: string;

  // Receipt Modal
  receiptModalTitle: string;
  receiptLoading: string;
  receiptError: string;
  receiptDownload: string;
  receiptOpenTab: string;
  close: string;

  // Empty states
  emptyNoEnrollmentsTitle: string;
  emptyNoEnrollmentsDesc: string;
  emptyFilteredTitle: string;
  emptyFilteredDesc: string;

  // Card details
  courseLevel: string;
  enrolledOn: string;
  tuitionFee: string;
  latestTrxRef: string;
  reviewerNotes: string;
}

export interface InquiryItem {
  id: string;
  full_name: string;
  email: string;
  phone_number?: string | null;
  inquiry_type: string;
  course_id?: string | null;
  subject?: string | null;
  message: string;
  locale: string;
  status: "PENDING" | "CONTACTED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED" | string;
  admin_notes?: string | null;
  assigned_to_id?: string | null;
  created_at: string;
  updated_at?: string | null;
  course_title?: string | null;
  course_slug?: string | null;
  assigned_to_name?: string | null;
}

export interface InquiryStats {
  total: number;
  pending: number;
  contacted: number;
  in_progress: number;
  resolved: number;
  closed: number;
}



