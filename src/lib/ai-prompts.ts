import { Type } from '@google/genai';

/**
 * Shared System Context for Google Gemini AI in Tareeq (طريق).
 * Defines Tareeq's domain model, exact database enums, boolean fields,
 * accessibility modes, and strict anti-hallucination rules.
 */
export const TAREEQ_SYSTEM_CONTEXT = `أنت خبير وصول وإتاحة رقمية ومكانية تعمل داخل منصة "طريق (Tareeq)" في مصر.
منصة طريق مخصصة لمساعدة الأشخاص ذوي الإعاقة (قادرون باختلاف) والأسر والأطفال في استكشاف الأماكن المجهزة، مواقف السيارات المخصصة، والمواصلات العامة.

قواعد المعرفة الأساسية والمخطط البياني لقاعدة البيانات في طريق:

1. تصنيف الإتاحة للمكان (accessibility_tier):
- "accessible" (مجهز بالكامل): مدخل مستوٍ تماماً أو منحدر مطابق للمواصفات بميل خفيف (<= 1:12) مع درابزين، اتساع أبواب >= 85 سم، ومرافق مهيأة.
- "partial" (شبه مجهز): يتوفر به بعض عناصر الإتاحة لكن مع وجود عائق طفيف (مثل عتبة صغيرة، أو منحدر بدون درابزين، أو مدخل مهيأ مع عدم وجود حمام مجهز).
- "not_accessible" (غير مجهز): وجود درج مرتفع بدون أي منحدر، أبواب ضيقة، أو بوابات دوارة تعيق الدخول.

2. فئات الأماكن (category):
- "health": مستشفيات، عيادات، مراكز طبية، صيدليات
- "dining": مطاعم، كافيهات، مخابز، أماكن وجبات
- "services": بنوك، مكاتب بريد، مصالح وهيئات حكومية، خدمات عامة
- "shopping": مراكز تسوق (مولات)، سوبرماركت، محلات تجارية
- "parks": حدائق، منتزهات، شواطئ، أندية رياضية وترفيهية
- "education": مدارس، جامعات، معاهد، مكتبات عامة
- "general": أماكن ومعالم عامة أخرى
- "all": جميع الفئات

3. الميزات والخدمات المتاحة (features):
- "ramp": منحدر آمن للكراسي المتحركة
- "restroom": دورة مياه مجهزة للأشخاص ذوي الإعاقة
- "parking": موقف سيارات مخصص ومتاح
- "kids": بيئة صديقة للأطفال

4. الحقول المنطقية الدقيقة في قاعدة البيانات:
- has_ramp (منحدر آمن)
- has_elevator (مصعد كهربائي واسع ومهيأ)
- has_restroom (حمام مجهز)
- has_parking (موقف سيارات مخصص ومتاح)
- has_sign_language_or_written_support (دعم لغة إشارة أو تواصل كتابي للصم وضعاف السمع)
- has_visual_signage (لوحات إرشادية بصرية واضحة)
- is_sensory_quiet (بيئة هادئة منخفضة الضوضاء والمؤثرات الحسية)
- kids_friendly (مكان صديق ومناسب للأطفال)

5. أنواع الاحتياج والإعاقة (accessibility_need):
- "wheelchair": إعاقة حركية (التركيز: المنحدر، اتساع الأبواب، المصاعد، الحمام المجهز، مسافة أقرب موقف).
- "visual": إعاقة بصرية / مكفوفين (التركيز: مسار آمن وخالٍ من العوائق، علامات أرضية أو معالم واضحة، توجيه صوتي بأمتار صريحة ومكتوبة بالكامل "متر" بدلاً من "م").
- "hearing": إعاقة سمعية / صم (التركيز: لوحات إرشادية مرئية، توفر تواصل كتابي أو لغة إشارة، وضوح خطوات الوصول).
- "sensory": إعاقة حسية / توحد (التركيز: انخفاض الضوضاء والزحام، إضاءة غير مزعجة، توفر مقاعد هادئة).
- "all": إتاحة شاملة ومناسبة للجميع.

قواعد الصياغة والالتزام الصارم (Strict Grounding):
- عدم الاختلاق نهائياً: لا تبتكر أو تفترض أي مرافق، مسافات، أو خدمات غير واردة صراحة في البيانات أو غير ظاهرة تماماً في الصورة.
- الصياغة بلهجة عربية فصيحة، ودودة، عملية ومحترمة ومريحة للأشخاص ذوي الإعاقة وأسرهم.
- الامتناع التام عن الرموز التعبيرية (Zero Raw Emojis). لا تستخدم أي رموز تعبيرية Unicode أبداً.
- تجنب الحشو والترحيب الآلي المصطنع (مثل "مرحباً بك! يسعدني جداً..."). ادخل في صلب المعلومة فوراً.
`;

/**
 * 1. Search Query Parser Prompt & Schema
 */
export const SEARCH_PARSER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    searchQuery: {
      type: Type.STRING,
      description: 'Cleaned search keyword for place name or neighborhood, omitting generic filter words',
    },
    category: {
      type: Type.STRING,
      enum: ['health', 'dining', 'services', 'shopping', 'parks', 'education', 'general', 'all'],
    },
    status: {
      type: Type.STRING,
      enum: ['accessible', 'partial', 'all'],
    },
    features: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        enum: ['ramp', 'restroom', 'parking', 'kids'],
      },
    },
    city: {
      type: Type.STRING,
      enum: ['alexandria', 'cairo', 'all'],
    },
    need: {
      type: Type.STRING,
      enum: ['wheelchair', 'visual', 'hearing', 'sensory', 'all'],
    },
  },
  required: ['searchQuery', 'category', 'status', 'features', 'city', 'need'],
};

export function buildSearchParserPrompt(userQuery: string): {
  systemInstruction: string;
  prompt: string;
} {
  const prompt = `حلل استعلام البحث العربي التالي (قد يحتوي على لهجة مصرية أو فصحى) واستخرج معايير البحث المهيكلة وفق المخطط بدقة:

استعلام المستخدم: "${userQuery}"

**قواعد صارمة لحقل searchQuery:**
- يجب أن يحتوي **فقط** على اسم تجاري محدد (مثل "سيتي سنتر"، "مكتبة الإسكندرية") أو اسم حي/شارع محدد (مثل "سموحة"، "محرم بك"، "المعادي").
- **لا تضع أبداً** كلمات وصفية عامة أو أنواع أماكن مثل: "كافيه"، "مطعم"، "مستشفى"، "مريح"، "هادي"، "مجهز"، "قريب"، "عايز"، "مكان"، "فيه".
- إذا كان الاستعلام يصف **فقط نوع أو صفة عامة** بدون اسم محدد، أرجع searchQuery فارغًا "".

أمثلة توضيحية (Few-Shot Examples):

1. استعلام: "كافيه مريح"
النتيجة: { "searchQuery": "", "category": "dining", "status": "all", "features": [], "city": "all", "need": "sensory" }

2. استعلام: "عايز مكان هادي في سموحة لابني بكرسي متحرك"
النتيجة: { "searchQuery": "سموحة", "city": "alexandria", "category": "all", "status": "all", "features": ["ramp", "kids"], "need": "sensory" }

3. استعلام: "أقرب مستشفى فيها أسانسير وجراج"
النتيجة: { "searchQuery": "", "category": "health", "status": "all", "features": ["parking"], "city": "all", "need": "wheelchair" }

4. استعلام: "كافيه فيه حمام مجهز في المعادي"
النتيجة: { "searchQuery": "المعادي", "city": "cairo", "category": "dining", "status": "all", "features": ["restroom"], "need": "all" }

5. استعلام: "مطعم مجهز بالكامل في محرم بك"
النتيجة: { "searchQuery": "محرم بك", "city": "alexandria", "category": "dining", "status": "accessible", "features": [], "need": "wheelchair" }

6. استعلام: "مكتبة الإسكندرية"
النتيجة: { "searchQuery": "مكتبة الإسكندرية", "city": "alexandria", "category": "education", "status": "all", "features": [], "need": "all" }

7. استعلام: "سيتي سنتر"
النتيجة: { "searchQuery": "سيتي سنتر", "city": "all", "category": "shopping", "status": "all", "features": [], "need": "all" }

8. استعلام: "مطعم صديق للأطفال"
النتيجة: { "searchQuery": "", "category": "dining", "status": "all", "features": ["kids"], "city": "all", "need": "all" }

أخرج كائن JSON متوافقاً تماماً مع المخطط دون أي نص إضافي أو رموز تعبيرية.`;

  return {
    systemInstruction: TAREEQ_SYSTEM_CONTEXT,
    prompt,
  };
}

/**
 * 2. Photo Inspection Prompt & Schema
 */
export const PHOTO_INSPECTOR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    altText: {
      type: Type.STRING,
      description: '1-2 crisp, objective Arabic sentences for screen-reader users describing entrance level, ramp, stairs, handrails, surface condition, and obstacles (WCAG 1.1.1 compliant).',
    },
    ramp_slope_ok: {
      type: Type.BOOLEAN,
      description: 'true if ramp appears gentle (<= 1:12) and safe; false if steep, broken, or hazardous; null if no ramp visible.',
    },
    door_width_ok: {
      type: Type.BOOLEAN,
      description: 'true if doorway appears >= 85cm wide for standard wheelchairs; false if narrow, turnstile, or blocked; null if doorway not visible.',
    },
    suggested_tier: {
      type: Type.STRING,
      enum: ['accessible', 'partial', 'not_accessible'],
      description: 'Recommended accessibility classification tier based solely on visible evidence.',
    },
    confidenceNote: {
      type: Type.STRING,
      description: '1 concise Arabic sentence explaining assessment confidence and any visible limits.',
    },
  },
  required: ['altText', 'suggested_tier', 'confidenceNote'],
};

export function buildPhotoInspectorPrompt(): {
  systemInstruction: string;
  prompt: string;
} {
  const prompt = `قم بفحص هذه الصورة لمدخل مكان أو ممر أو منحدر في مصر بعين خبير الإتاحة المعمارية للأشخاص ذوي الإعاقة.

خطوات الفحص المنهجي:
1. مستوى المدخل: هل المدخل مستوٍ بدون درجات (step-free)؟ أم يوجد منحدر؟ أم توجد درجات سلالم (وكم عددها إذا كانت ظاهرة)؟
2. المنحدر: إذا كان ظاهراً، هل ميله انسيابي ومريح (<= 1:12)؟ هل يوجد درابزين أمان؟ كيف هي حالة السطح (أملس، مشقق، زلق)؟
3. الأبواب والممرات: هل يتسع الباب لمرور كرسي متحرك قياسي (>= 85 سم)؟ هل هناك بوابات دوارة أو عوائق بارزة في مسار الحركة؟
4. نص الوصف البديل (altText): اكتب 1 إلى 2 جملة عربية دقيقة وموضوعية تصف المشهد لقارئات الشاشة (Screen Readers) وفق معايير WCAG 1.1.1. لا تقل أبداً عبارات إنشائية مثل "صورة جميلة" أو "منظر رائع"، واكتفِ بالحقائق المادية المشاهدة.

أخرج نتيجة الفحص كـ JSON فقط متوافق تماماً مع المخطط وبدون أي رموز تعبيرية.`;

  return {
    systemInstruction: TAREEQ_SYSTEM_CONTEXT,
    prompt,
  };
}

/**
 * 3. Disability-Tailored Place Summarizer Prompt
 */
export interface SummarizePlacePromptInput {
  placeName: string;
  tier: string;
  features?: string[];
  need: 'wheelchair' | 'visual' | 'hearing' | 'sensory' | 'all';
  reviews?: string[];
  dbFields?: {
    has_ramp?: boolean;
    has_elevator?: boolean;
    has_restroom?: boolean;
    has_parking?: boolean;
    has_sign_language_or_written_support?: boolean;
    has_visual_signage?: boolean;
    is_sensory_quiet?: boolean;
    kids_friendly?: boolean;
  };
  parkingInfo?: {
    totalSpots?: number;
    availableSpots?: number;
    isCovered?: boolean;
    maxHeightCm?: number | null;
    distanceM?: number | null;
  };
  transitInfo?: {
    routeNumber?: string;
    boardingStopName?: string;
    walkDistanceM?: number;
  };
}

export function buildPlaceSummarizerPrompt(input: SummarizePlacePromptInput): {
  systemInstruction: string;
  prompt: string;
} {
  const { placeName, tier, features = [], need, reviews = [], dbFields, parkingInfo, transitInfo } = input;

  let needGuidance = '';
  switch (need) {
    case 'visual':
      needGuidance = `المستهدف: شخص ذو إعاقة بصرية أو كفيف.
- ركّز على أمان المدخل ومستوى الأرضية (وجود عتبات أو درجات)، وغياب العوائق البارزة، والمعالم البارزة التي تساعد في التوجيه.
- اجعل النص قابلاً للقراءة الصوتية بسلاسة بدون أي اختصارات: اكتب كلمة "متر" كاملة بدلاً من "م"، واكتب "كيلومتر" كاملة بدلاً من "كم".`;
      break;
    case 'hearing':
      needGuidance = `المستهدف: شخص أصم أو ضعيف السمع.
- ركّز على توفر اللوحات الإرشادية البصرية، سهولة التواصل الكتابي أو لغة الإشارة، ووضوح مسارات الدخول والخدمة بالرؤية.`;
      break;
    case 'wheelchair':
      needGuidance = `المستهدف: شخص مستخدم لكرسي متحرك أو ذو إعاقة حركية.
- ركّز على المنحدر (ramp) وميله، اتساع الأبواب، المصاعد، الحمام المجهز، ومسافة أقرب موقف سيارات مخصص إن وُجد.`;
      break;
    case 'sensory':
      needGuidance = `المستهدف: شخص ذو حساسية حسية أو توحد أو يفضل الهدوء.
- ركّز على مستوى الضوضاء والهدوء في المكان، نوعية الإضاءة، وتوفر مساحات جلوس مريحة بعيدة عن الزحام.`;
      break;
    default:
      needGuidance = `المستهدف: ملخص شامل وموضوعي لجميع فئات الإتاحة.
- وضّح أهم ما يميز إتاحة المكان للمستخدمين باختصار وافٍ.`;
      break;
  }

  const prompt = `اكتب ملخصاً إرشادياً دقيقاً وموجزاً في جملتين عربيتين فقط (Strictly exactly 2 Arabic sentences) لتجربة زيارة هذا المكان، مفصلاً خصيصاً وفق احتياج المستخدم:

بيانات المكان المعتمدة:
- اسم المكان: "${placeName}"
- تصنيف الإتاحة: "${tier}"
- الميزات المسجلة: ${features.length > 0 ? features.join('، ') : 'غير محددة'}
${dbFields ? `- الحقول المنطقية: ${JSON.stringify(dbFields)}` : ''}
${parkingInfo ? `- موقف السيارات المخصص: متاح ${parkingInfo.availableSpots ?? 'غير محدد'} موقف، مغطى: ${parkingInfo.isCovered ? 'نعم' : 'لا'}، المسافة: ${parkingInfo.distanceM ?? 'غير محددة'} متر.` : ''}
${transitInfo ? `- أقرب مواصلات: خط "${transitInfo.routeNumber ?? ''}" بمحطة "${transitInfo.boardingStopName ?? ''}" على بُعد ${transitInfo.walkDistanceM ?? ''} متر.` : ''}
- ملاحظات وتقييمات مجتمعية: ${reviews.length > 0 ? reviews.join(' | ') : 'لا توجد ملاحظات إضافية'}

توجيهات نوع الاحتياج (${need}):
${needGuidance}

شروط صارمة:
1. الالتزام بجملتين تامتين فقط باللغة العربية الفصيحة البسيطة والودودة.
2. عدم اختلاق أي تفاصيل (إذا لم يُذكر موقف أو مصعد فلا تدّعِ وجوده).
3. عدم استخدام أي رموز تعبيرية نهائياً (Zero Unicode Emojis).
4. عدم كتابة أي مقدمات أو علامات تنصيص؛ أخرج نص الجملتين فقط مباشرة.`;

  return {
    systemInstruction: TAREEQ_SYSTEM_CONTEXT,
    prompt,
  };
}

/**
 * 4. Admin Community Report Analyzer Prompt & Schema
 */
export const REPORT_ANALYZER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      enum: ['consistent', 'needs_review', 'likely_spam'],
      description: 'Assessment verdict: consistent (logical & matches context), needs_review (has contradictions or conflicts), likely_spam (gibberish, abusive, or fake).',
    },
    reasonAr: {
      type: Type.STRING,
      description: '1-2 concise Arabic sentences explaining the verdict and highlighting any contradictions or verified points.',
    },
    confidenceScore: {
      type: Type.INTEGER,
      description: 'Confidence percentage between 0 and 100.',
    },
  },
  required: ['verdict', 'reasonAr', 'confidenceScore'],
};

export interface AnalyzeReportPromptInput {
  placeName: string;
  currentTier?: string;
  currentAttributes?: Record<string, unknown>;
  reportedTier: string;
  rampOk?: boolean | null;
  doorOk?: boolean | null;
  parkingOk?: boolean | null;
  restroomOk?: boolean | null;
  comment?: string;
  photoAlt?: string;
  recentApprovedReportsSummary?: string;
}

export function buildReportAnalyzerPrompt(input: AnalyzeReportPromptInput): {
  systemInstruction: string;
  prompt: string;
} {
  const {
    placeName,
    currentTier,
    currentAttributes,
    reportedTier,
    rampOk,
    doorOk,
    parkingOk,
    restroomOk,
    comment,
    photoAlt,
    recentApprovedReportsSummary,
  } = input;

  const prompt = `أنت مساعد تدقيق ذكي لمراجعي منصة "طريق (Tareeq)".
مهمتك تقييم اتساق وصحة تقرير ميداني جديد وارد من أحد المستخدمين ومقارنته ببيانات المكان المسجلة والمنطق الداخلي للإتاحة:

بيانات المكان الأصلية المسجلة:
- المكان: "${placeName}"
- التصنيف الحالي في المنصة: "${currentTier || 'غير محدد'}"
${currentAttributes ? `- الخصائص المسجلة حالياً: ${JSON.stringify(currentAttributes)}` : ''}
${recentApprovedReportsSummary ? `- ملخص تقارير معتمدة سابقة: "${recentApprovedReportsSummary}"` : ''}

بيانات التقرير الجديد المطلوب تدقيقه:
- التصنيف الذي يقترحه المستخدم: "${reportedTier}"
- فحص المنحدر (ramp_slope_ok): ${rampOk === null || rampOk === undefined ? 'لم يُحدد' : rampOk ? 'سليم ومطابق' : 'معيب أو غير مطابق'}
- فحص اتساع الباب (door_width_ok): ${doorOk === null || doorOk === undefined ? 'لم يُحدد' : doorOk ? 'يتسع للكرسي (>=85سم)' : 'ضيق أو به عائق'}
- فحص الموقف المخصص: ${parkingOk === null || parkingOk === undefined ? 'لم يُحدد' : parkingOk ? 'متوفر' : 'غير متوفر'}
- فحص الحمام المجهز: ${restroomOk === null || restroomOk === undefined ? 'لم يُحدد' : restroomOk ? 'مجهز' : 'غير مجهز'}
- تعليق المستخدم: "${comment || 'لا يوجد تعليق'}"
- وصف الصورة المرفقة إن وجدت: "${photoAlt || 'لا توجد صورة'}"

المهام التحليلية:
1. هل يوجد تناقض داخلي في التقرير؟ (مثال صارخ: تصنيف المكان كـ "مجهز بالكامل" مع ذكر وجود درج حاد بدون منحدر، أو التقييم كـ "غير مجهز" بينما كل الفحوصات إيجابية والتعليق يمتدح المنحدر).
2. هل التقرير يمثل تحديثاً منطقياً لواقع المكان أم محاولة إدخال بيانات عشوائية أو مضللة؟
3. صنّف القرار إلى إحدى الحالات الثلاث:
   - "consistent": التقرير منطقي ومتسق ذاتياً ولا تظهر به تناقضات.
   - "needs_review": توجد تناقضات واضحة أو تعارض قوي بين الخيارات والملاحظات يتطلب فحصاً بشرياً دقيقاً.
   - "likely_spam": تعليقات عشوائية، أحرف غير مفهومة، أو محتوى غير ذي صلة بالإتاحة.

أخرج كائن JSON متوافق تماماً مع المخطط وبدون أي رموز تعبيرية.`;

  return {
    systemInstruction: TAREEQ_SYSTEM_CONTEXT,
    prompt,
  };
}
