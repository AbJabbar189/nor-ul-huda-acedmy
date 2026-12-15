import React from "react";
import { Dictionary } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { ArabicWatermark } from "../ui/ArabicWatermark";
import { Quote, Star, MapPin, GraduationCap, CheckCircle2 } from "lucide-react";

interface TestimonialsSectionProps {
  dict: Dictionary;
}

interface StudentReview {
  id: string;
  name: string;
  location: string;
  credential: string;
  course: string;
  text: string;
  isArabic?: boolean;
  initials: string;
}

const studentReviews: StudentReview[] = [
  {
    id: "saadullah-zarar",
    name: "سعد الله ضرار",
    location: "قندھار، افغانستان",
    credential: "فاضلِ درسِ نظامی (شہادۃ العالمیہ)",
    course: "نور الہدیٰ اکیڈمی",
    text: "نور الہدیٰ اکیڈمی ماشاءاللہ ایک مؤثر اور نتیجہ خیز تحریک کا کردار ادا کر رہی ہے۔ جہاں تک میں سمجھتا ہوں نور الہدیٰ اکیڈمی ترقی کرتی جا رہی ہے اور آگے نکل رہی ہے۔ ہماری تو دل سے دعا ہے کہ اللہ تعالیٰ نور الہدیٰ اکیڈمی کو مزید ترقیاں و بلندیاں عطا فرمائے اور اس کو مزید مبارک کرے۔",
    initials: "س",
  },
  {
    id: "muhammad-israr",
    name: "محمد إسرار",
    location: "ملاکنڈ، خیبر پختونخوا، پاکستان",
    credential: "تخصص في الفقه والإفتاء • فاضلِ درسِ نظامی",
    course: "یک سالہ عربی کورس (انشاء و تحریر)",
    text: "حينما انضممتُ إلى هذه الأكاديمية، وجدتُ فيها متعة الأدب العربي؛ فإنها تولي اهتمامًا بالغًا بتعليم اللغة العربية، ولا سيما المهارات الأربع: التحدُّث، والاستماع، والقراءة، والكتابة. وقد طوَّرتُ لغتي من خلالها، وفتحت لي آفاقًا جديدة في عالم القراءة والتعبير، والفضل كلُّه يرجع إلى الله أولًا ثم إلى شيخنا الأستاذ جهاد نعيم الهادي حفظه الله.",
    isArabic: true,
    initials: "م",
  },
  {
    id: "haseena-gul",
    name: "حسینہ گل",
    location: "کوئٹہ، پاکستان",
    credential: "فاضلِ درسِ نظامی • تخصص",
    course: "عربی بول چال (ایڈوانس لیول)",
    text: "ماشاءاللہ! نور الہدیٰ اکیڈمی عربی زبان کے فروغ اور اس میں مہارت پیدا کرنے کے لیے قابلِ قدر خدمات انجام دے رہی ہے۔ یہاں عربی زبان کو سمجھنے، بولنے، لکھنے اور اس کے ادبی ذوق کو پروان چڑھانے کے مواقع فراہم کیے جاتے ہیں۔ اساتذہ کی محنت، علمی رہنمائی اور طلبہ کی صلاحیتوں کو نکھارنے کی کوششیں لائقِ تحسین ہیں۔ اللہ تعالیٰ اس ادارے کو مزید ترقی عطا فرمائے۔",
    initials: "ح",
  },
  {
    id: "muhammad-talha",
    name: "Muhammad Talha",
    location: "کراچی، پاکستان",
    credential: "فاضلِ درسِ نظامی (شہادۃ العالمیہ)",
    course: "یک سالہ عربی کورس (بول چال)",
    text: "ماشاءاللہ نور الہدیٰ اکیڈمی بہت مختصر سے وقت میں بہت ہی شاندار کام کر رہی ہے۔ اس چھوٹے سے عرصے میں اکیڈمی نے اداروں کو بہت سے عربی زبان کے ماہرین تیار کر کے دیے اور منتظمین میں معاشرے کے لیے باصلاحیت رجال تیار کرنے کی سچی فکر نظر آتی ہے۔",
    initials: "T",
  },
];

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ dict }) => {
  return (
    <section
      id="testimonials"
      className="py-16 md:py-24 bg-[#F4F8F3] border-b border-[#DCE6D8] relative overflow-hidden"
    >
      {/* Subtle Ambient Accent */}
      <div className="absolute -top-24 -end-24 w-80 h-80 rounded-full bg-[#C9A227]/8 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -start-24 w-80 h-80 rounded-full bg-[#0A5F42]/6 blur-3xl pointer-events-none" />
      <ArabicWatermark variant="light" />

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
        </div>

        {/* 2x2 Real Student Reviews Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {studentReviews.map((review) => (
            <article
              key={review.id}
              className="card-zoom relative flex flex-col justify-between rounded-2xl sm:rounded-3xl bg-white border border-[#DCE6D8] border-t-4 border-t-[#C9A227] p-5 sm:p-8 shadow-lg shadow-[#0A5F42]/6 group"
            >
              {/* Top Row: Stars & Quote Icon */}
              <div className="flex items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-0.5 text-[#C9A227]" aria-label="5 out of 5 stars">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#EAF2E7] border border-[#C9A227]/25 flex items-center justify-center text-[#0A5F42] shrink-0">
                  <Quote className="w-5 h-5 rtl:scale-x-[-1]" />
                </div>
              </div>

              {/* Review Text */}
              <p
                dir="rtl"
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
    </section>
  );
};
