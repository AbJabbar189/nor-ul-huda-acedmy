"use client";

import React, { useEffect, useState } from "react";
import { Dictionary, Locale } from "../../lib/types";
import { apiFetch } from "../../lib/api-client";
import { Badge } from "../ui/Badge";
import {
  Quote,
  Star,
  MapPin,
  GraduationCap,
  CheckCircle2,
  MessageSquarePlus,
  X,
  Loader2,
  Send,
} from "lucide-react";

interface TestimonialsSectionProps {
  dict: Dictionary;
  locale: Locale;
}

interface StudentReview {
  id: string;
  name: string;
  location: string;
  course: string;
  rating: number;
  text: string;
  isArabic?: boolean;
  initials: string;
}

interface ApiTestimonial {
  id: string;
  student_name: string;
  location: string | null;
  course_name: string | null;
  rating: number;
  review_text: string;
  is_arabic: boolean;
  is_approved: boolean;
  created_at: string;
}

const studentReviews: StudentReview[] = [
  {
    id: "saadullah-zarar",
    name: "سعد الله ضرار",
    location: "قندھار، افغانستان",
    course: "نور الہدیٰ اکیڈمی",
    rating: 5,
    text: "نور الہدیٰ اکیڈمی ماشاءاللہ ایک مؤثر اور نتیجہ خیز تحریک کا کردار ادا کر رہی ہے۔ جہاں تک میں سمجھتا ہوں نور الہدیٰ اکیڈمی ترقی کرتی جا رہی ہے اور آگے نکل رہی ہے۔ ہماری تو دل سے دعا ہے کہ اللہ تعالیٰ نور الہدیٰ اکیڈمی کو مزید ترقیاں و بلندیاں عطا فرمائے اور اس کو مزید مبارک کرے۔",
    initials: "س",
  },
  {
    id: "muhammad-israr",
    name: "محمد إسرار",
    location: "ملاکنڈ، خیبر پختونخوا، پاکستان",
    course: "یک سالہ عربی کورس (انشاء و تحریر)",
    rating: 5,
    text: "حينما انضممتُ إلى هذه الأكاديمية، وجدتُ فيها متعة الأدب العربي؛ فإنها تولي اهتمامًا بالغًا بتعليم اللغة العربية، ولا سيما المهارات الأربع: التحدُّث، والاستماع، والقراءة، والكتابة. وقد طوَّرتُ لغتي من خلالها، وفتحت لي آفاقًا جديدة في عالم القراءة والتعبير، والفضل كلُّه يرجع إلى الله أولًا ثم إلى شيخنا الأستاذ جهاد نعيم الهادي حفظه الله.",
    isArabic: true,
    initials: "م",
  },
  {
    id: "haseena-gul",
    name: "حسینہ گل",
    location: "کوئٹہ، پاکستان",
    course: "عربی بول چال (ایڈوانس لیول)",
    rating: 5,
    text: "ماشاءاللہ! نور الہدیٰ اکیڈمی عربی زبان کے فروغ اور اس میں مہارت پیدا کرنے کے لیے قابلِ قدر خدمات انجام دے رہی ہے۔ یہاں عربی زبان کو سمجھنے، بولنے، لکھنے اور اس کے ادبی ذوق کو پروان چڑھانے کے مواقع فراہم کیے جاتے ہیں۔ اساتذہ کی محنت، علمی رہنمائی اور طلبہ کی صلاحیتوں کو نکھارنے کی کوششیں لائقِ تحسین ہیں۔ اللہ تعالیٰ اس ادارے کو مزید ترقی عطا فرمائے۔",
    initials: "ح",
  },
  {
    id: "muhammad-talha",
    name: "Muhammad Talha",
    location: "کراچی، پاکستان",
    course: "یک سالہ عربی کورس (بول چال)",
    rating: 5,
    text: "ماشاءاللہ نور الہدیٰ اکیڈمی بہت مختصر سے وقت میں بہت ہی شاندار کام کر رہی ہے۔ اس چھوٹے سے عرصے میں اکیڈمی نے اداروں کو بہت سے عربی زبان کے ماہرین تیار کر کے دیے اور منتظمین میں معاشرے کے لیے باصلاحیت رجال تیار کرنے کی سچی فکر نظر آتی ہے۔",
    initials: "T",
  },
];

function getInitials(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "ن";
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({
  dict,
  locale,
}) => {
  const [dynamicReviews, setDynamicReviews] = useState<StudentReview[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [studentName, setStudentName] = useState("");
  const [location, setLocation] = useState("");
  const [courseName, setCourseName] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [isArabic, setIsArabic] = useState(locale === "ar");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const isRtl = locale === "ur" || locale === "ar";

  const copy = {
    ur: {
      writeBtn: "اپنا تاثر لکھیں",
      modalTitle: "اپنا تعلیمی تاثر جمع کروائیں",
      modalSubtitle:
        "نور الہدیٰ اکیڈمی کے بارے میں اپنے تجربات اور رائے کا اظہار کریں۔",
      nameLabel: "آپ کا نام *",
      namePlaceholder: "مثلاً: محمد احمد",
      locationLabel: "شہر / ملک",
      locationPlaceholder: "مثلاً: لاہور، پاکستان",
      courseLabel: "کورس کا نام",
      coursePlaceholder: "مثلاً: یک سالہ عربی کورس",
      ratingLabel: "درجہ بندی (Rating)",
      reviewLabel: "آپ کا تاثر *",
      reviewPlaceholder: "اکیڈمی کے اساتذہ، نصاب اور ماحول کے بارے میں کم از کم 10 حروف لکھیں...",
      arabicCheck: "میرا تاثر عربی زبان میں ہے",
      submitBtn: "تاثر جمع کروائیں",
      submitting: "جمع ہو رہا ہے...",
      cancelBtn: "بند کریں",
      successTitle: "جزاک اللہ خیراً!",
      successMsg:
        "آپ کا تاثر کامیابی سے موصول ہو گیا ہے۔ ایڈمن کی منظوری کے بعد یہ ویب سائٹ پر شائع کر دیا جائے گا۔",
      validationError: "براہِ کرم نام اور کم از کم 10 حروف پر مشتمل تاثر درج کریں۔",
      genericError: "تاثر جمع کرواتے وقت مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔",
      defaultLocation: "نور الہدیٰ اکیڈمی",
      defaultCourse: "طالبِ علم",
    },
    ar: {
      writeBtn: "أضف رأيك",
      modalTitle: "أضف انطباعك عن الأكاديمية",
      modalSubtitle: "شاركنا تجربتك ورأيك في مناهج وأساتذة أكاديمية نور الهدى.",
      nameLabel: "الاسم الكامل *",
      namePlaceholder: "مثال: محمد أحمد",
      locationLabel: "المدينة / البلد",
      locationPlaceholder: "مثال: الرياض، السعودية",
      courseLabel: "اسم الدورة",
      coursePlaceholder: "مثال: دورة اللغة العربية",
      ratingLabel: "التقييم",
      reviewLabel: "انطباعك *",
      reviewPlaceholder: "اكتب رأيك وتجربتك في الأكاديمية (10 أحرف على الأقل)...",
      arabicCheck: "التعليق باللغة العربية",
      submitBtn: "إرسال الانطباع",
      submitting: "جارٍ الإرسال...",
      cancelBtn: "إغلاق",
      successTitle: "جزاكم الله خيرًا!",
      successMsg:
        "تم استلام انطباعك بنجاح، وسيتم نشره على الموقع بعد مراجعة الإدارة.",
      validationError: "يرجى إدخال الاسم وكتابة تعليق لا يقل عن 10 أحرف.",
      genericError: "حدث خطأ أثناء الإرسال. يرجى المحاولة مرة أخرى.",
      defaultLocation: "أكاديمية نور الهدى",
      defaultCourse: "طالب علم",
    },
    en: {
      writeBtn: "Write a Review",
      modalTitle: "Submit Your Review",
      modalSubtitle:
        "Share your learning experience with Noorul Huda Academy.",
      nameLabel: "Your Name *",
      namePlaceholder: "e.g., Muhammad Ahmad",
      locationLabel: "City / Country",
      locationPlaceholder: "e.g., Karachi, Pakistan",
      courseLabel: "Course Name",
      coursePlaceholder: "e.g., One-Year Arabic Course",
      ratingLabel: "Rating",
      reviewLabel: "Your Review *",
      reviewPlaceholder:
        "Share your thoughts about the teachers, curriculum, and classes (min 10 chars)...",
      arabicCheck: "This review is written in Arabic",
      submitBtn: "Submit Review",
      submitting: "Submitting...",
      cancelBtn: "Close",
      successTitle: "JazakAllahu Khayran!",
      successMsg:
        "Your review has been submitted and will appear on the website once approved by the admin.",
      validationError:
        "Please enter your name and a review of at least 10 characters.",
      genericError: "Could not submit your review. Please try again.",
      defaultLocation: "Noorul Huda Academy",
      defaultCourse: "Student",
    },
  }[locale];

  useEffect(() => {
    let active = true;
    apiFetch<ApiTestimonial[]>("/api/v1/testimonials")
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const mapped: StudentReview[] = rows.map((row) => ({
          id: row.id,
          name: row.student_name,
          location: row.location || copy.defaultLocation,
          course: row.course_name || copy.defaultCourse,
          rating: Math.min(5, Math.max(1, row.rating || 5)),
          text: row.review_text,
          isArabic: row.is_arabic,
          initials: getInitials(row.student_name),
        }));
        setDynamicReviews(mapped);
      })
      .catch(() => {
        // Keep baseline curated reviews if backend is unreachable
      });
    return () => {
      active = false;
    };
  }, [copy.defaultCourse, copy.defaultLocation]);

  const allReviews = [...dynamicReviews, ...studentReviews];

  const handleOpenModal = () => {
    setSubmitError(null);
    setSubmitSuccess(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (studentName.trim().length < 2 || reviewText.trim().length < 10) {
      setSubmitError(copy.validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/api/v1/testimonials", {
        method: "POST",
        body: JSON.stringify({
          student_name: studentName.trim(),
          location: location.trim() || null,
          course_name: courseName.trim() || null,
          rating,
          review_text: reviewText.trim(),
          is_arabic: isArabic,
        }),
      });
      setSubmitSuccess(true);
      setStudentName("");
      setLocation("");
      setCourseName("");
      setRating(5);
      setReviewText("");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : copy.genericError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="testimonials"
      className="py-16 md:py-24 bg-[#F4F8F3] border-b border-[#DCE6D8] relative overflow-hidden"
    >
      {/* Subtle Ambient Accent */}
      <div className="absolute -top-24 -end-24 w-80 h-80 rounded-full bg-[#C9A227]/8 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -start-24 w-80 h-80 rounded-full bg-[#0A5F42]/6 blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
          <div className="flex justify-center">
            <Badge variant="olive" size="md">
              {dict.testimonialsSection.badge}
            </Badge>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0A5F42] leading-snug">
            {dict.testimonialsSection.title}
          </h2>
          <p className="text-base sm:text-lg text-[#4A5E52] leading-relaxed">
            {dict.testimonialsSection.description}
          </p>
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0A5F42] hover:bg-[#084D35] text-white font-semibold text-sm shadow-md shadow-[#0A5F42]/15 transition-all cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#E3C878]" />
              <span>{copy.writeBtn}</span>
            </button>
          </div>
        </div>

        {/* Real Student Reviews Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {allReviews.map((review) => (
            <article
              key={review.id}
              className="card-zoom relative flex flex-col justify-between rounded-2xl sm:rounded-3xl bg-white border border-[#DCE6D8] border-t-4 border-t-[#C9A227] p-5 sm:p-8 shadow-lg shadow-[#0A5F42]/6 group"
            >
              {/* Top Row: Stars & Quote Icon */}
              <div className="flex items-center justify-between gap-3 mb-5">
                <div
                  className="flex items-center gap-0.5 text-[#C9A227]"
                  aria-label={`${review.rating} out of 5 stars`}
                >
                  {[...Array(review.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] border border-[#C9A227]/25 flex items-center justify-center text-[#0A5F42] shrink-0">
                  <Quote className="w-5 h-5 rtl:scale-x-[-1]" />
                </div>
              </div>

              {/* Review Text */}
              <p
                dir="auto"
                className={`text-sm sm:text-[15px] text-[#1C2921] leading-relaxed mb-6 grow ${
                  review.isArabic ? "font-arabic text-base sm:text-lg leading-[2]" : ""
                }`}
              >
                &ldquo;{review.text}&rdquo;
              </p>

              {/* Student Footer */}
              <div className="pt-4 sm:pt-5 border-t border-[#DCE6D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#063A28] ring-2 ring-[#C9A227]/45 text-[#E3C878] flex items-center justify-center font-bold text-sm sm:text-base shrink-0 shadow-xs">
                    {review.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-[#0A5F42] text-sm sm:text-base truncate">
                        {review.name}
                      </h3>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                    </div>
                    <p className="text-xs text-[#4A5E52] flex items-center gap-1 mt-0.5 truncate">
                      <MapPin className="w-3 h-3 text-[#68912B] shrink-0" />
                      <span className="truncate">{review.location}</span>
                    </p>
                  </div>
                </div>

                <span className="inline-flex self-start sm:self-auto items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF2E7] text-[#0A5F42] text-[11px] font-semibold border border-[#DCE6D8] shrink-0">
                  <GraduationCap className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>{review.course}</span>
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Open Review Submission Modal */}
      {isModalOpen && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white border border-[#DCE6D8] shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label={copy.cancelBtn}
              className="absolute top-5 end-5 w-9 h-9 rounded-full bg-[#F4F8F3] hover:bg-[#EAF2E7] text-[#0A5F42] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-6 pe-10">
              <h3 className="text-xl font-bold text-[#0A5F42]">{copy.modalTitle}</h3>
              <p className="text-sm text-[#4A5E52] mt-1">{copy.modalSubtitle}</p>
            </div>

            {submitSuccess ? (
              <div className="rounded-2xl bg-[#EAF2E7] border border-[#0A5F42]/20 p-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#0A5F42] mx-auto" />
                <h4 className="text-lg font-bold text-[#0A5F42]">{copy.successTitle}</h4>
                <p className="text-sm text-[#1C2921] leading-relaxed">{copy.successMsg}</p>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mt-2 px-5 py-2 rounded-full bg-[#0A5F42] text-white text-sm font-semibold hover:bg-[#084D35] cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                    {submitError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0A5F42] mb-1.5">
                    {copy.nameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder={copy.namePlaceholder}
                    className="w-full rounded-xl border border-[#DCE6D8] bg-[#F9FBF8] px-3.5 py-2.5 text-sm text-[#1C2921] focus:outline-none focus:border-[#0A5F42]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A5F42] mb-1.5">
                      {copy.locationLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={copy.locationPlaceholder}
                      className="w-full rounded-xl border border-[#DCE6D8] bg-[#F9FBF8] px-3.5 py-2.5 text-sm text-[#1C2921] focus:outline-none focus:border-[#0A5F42]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A5F42] mb-1.5">
                      {copy.courseLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder={copy.coursePlaceholder}
                      className="w-full rounded-xl border border-[#DCE6D8] bg-[#F9FBF8] px-3.5 py-2.5 text-sm text-[#1C2921] focus:outline-none focus:border-[#0A5F42]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A5F42] mb-1.5">
                    {copy.ratingLabel}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((starValue) => (
                      <button
                        key={starValue}
                        type="button"
                        onClick={() => setRating(starValue)}
                        aria-label={`${starValue} stars`}
                        className="p-1 rounded-lg hover:bg-[#EAF2E7] transition-colors cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            starValue <= rating
                              ? "text-[#C9A227] fill-current"
                              : "text-gray-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A5F42] mb-1.5">
                    {copy.reviewLabel}
                  </label>
                  <textarea
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder={copy.reviewPlaceholder}
                    className="w-full rounded-xl border border-[#DCE6D8] bg-[#F9FBF8] px-3.5 py-2.5 text-sm text-[#1C2921] focus:outline-none focus:border-[#0A5F42]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-[#4A5E52] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isArabic}
                    onChange={(e) => setIsArabic(e.target.checked)}
                    className="rounded border-[#DCE6D8] text-[#0A5F42] focus:ring-[#0A5F42]"
                  />
                  <span>{copy.arabicCheck}</span>
                </label>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#DCE6D8] text-sm font-semibold text-[#4A5E52] hover:bg-[#F4F8F3] cursor-pointer"
                  >
                    {copy.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5F42] hover:bg-[#084D35] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{copy.submitting}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>{copy.submitBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
