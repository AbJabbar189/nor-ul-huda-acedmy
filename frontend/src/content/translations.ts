import { Dictionary, Locale } from "../lib/types";

export const dictionaries: Record<Locale, Dictionary> = {
  ur: {
    locale: "ur",
    direction: "rtl",
    site: {
      academyName: "نور الہدیٰ اکیڈمی",
      academyNameArabic: "أكاديمية نور الهدى",
      tagline: "قرآنی و عربی علوم کا معتبر آن لائن مرکز",
      description: "نور الہدیٰ اکیڈمی میں علمِ نحو، صرف، عربی بول چال اور فہمِ قرآن کی معیاری اور باضابطہ تعلیم حاصل کریں۔",
    },
    nav: {
      courses: "کورسز",
      about: "تعارفِ اکیڈمی",
      methodology: "طریقہ تدریس",
      teachers: "اساتذہ کرام",
      resources: "علمی وسائل",
      testimonials: "تاثرات",
      contact: "رابطہ",
      studentPortal: "طلبہ پورٹل",
      whatsappConsult: "مشاورت",
    },
    hero: {
      badge: "آن لائن عربی و قرآنی تعلیم کا معتبر ادارہ",
      heading: "قرآنی و عربی علوم کی مستند اور معیاری تعلیم",
      subheading:
        "نور الہدیٰ اکیڈمی کے باضابطہ نصاب کے ذریعے علمِ لسان، علم النحو، علم الصرف اور فہمِ قرآن میں مہارت حاصل کریں۔ مستند اساتذہ، منظم اسباق اور لچکدار آن لائن نظام۔",
      exploreBtn: "مجوزہ کورسز دیکھیں",
      whatsappBtn: "واٹس ایپ پر رہنمائی حاصل کریں",
      trustFeatures: {
        feature1: "روایتی و مستند نصاب",
        feature2: "منظم مرحلہ وار تدریس",
        feature3: "سند و باقاعدہ جانچ",
      },
    },
    coursesSection: {
      badge: "مجوزہ نصاب و کورسز",
      title: "اکیڈمی کے بنیادی عربی تعلیمی پروگرام",
      description:
        "عربی زبان و گرامر کے یہ ابتدائی تین کورسز طلبہ کو عربی زبان کے بنیادی قواعد سے لے کر قرآنی تطبیق تک مرحلہ وار تیار کرنے کے لیے مرتب کیے جا رہے ہیں۔",
      draftNotice: "نوٹ: فیس، دورانیہ اور نصاب کی حتمی تفصیلات اکیڈمی کی توثیق کے بعد جاری کی جائیں گی۔",
      viewDetailsBtn: "تفصیلات دیکھیں",
      courses: [
        {
          id: "spoken-arabic",
          slug: "spoken-arabic",
          title: "عربی بول چال (المحادثة العربية)",
          category: "لسان و تکلم",
          level: "ابتدائی تا متوسط",
          duration: "12 ہفتے (مجوزہ)",
          badge: "عملی گفتگو",
          description:
            "عربی زبان میں روزمرہ گفتگو، لغت کی درست ادائیگی اور جملہ سازی کی عملی مشق۔ عربی میں سوچنے اور بولنے کی صلاحیت بیدار کرنے کا خصوصی کورس۔",
          highlights: [
            "روزمرہ تعبیرات اور جملے",
            "صوتیات اور تلفظ کی درستگی",
            "سننے اور بولنے کی باقاعدہ مشقیں",
            "بنیادی مکالماتی لغت",
          ],
          statusNotice: "مجوزہ خاکہ — حتمی شیڈول اور رجسٹریشن جلد کھلے گی",
          isDraft: true,
        },
        {
          id: "arabic-grammar-nahw",
          slug: "arabic-grammar-nahw",
          title: "علم النحو (عربی گرامر)",
          category: "قواعدِ لسان",
          level: "بنیادی تا اعلیٰ",
          duration: "16 ہفتے (مجوزہ)",
          badge: "فہمِ اعراب",
          description:
            "عربی جملے کی ساخت، کلمات کے باہمی تعلق، اعراب کے احکام اور ترکیبِ نحوی کی جامع تعلیم۔ قرآنی آیات کے نحوی تجزیے پر خصوصی توجہ۔",
          highlights: [
            "جملہ اسمیہ اور جملہ فعلیہ کے احکام",
            "معرب اور مبنی کے بنیادی و ذیلی قواعد",
            "ترکیبِ نحوی کا عملی طریقہ کار",
            "قرآنی آیات سے براہِ راست مثالیں",
          ],
          statusNotice: "مجوزہ خاکہ — نصاب کی تیاری جاری ہے",
          isDraft: true,
        },
        {
          id: "arabic-morphology-sarf",
          slug: "arabic-morphology-sarf",
          title: "علم الصرف (الفاظ کی بناوٹ)",
          category: "اشتقاق و اوزان",
          level: "بنیادی تا متوسط",
          duration: "14 ہفتے (مجوزہ)",
          badge: "علمِ اوزان",
          description:
            "عربی الفاظ کے مادّے، ابوابِ ثلاثی و مزید فیہ، گردانوں کی ترتیب اور معانی کے تغیر کی تفصیلی تفہیم۔ قرآنی مفردات کو سمجھنے کی کلید۔",
          highlights: [
            "ثلاثی مجرد اور مزید فیہ کے ابواب",
            "گردانوں کی مشق اور حفظ",
            "صیغوں کی درست شناخت اور تعلیل",
            "قرآنی الفاظ کے مادّے کی تفہیم",
          ],
          statusNotice: "مجوزہ خاکہ — انتظامیہ کی منظوری کے بعد دستیاب ہوگا",
          isDraft: true,
        },
      ],
    },
    aboutSection: {
      badge: "تعارف و نظریہ",
      title: "نور الہدیٰ اکیڈمی کا مقصد اور تعلیمی روح",
      p1: "نور الہدیٰ اکیڈمی قرآنی و عربی علوم کی تدریس کا ایک سنجیدہ اور باوقار پلیٹ فارم ہے، جس کا مقصد طالب علم کو سطحی معلومات کے بجائے لسانِ عربی کے ٹھوس قواعد اور گہری بصیرت سے روشناس کرانا ہے۔",
      p2: "ہم کلاسیکی اسلامی تراث اور جدید تدریسی سہولیات کے امتزاج پر یقین رکھتے ہیں، تاکہ دنیا کے کسی بھی خطے میں موجود علم کا متلاشی مستند اور قابلِ اعتماد رہنمائی پا سکے۔",
      pillars: [
        {
          title: "مستند تعلیمی منہج",
          description: "دینی و لسانی علوم کے بنیادی مصادر پر مبنی جامع نصاب جو طالب علم کو مضبوط علمی بنیاد فراہم کرے۔",
        },
        {
          title: "اہلِ علم کی سرپرستی",
          description: "ماہر اور باصلاحیت اساتذہ کی زیرِ نگرانی تدریس تاکہ ہر سوال کا مدلل اور تشفی بخش جواب مل سکے۔",
        },
        {
          title: "شفاف علمی اقدار",
          description: "ہم مصنوعی دعووں اور مبالغہ آرائی سے پاک، خالص علمی و تربیتی ماحول کو اولیت دیتے ہیں۔",
        },
        {
          title: "جدید لرننگ مینجمنٹ",
          description: "منظم آن لائن پورٹل جہاں اسباق، ٹیسٹ اور علمی پیش رفت کی مکمل نگرانی ممکن ہے۔",
        },
      ],
    },
    methodologySection: {
      badge: "منہجِ تدریس",
      title: "مرحلہ وار اور منظم تعلیمی سفر",
      description:
        "عربی زبان کو سمجھنا اور اس میں مہارت حاصل کرنا ایک منظم سفر ہے۔ ہمارا طریقہ تدریس تدریج اور تطبیق کے اصولوں پر استوار ہے۔",
      steps: [
        {
          number: "۰۱",
          title: "بنیادی مفاہیم اور تلفظ",
          desc: "الفاظ کے صحیح تلفظ، بنیادی ساخت اور ابتدائی اصطلاحات کا تعارف۔",
        },
        {
          number: "۰۲",
          title: "قواعد و اوزان کی فہم",
          desc: "نحو و صرف کے قواعد کا باقاعدہ مطالعہ اور باہمی ربط کی تفہیم۔",
        },
        {
          number: "۰۳",
          title: "قرآنی و نصوصی تطبیق",
          desc: "پڑھے گئے قواعد کا قرآنی آیات اور کلاسیکی عربی متون پر عملی اطلاق۔",
        },
        {
          number: "۰۴",
          title: "جانچ اور تعلیمی سند",
          desc: "باقاعدہ کوئز، اسائنمنٹ اور امتحان کے ذریعے فہم کی تصدیق اور سند کا اجراء۔",
        },
      ],
    },
    facultySection: {
      badge: "اساتذہ اکیڈمی",
      title: "اہلِ علم و فضیلت کا اشتراک",
      description: "کسی بھی تعلیمی ادارے کی اصل روح اس کے اساتذہ ہوتے ہیں۔",
      transparencyNote:
        "اکیڈمی کی پالیسی کے تحت صرف وہ اساتذہ کرام اور ان کی تفصیلی علمی اسناد یہاں پیش کی جائیں گی جو فعال کورسز کی تدریس کی باضابطہ ذمہ داری سنبھال چکے ہوں گے۔ اکیڈمی فرضی یا نمائشی ناموں کے استعمال سے مکمل گریز کرتی ہے۔ باضابطہ سیشن کے اعلان کے ساتھ ہی اساتذہ کے مکمل پروفائلز شائع کیے جائیں گے۔",
    },
    resourcesSection: {
      badge: "مفت علمی وسائل",
      title: "طلبہ کے لیے تعلیمی معاونت",
      description:
        "نور الہدیٰ اکیڈمی جلد ہی عربی و قرآنی علوم کے طلبہ کے لیے مفت علمی معاونات جاری کرے گی۔",
      upcomingResources: [
        {
          title: "نحوی تراکیب کا خلاصہ چارٹ",
          desc: "جملوں کے تجزیے اور اعراب کی یاد دہانی کے لیے پی ڈی ایف چارٹ۔",
          badge: "جلد دستیاب ہوگا",
        },
        {
          title: "ثلاثی مجرد کے ابواب کی ڈائرکٹری",
          desc: "اہم افعال اور ان کے ابواب کی آسان اور منظم فہرست۔",
          badge: "جلد دستیاب ہوگا",
        },
        {
          title: "قرآنی مفردات کی روزمرہ ڈکشنری",
          desc: "کثرت سے مستعمل قرآنی کلمات کا اردو و انگریزی معانی کے ساتھ مجموعہ۔",
          badge: "جلد دستیاب ہوگا",
        },
      ],
    },
    testimonialsSection: {
      badge: "طلبہ کے تاثرات",
      title: "صداقت اور شفافیت کا عہد",
      description: "ہماری دیانت دارانہ تعلیمی پالیسی:",
      commitmentNotice:
        "نور الہدیٰ اکیڈمی میں ہم طلبہ کے حقیقی تاثرات کو ہی اپنی کامیابی کا معیار سمجھتے ہیں۔ چونکہ یہ تعلیمی پروگرامز فی الوقت تیاری اور توثیق کے مرحلے میں ہیں، لہٰذا یہاں کوئی بھی بناوٹی ریٹنگ یا فرضی ناموں سے تاثرات درج نہیں کیے گئے ہیں۔ اولین بیجز کی تکمیل پر طلبہ کے اصلی تاثرات ان کی رضامندی سے شائع کیے جائیں گے۔",
    },
    ctaSection: {
      title: "عربی زبان سیکھنے کے سفر کا آغاز کریں",
      description:
        "اگر آپ کو کورسز کے انتخاب، تعلیمی نصاب یا داخلہ کے طریقہ کار کے بارے میں کوئی سوال ہے تو اکیڈمی کے نمائندے سے واٹس ایپ پر براہِ راست رابطہ کریں۔",
      whatsappButton: "واٹس ایپ پر رابطہ کریں",
      quickNotice: "ہمارے نمائندے معمول کے اوقات میں آپ کی رہنمائی کے لیے دستیاب ہیں۔",
    },
    footer: {
      aboutAcademy:
        "نور الہدیٰ اکیڈمی قرآنی و عربی علوم کی باقاعدہ تدریس کے لیے وقف ایک معتبر تعلیمی پلیٹ فارم ہے۔",
      quickLinks: "اہم روابط",
      academicPrograms: "مجوزہ پروگرامز",
      contactInfo: "رابطہ و معلومات",
      copyright: "جملہ حقوق بحق نور الہدیٰ اکیڈمی محفوظ ہیں۔",
      privacy: "رازداری کی پالیسی",
      terms: "شرائط و ضوابط",
    },
  },

  ar: {
    locale: "ar",
    direction: "rtl",
    site: {
      academyName: "أكاديمية نور الهدى",
      academyNameArabic: "أكاديمية نور الهدى",
      tagline: "منصة تعليمية رائدة لعلوم اللغة العربية والقرآن الكريم",
      description: "تعلم علوم النحو والصرف والمحادثة العربية وفهم القرآن الكريم وفق منهج علمي رصين وموثوق.",
    },
    nav: {
      courses: "الدورات التعليمية",
      about: "عن الأكاديمية",
      methodology: "منهجية التدريس",
      teachers: "الهيئة التدريسية",
      resources: "المصادر التعليمية",
      testimonials: "آراء الطلاب",
      contact: "اتصل بنا",
      studentPortal: "بوابة الطالب",
      whatsappConsult: "استشارة فورية",
    },
    hero: {
      badge: "منصة موثوقة لتعليم العربية والعلوم الشرعية",
      heading: "تعليم أصيل ومتقن لعلوم اللغة العربية والقرآن الكريم",
      subheading:
        "اكتسب المهارة في علوم النحو، الصرف، وفنون المحادثة والتطبيق القرآني من خلال مناهج أكاديمية نور الهدى المنهجية وبإشراف نخبة من أهل العلم.",
      exploreBtn: "استكشف الدورات المقترحة",
      whatsappBtn: "تواصل عبر واتساب",
      trustFeatures: {
        feature1: "منهج علمي أصيل",
        feature2: "تدريس منهجي متدرج",
        feature3: "تقييم وشهادات معتمدة",
      },
    },
    coursesSection: {
      badge: "الدورات المقترحة",
      title: "برامج الأكاديمية التأسيسية في اللغة العربية",
      description:
        "هذه الدورات الثلاث الأولى مصممة لتأهيل الدارس من القواعد التأسيسية حتى التطبيق القرآني العملي.",
      draftNotice: "ملاحظة: تفاصيل الرسوم والجدول الزمني النهائي ستُعتمد رسمياً وتُعلن قريباً.",
      viewDetailsBtn: "تفاصيل الدورة",
      courses: [
        {
          id: "spoken-arabic",
          slug: "spoken-arabic",
          title: "المحادثة العربية والتواصل",
          category: "اللسان والتعبير",
          level: "مبتدئ إلى متوسط",
          duration: "12 أسبوعاً (مقترح)",
          badge: "تطبيق عملي",
          description:
            "تدريب عملي على المحادثة اليومية، النطق السليم، وبناء الجمل العربية الفصيحة للتحدث بثقة وطلاقة.",
          highlights: [
            "التعابير الشائعة في الحياة اليومية",
            "تصحيح مخارج الحروف والنطق",
            "تمارين الاستماع والحوار التفاعلي",
            "إثراء الحصيلة اللغوية المعاصرة",
          ],
          statusNotice: "مسودة — سيتم فتح باب التسجيل قريباً",
          isDraft: true,
        },
        {
          id: "arabic-grammar-nahw",
          slug: "arabic-grammar-nahw",
          title: "علم النحو العربي",
          category: "قواعد اللسان",
          level: "تأسيسي إلى متقدم",
          duration: "16 أسبوعاً (مقترح)",
          badge: "فهم الإعراب",
          description:
            "دراسة شاملة لتركيب الجملة العربية، أحكام الإعراب والبناء، مع التطبيق العملي المباشر على الآيات القرآنية.",
          highlights: [
            "أحكام الجملة الاسمية والفعلية",
            "قواعد الإعراب التقديري واللفظي",
            "طرق الإعراب التحليلي والتطبيقي",
            "أمثلة وشواهد من القرآن الكريم",
          ],
          statusNotice: "مسودة — المنهج قيد المراجعة العلمية",
          isDraft: true,
        },
        {
          id: "arabic-morphology-sarf",
          slug: "arabic-morphology-sarf",
          title: "علم الصرف وبنية الكلمة",
          category: "الاشتقاق والميزان الصرفي",
          level: "تأسيسي إلى متوسط",
          duration: "14 أسبوعاً (مقترح)",
          badge: "علم الأوزان",
          description:
            "فهم جذور الكلمات العربية، أوزان الأفعال المجردة والمزيدة، والتغيرات الصرفية لفهم دقيق للمفردات القرآنية.",
          highlights: [
            "أبواب الفعل الثلاثي المجرد والمزيد",
            "تصريف الأفعال وضبط الصيغ",
            "قواعد الإعلال والإبدال الأساسية",
            "معرفة دلالات المعاني الصرفية",
          ],
          statusNotice: "مسودة — متاح بعد الاعتماد الرسمي",
          isDraft: true,
        },
      ],
    },
    aboutSection: {
      badge: "الرؤية والرسالة",
      title: "رسالة أكاديمية نور الهدى وهويتها التعليمية",
      p1: "أكاديمية نور الهدى منصة علمية تسعى إلى تقريب علوم اللغة العربية للطلاب والباحثين بأسلوب يجمع بين أصالة التراث ودقة التنظيم الأكاديمي الحديث.",
      p2: "نؤمن بأن فهم القرآن والعلوم الشرعية يرتكز أساساً على التمكن من لسان الضاد، ولذلك نوفر بيئة تفاعلية تعين الطالب على التحصيل الجاد.",
      pillars: [
        {
          title: "أصالة المنهج",
          description: "اعتماد أصول وقواعد علمية مستمدة من التراث اللغوي المعتمد.",
        },
        {
          title: "إشراف متخصص",
          description: "متابعة علمية مباشرة من أساتذة مؤهلين لضمان صحة الفهم والتطبيق.",
        },
        {
          title: "الأمانة والنزاهة",
          description: "الالتزام بأعلى معايير الصدق الأكاديمي والابتعاد عن الترويج غير الحقيقي.",
        },
        {
          title: "بيئة تعليمية متكاملة",
          description: "نظام إدارة تعلم رقمي يتيح متابعة الدروس والواجبات وتقييم الأداء بدقة.",
        },
      ],
    },
    methodologySection: {
      badge: "المنهجية العلمية",
      title: "مسار تعليمي متدرج ومنهجي",
      description: "يقوم نظامنا التدريسي على أربع مراحل أساسية تضمن التمكن والاستيعاب:",
      steps: [
        {
          number: "٠١",
          title: "التأسيس والمفاهيم",
          desc: "ضبط المصطلحات الأساسية ومخارج الحروف وصيغ البناء الأولي.",
        },
        {
          number: "٠٢",
          title: "القواعد والأوزان",
          desc: "شرح تفصيلي لقواعد النحو وأبواب الصرف مع التمارين المكثفة.",
        },
        {
          number: "٠٣",
          title: "التطبيق القرآني",
          desc: "إعمال القواعد في تحليل ونطق نصوص الذكر الحكيم وفهمها.",
        },
        {
          number: "٠٤",
          title: "التقييم والشهادة",
          desc: "اختبارات دورية ونهائية لقياس الكفاءة ومنح الشهادة المستحقة.",
        },
      ],
    },
    facultySection: {
      badge: "الهيئة التعليمية",
      title: "نخبة من أساتذة اللغة والعربية",
      description: "المعلم المؤهل هو ركيزة التحصيل العلمي الرصين.",
      transparencyNote:
        "وفقاً للسياسة المهنية للأكاديمية، لن تُعرض هنا إلا أسماء وسير الأساتذة الذين يباشرون الدورات الفعلية المعتمدة رسمياً، حفاظاً على المصداقية وتجنباً للأسماء الصورية. ستُنشر السير الذاتية المعتمدة مع إطلاق الحلقات الدراسية.",
    },
    resourcesSection: {
      badge: "المصادر المجانية",
      title: "حقائب تعليمية مساندة للطلاب",
      description: "ستطلق الأكاديمية قريباً مصادر رقمية مجانية لمساندة طلاب العلم في دراستهم.",
      upcomingResources: [
        {
          title: "مخطط القواعد النحوية الشامل",
          desc: "ملخص رقمي بصيغة PDF يجمع أبواب النحو ومفاتيح الإعراب.",
          badge: "قريباً",
        },
        {
          title: "دليل أبواب الفعل الثلاثي",
          desc: "جدول مرتب للأوزان الصرفية الأكثر دوراناً في النصوص الفصيحة.",
          badge: "قريباً",
        },
        {
          title: "معجم المفردات القرآنية الميسر",
          desc: "كتيب يوضح معاني المفردات الأكثر تكراراً في القرآن الكريم.",
          badge: "قريباً",
        },
      ],
    },
    testimonialsSection: {
      badge: "آراء الطلاب",
      title: "التزامنا بالصدق والأمانة",
      description: "مبدأ المصداقية التعليمية:",
      commitmentNotice:
        "نحن في أكاديمية نور الهدى نعتبر تجارب الطلاب الحقيقية مقياسنا الوحيد. ونظراً لأن هذه الدورات لا تزال في طور الإعداد والاعتماد، فإننا نرفض إدراج أي تقييمات مختلقة أو تصنيفات مصطنعة. سيتم نشر شهادات الطلاب الحقيقيين بعد اختتام الدفعات الأولى.",
    },
    ctaSection: {
      title: "ابدأ رحلتك في تعلم لغة القرآن",
      description:
        "لأية استفسارات حول الدورات، متطلبات التسجيل، أو المشورة التعليمية، تواصل مع فريق الأكاديمية مباشرة عبر واتساب.",
      whatsappButton: "تواصل عبر واتساب",
      quickNotice: "فريق الإرشاد متاح للرد على استفساراتكم ومساعدتكم في اختيار المسار الأنسب.",
    },
    footer: {
      aboutAcademy:
        "أكاديمية نور الهدى مؤسسة تعليمية رقمية متخصصة في تدريس لغة القرآن وعلوم العربية وفق أعلى المعايير المنهجية.",
      quickLinks: "روابط سريعة",
      academicPrograms: "البرامج التعليمية",
      contactInfo: "التواصل والاستعلام",
      copyright: "جميع الحقوق محفوظة لأكاديمية نور الهدى.",
      privacy: "سياسة الخصوصية",
      terms: "الشروط والأحكام",
    },
  },

  en: {
    locale: "en",
    direction: "ltr",
    site: {
      academyName: "Noorul Huda Academy",
      academyNameArabic: "أكاديمية نور الهدى",
      tagline: "Premier Online Institution for Arabic & Quranic Sciences",
      description:
        "Master classical Arabic syntax (Nahw), morphology (Sarf), conversational fluency, and Quranic comprehension through structured authentic pedagogy.",
    },
    nav: {
      courses: "Courses",
      about: "About Us",
      methodology: "Methodology",
      teachers: "Faculty",
      resources: "Free Resources",
      testimonials: "Testimonials",
      contact: "Contact",
      studentPortal: "Student Portal",
      whatsappConsult: "Advisory",
    },
    hero: {
      badge: "Authentic Online Arabic & Quranic Education",
      heading: "Master Classical and Quranic Arabic with Precision",
      subheading:
        "Develop deep fluency and grammatical mastery through authentic curriculum, dedicated mentorship, and a structured, flexible digital learning environment at Noorul Huda Academy.",
      exploreBtn: "Explore Proposed Courses",
      whatsappBtn: "Get Guidance via WhatsApp",
      trustFeatures: {
        feature1: "Authentic Scholarship",
        feature2: "Structured Progression",
        feature3: "Verifiable Certification",
      },
    },
    coursesSection: {
      badge: "Proposed Curriculum",
      title: "Foundational Arabic Language Programs",
      description:
        "Our initial three curriculum programs are being structured to guide students systematically from foundational grammar to Quranic textual comprehension.",
      draftNotice: "Note: Fee schedules, syllabus details, and cohorts will be officially announced upon administrative approval.",
      viewDetailsBtn: "Course Details",
      courses: [
        {
          id: "spoken-arabic",
          slug: "spoken-arabic",
          title: "Spoken Arabic (Al-Muhadathah)",
          category: "Communication",
          level: "Beginner to Intermediate",
          duration: "12 Weeks (Proposed)",
          badge: "Conversational",
          description:
            "Practical conversational drills, authentic phonetics, and dialogue mastery to build genuine confidence in spoken Arabic expression.",
          highlights: [
            "Everyday situational dialogues",
            "Phonetics & accurate articulation",
            "Interactive audio & speaking exercises",
            "Modern & classical contextual vocabulary",
          ],
          statusNotice: "Draft Outline — Registration will open soon",
          isDraft: true,
        },
        {
          id: "arabic-grammar-nahw",
          slug: "arabic-grammar-nahw",
          title: "Arabic Grammar (Al-Nahw)",
          category: "Syntax & Structure",
          level: "Foundational to Advanced",
          duration: "16 Weeks (Proposed)",
          badge: "Syntax Mastery",
          description:
            "A comprehensive study of sentence structure, declension rules (I'rab), and grammatical analysis with direct application to Quranic verses.",
          highlights: [
            "Nominal & verbal sentence structures",
            "Rules of overt & implied declension",
            "Systematic grammatical parsing (Tarkib)",
            "Direct application to Quranic passages",
          ],
          statusNotice: "Draft Outline — Curriculum under review",
          isDraft: true,
        },
        {
          id: "arabic-morphology-sarf",
          slug: "arabic-morphology-sarf",
          title: "Arabic Morphology (Al-Sarf)",
          category: "Etymology & Word Roots",
          level: "Foundational to Intermediate",
          duration: "14 Weeks (Proposed)",
          badge: "Root Patterns",
          description:
            "Master root letters, morphological paradigms (Awzan), verb conjugations, and subtle shifts in meaning essential for Quranic comprehension.",
          highlights: [
            "Primary & augmented triliteral verb paradigms",
            "Systematic conjugation drills & memorization",
            "Identification of irregular verb changes (Ta'leel)",
            "Unlocking nuances in Quranic vocabulary",
          ],
          statusNotice: "Draft Outline — Available upon formal confirmation",
          isDraft: true,
        },
      ],
    },
    aboutSection: {
      badge: "Vision & Ethos",
      title: "The Educational Mission of Noorul Huda Academy",
      p1: "Noorul Huda Academy is dedicated to delivering rigorous, authentic Arabic instruction that bridges classical Islamic scholarship with modern, accessible online learning methods.",
      p2: "We believe that understanding the Quran and classical heritage requires a firm, uncompromised grounding in the Arabic language, nurtured through systematic study rather than superficial shortcuts.",
      pillars: [
        {
          title: "Authentic Methodology",
          description: "Curriculum grounded in classical pedagogical tradition to build durable comprehension.",
        },
        {
          title: "Qualified Faculty",
          description: "Guidance from verified scholars and educators who provide clear academic mentorship.",
        },
        {
          title: "Uncompromising Integrity",
          description: "We strictly refrain from exaggerated promotional claims or fabricated credentials.",
        },
        {
          title: "Modern Digital LMS",
          description: "A secure, intuitive learning portal providing structured lesson progress, materials, and evaluations.",
        },
      ],
    },
    methodologySection: {
      badge: "Methodology",
      title: "A Progressive, Four-Stage Learning Journey",
      description: "Our instructional framework is structured around proven pedagogical principles:",
      steps: [
        {
          number: "01",
          title: "Foundations & Phonetics",
          desc: "Establishing accurate pronunciation, basic vocabulary, and essential terminology.",
        },
        {
          number: "02",
          title: "Grammar & Morphological Roots",
          desc: "In-depth study of syntactic and morphological rules with intensive practice.",
        },
        {
          number: "03",
          title: "Textual & Quranic Application",
          desc: "Applying acquired rules directly to Quranic texts and classical Arabic literature.",
        },
        {
          number: "04",
          title: "Assessment & Certification",
          desc: "Formal evaluation through quizzes and examinations leading to verified certificates.",
        },
      ],
    },
    facultySection: {
      badge: "Faculty",
      title: "Academic Mentorship",
      description: "Qualified teachers are the cornerstone of genuine academic growth.",
      transparencyNote:
        "Per academy policy, instructor profiles and accredited qualifications will be formally published alongside active cohort inaugurations. We uphold complete institutional honesty and do not display stock photos or placeholder profiles.",
    },
    resourcesSection: {
      badge: "Free Resources",
      title: "Academic Learning Aids for Students",
      description: "Noorul Huda Academy will soon release free digital supplementary study materials:",
      upcomingResources: [
        {
          title: "Comprehensive Nahw Reference Chart",
          desc: "A downloadable PDF summary of essential Arabic grammar tables and declension cues.",
          badge: "Coming Soon",
        },
        {
          title: "Triliteral Verb Paradigm Directory",
          desc: "A clear structural directory of Arabic verb root families (Abwab).",
          badge: "Coming Soon",
        },
        {
          title: "Essential Quranic Vocabulary Primer",
          desc: "A concise primer of high-frequency Quranic words with analytical notes.",
          badge: "Coming Soon",
        },
      ],
    },
    testimonialsSection: {
      badge: "Student Reviews",
      title: "Commitment to Truthfulness",
      description: "Our policy on institutional transparency:",
      commitmentNotice:
        "At Noorul Huda Academy, authentic student feedback is the only standard of success we recognize. Because these foundational programs are currently in development, we strictly avoid publishing simulated reviews or artificial star ratings. Real student reflections will be published with permission upon completion of initial cohorts.",
    },
    ctaSection: {
      title: "Begin Your Arabic Learning Journey",
      description:
        "For guidance on course tracks, prospective schedules, or enrollment inquiries, speak directly with an academic advisor via WhatsApp.",
      whatsappButton: "Chat on WhatsApp",
      quickNotice: "Our academic team is available to assist you during standard advising hours.",
    },
    footer: {
      aboutAcademy:
        "Noorul Huda Academy is an online educational institution dedicated to classical Arabic and Quranic instruction.",
      quickLinks: "Quick Links",
      academicPrograms: "Academic Programs",
      contactInfo: "Contact & Inquiries",
      copyright: "All rights reserved. Noorul Huda Academy.",
      privacy: "Privacy Policy",
      terms: "Terms & Conditions",
    },
  },
};
