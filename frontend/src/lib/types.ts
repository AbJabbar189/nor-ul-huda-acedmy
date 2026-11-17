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
    courses: string;
    about: string;
    methodology: string;
    teachers: string;
    resources: string;
    testimonials: string;
    contact: string;
    studentPortal: string;
    whatsappConsult: string;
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
  };
}
