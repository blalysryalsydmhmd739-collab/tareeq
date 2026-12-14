# تقرير المراجعة الهندسية والمنتج والأداء — طريق (Tareeq)

**التاريخ:** ديسمبر 2026 | **النطاق:** مراجعة تقنية واستراتيجية وتجربة مستخدم (بدون تعديل كود التطبيق)  
**البيئة المختبرة:** الكود المصدري (`main`) + مخرجات `npm run build` + المعاينة الحية على `https://tareeq-rouge.vercel.app` (ديسكتوب `1280×800` وموبايل `375×812`) + خريطة المعرفة `graphify-out/graph.json` (`836` عقدة، `2053` رابطاً، مبنية عند الكوميت `48b5eace`).

---

## الملخص التنفيذي الصريح (TL;DR)

منصة **طريق** تمتلك نية نبيلة وقواعد صلبة في **إمكانية الوصول (WCAG 2.2)**، والوضع عالي التباين (`7:1`)، وتطبيع البحث العربي، ووجود اختبارات وحدة (`148/148`)، ومخطط شبكة مواصلات تفاعلي (`/transit-map`) نظيف البيانات.  
**لكن بصراحة هندسية مطلقة:** هناك فجوة كبيرة بين ما تقوله ملفات التوثيق (`PROGRESS.md` / `EXPERT_AUDIT_REPORT.md`) وبين ما يحدث فعلياً في الكود وعلى الموقع الحي. الموقع حالياً يعاني من **أعطال أداء متسلسلة** تجعل البيانات لا تظهر للمستخدم إلا بعد **7.7 إلى 8.6 ثانية** على الإنترنت الفعلي رغم أن `DOMContentLoaded` ينتهي في ~700ms، كما يحتوي على **أخطاء تراكب بصرية فادحة** (أزرار التكبير مخفية خلف الهيدر، ومفتاح الخريطة مخفي خلف القائمة، وتداخل في هيدر الموبايل)، و**ميزات شكلية (Placebo Features)** لا تتصل بقاعدة البيانات أصلاً.

---

## 1. إيه اللي مبطّأ الموقع فعلاً؟ (Real Performance Bottlenecks — Evidence-Backed)

### قياسات البناء والحزم (`npm run build`) والموقع الحي (`https://tareeq-rouge.vercel.app`)
- **الصفحة الرئيسية `/`:** حجم الصفحة `57.9 kB` | **First Load JS = `295 kB`** (منها `173 kB` حزمة مشتركة على كل الصفحات).
- **صفحة `/profile`:** حجم الصفحة `208 kB` | **First Load JS = `428 kB`** (أثقل صفحة في التطبيق بسبب الاستيراد الثابت لمكتبتي `jsqr` و`qrcode` في [FamilyQrLinker.tsx](src/components/profile/FamilyQrLinker.tsx#L4-L5)).
- **صفحة `/onboarding`:** `108 kB` | **First Load JS = `328 kB`**.
- **صفحة `/transit-map`:** `18.5 kB` | **First Load JS = `256 kB`**.
- **أضخم الـ Chunks المولّدة فعلياً في `.next/static/chunks/`:**
  - `2543d6d0e1bfb64d.js`: **`612.0 KB`** (Supabase + SVG)
  - `cfa87781ebe641c2.js`: **`403.4 KB`** (Supabase)
  - `5d7271c25c5a0fe4.js`: **`287.5 KB`** (Framer Motion الكاملة + SVG)
  - `98e902c1a650fad4.js`: **`250.9 KB`**
  - `f5d50f607c8f4ce8.js`: **`184.3 KB`**
  - `432def5dbf639c34.js`: **`145.1 KB`** (Leaflet)
  - `e51fc70d5b32d22c.css`: **`96.6 KB`**
- **الملاحظ على الموقع الحي (`https://tareeq-rouge.vercel.app`):**
  - في التحميل البارد (Cold load) على الديسكتوب: `domcontentloaded = 1672 ms`، `load = 2787 ms`، `networkidle = 3289 ms` — ومع ذلك كان السايدبار لا يزال يعرض شاشة التحميل (`جاري البحث عن أماكن مجهزة في طريقك...`).
  - في التحميل الدافئ (Warm load): `domcontentloaded = 734 ms` (ديسكتوب) و`625 ms` (موبايل)، لكن أول ظهور فعلي لقائمة النتائج (`تم العثور على 403 أماكن و8 جراجات قريبة`) استغرق **`8662 ms` على الديسكتوب** و**`7721 ms` على الموبايل**.

### أخطر 5 اختناقات (Top 5 Bottlenecks) بالأدلة والأسطر

#### 1) تدمير وإعادة بناء خريطة Leaflet بالكامل مع كل نقرة أو تحديد موقع (INP & Tile Waterfall & Memory Leak)
- **المكان:** [LeafletFallbackMap.tsx:66-105](src/components/map/LeafletFallbackMap.tsx#L66-L105) + [MapExplorer.tsx:413-443](src/components/MapExplorer.tsx#L413-L443) + [TransitStopsLayer.tsx:64-91](src/components/map/TransitStopsLayer.tsx#L64-L91).
- **ماذا يحدث:** في `LeafletFallbackMap.tsx` السطر `105`، مصفوفة اعتماديات `useEffect` الخاص بإنشاء الخريطة تحتوي على `[center.lat, center.lng]`! النتيجة الكارثية: في كل مرة يتغير فيها `center` (سواء عند استجابة Geolocation عند الفتح، أو عند الضغط على أي علامة مكان حيث يستدعي `handleMapSelectPlace` دالة `setCenter`)، يقوم React بتشغيل دالة التنظيف `map.remove()` ويهدم الخريطة بالكامل ويُنشئ `L.map(...)` من الصفر ويعيد تحميل بلاطات OpenStreetMap (رُصد فعلياً إلغاء `10` من أصل `16` طلب بلاطات `status: 0` في التحميل البارد!).
- وبالمثل في `TransitStopsLayer.tsx:91`، تتكرر إعادة بناء كل علامات المواصلات من الصفر كلما تغير `userCenter.lat, userCenter.lng`.

#### 2) الشلال المزدوج في جلب البيانات وإعادة الجلب غير المبرر (API Waterfall & Redundant Fetches)
- **المكان:** [MapExplorer.tsx:211-311](src/components/MapExplorer.tsx#L211-L311) + [places-cache.ts:20-34](src/lib/places-cache.ts#L20-L34) + [places-service.ts:306-410](src/lib/places-service.ts#L306-L410).
- **ماذا يحدث:**
  1. عند فتح `/`، يبدأ `MapExplorer` بالجلب فوراً بإحداثيات الإسكندرية الافتراضية (`31.2089, 29.9092`)، ثم بعد أجزاء من الثانية عندما يرد `navigator.geolocation.getCurrentPosition`، يتغير `center` فيُلغى الطلب الأول أو تتكرر دورتا الجلب (`/api/v1/places/nearby` + `/api/v1/parking/available`) **مرتين** عند التشغيل (تأكيد حي: `1168 ms` ثم زوج ثانٍ بالإحداثيات الفعلية).
  2. دالة `fetchSpatialData` تعتمد في `useCallback` ([MapExplorer.tsx:295-307](src/components/MapExplorer.tsx#L295-L307)) على `activeFilter`, `selectedCategory`, `selectedFeatures`, `searchQuery`, و`onlyAvailable`... رغم أن `MapExplorer` يفلتر نفس الـ `places` محلياً أصلاً في `filteredPlaces` ([السطر 313](src/components/MapExplorer.tsx#L313))! أي نقرة على تبويب `مجهز بالكامل` أو كتابة حرف في البحث تمسح الشاشة وتعرض `<TareeqWheelchairLoader />` وتضرب السيرفر بطلبين جديدين!
  3. الأسوأ على السيرفر: ملف [places-cache.ts:20-34](src/lib/places-cache.ts#L20-L34) عبارة عن **Stub فارغ** (`return null` / `return false`)! والكود في `places-service.ts:355-407` يستورد ملف [alexandria-places.json](src/data/alexandria-places.json) (**`181 KB` / `461` مكاناً**) بالكامل، وينفذ Supabase RPC ثم يدمج كل الـ `461` مكاناً، وبسبب شرط السطر `402` (`if (inRadius.length < 20 || (!status && !hasAccessible))`) يتوسع النطاق إلى `15 كم` ويرجع **`403` مكان دفعة واحدة** في الـ JSON!

#### 3) تعليق الثغرة في `LazyMotion` وتحميل مكتبة `framer-motion` كاملة في الحزمة الأولى (TBT / Bundle Bloat)
- **المكان:** [Providers.tsx:41](src/components/Providers.tsx#L41)، [AccessibilityContext.tsx:4,203-204](src/context/AccessibilityContext.tsx#L4)، وملفات [TareeqLogo.tsx:4](src/components/ui/TareeqLogo.tsx#L4)، [TareeqWheelchairLoader.tsx:4](src/components/ui/TareeqWheelchairLoader.tsx#L4)، [ReportPlaceForm.tsx:4](src/components/reports/ReportPlaceForm.tsx#L4)، [KidsPlaceCard.tsx:4](src/components/kids/KidsPlaceCard.tsx#L4)، [TransitStopInspector.tsx:4](src/components/transit-graph/TransitStopInspector.tsx#L4).
- **ماذا يحدث:** `Providers.tsx` يلف التطبيق بـ `<LazyMotion features={domAnimation} strict>` لتقليل حجم الجافاسكريبت، و`AccessibilityContext.tsx` يكرر تغليف الشجرة بـ `<MotionConfig>` و`<LazyMotion>` بلا `strict`. الأهم أن `TareeqLogo` و`TareeqWheelchairLoader` (المستخدمين مباشرة في `Navbar` و`MapExplorer` على الصفحة الرئيسية) يستوردان `motion` الكامل بدلاً من `m`! هذا يُسقط فائدة `LazyMotion` تماماً ويحشو حزمة الجافاسكريبت الأولية بـ `framer-motion` كاملة (`287.5 KB` + `184.3 KB`).

#### 4) تضخم الـ DOM والرسوميات: `235–410` علامة Leaflet غير مجمّعة + طبقات `backdrop-filter: blur(28px)` + خريطة ثانية داخل الـ Drawer (TBT, INP, Memory)
- **المكان:** [LeafletFallbackMap.tsx:136-160](src/components/map/LeafletFallbackMap.tsx#L136-L160)، [MapExplorer.tsx:358-376](src/components/MapExplorer.tsx#L358-L376)، [PlaceDetailDrawer.tsx:3,54-57,1039-1045](src/components/places/PlaceDetailDrawer.tsx#L1039-L1045)، و[globals.css:165-240](src/app/globals.css#L165-L240).
- **ماذا يحدث:**
  - رغم تفعيل `preferCanvas: true` على الخريطة، فإن `LeafletFallbackMap` يستخدم `L.marker` مع `L.divIcon` (وليس `L.circleMarker` على Canvas)، مما يزرع **`235` إلى `410` عنصر DOM SVG** متداخلة دفعة واحدة في وسط الإسكندرية بدون Clustering!
  - عند تحريك الماوس فوق أي بطاقة، ينفّذ `MapExplorer.tsx:366` `document.querySelectorAll('.leaflet-marker-icon.tareeq-leaflet-marker')` ويلف على كل الـ 400 علامة لمقارنة `title.startsWith(...)` في كل حركة مؤشر!
  - لوحة الـ Liquid Glass تطبق `backdrop-filter: blur(28px) saturate(200%)` فوق خريطة حيّة ومئات علامات الـ SVG، مع مرشح SVG `feGaussianBlur` + `feDisplacementMap` في [Providers.tsx:51-77](src/components/Providers.tsx#L51-L77)، ما يرفع استهلاك الـ GPU/Composite على أجهزة أندرويد المتوسطة.
  - فتح تفاصيل أي مكان (`PlaceDetailDrawer` — حجمه وحده **`55.5 KB` / `1,278` سطراً**) يُنشئ **خريطة Leaflet ثانية كاملة** داخل الدرج ([السطر 1039](src/components/places/PlaceDetailDrawer.tsx#L1039)) ويطلق طلبين تلقائيين (`/api/v1/transit/route` في **`1424 ms`** + `POST /api/v1/ai/summarize-place`).

#### 5) تعطل/بطء سلسلة الذكاء الاصطناعي والمكونات المستوردة مبكراً (API Latency & Route Bloat)
- **المكان:** [gemini.ts:7-8](src/lib/gemini.ts#L7-L8)، [summarize-place/route.ts:159-166](src/app/api/v1/ai/summarize-place/route.ts#L159-L166)، [SearchFilterBar.tsx:5](src/components/SearchFilterBar.tsx#L5)، و[PlaceDetailDrawer.tsx:40-45](src/components/places/PlaceDetailDrawer.tsx#L40-L45).
- **ماذا يحدث:**
  - `GEMINI_MODEL` مضبوط افتراضياً على `'gemini-3.8-flash'` في `gemini.ts:7` (اسم موديل غير قياسي)، وإذا فشل في `summarize-place` أو `inspect-photo` أو `parse-search` لا يستخدم لا `GEMINI_FALLBACK_MODELS` ولا `ai-provider.ts`، بل يرمي الخطأ بعد وقت انتظار الشبكة ويعود للـ Fallback النصي!
  - في الواجهة: `SearchFilterBar.tsx` يستورد `SuggestPlaceModal` مبكراً، و`PlaceDetailDrawer.tsx` يستورد `ReportPlaceForm` و`ShowToDriverModal` و`ParkingOccupancyControl` مبكراً رغم أنها نوافذ حوارية لا تُفتح إلا عند النقر. وفي `/transit-map`، خريطة الـ SVG ([TransitGraphNodeLayer.tsx:205-232](src/components/transit-graph/TransitGraphNodeLayer.tsx#L205-L232)) تتجاهل `showAllLabels` وتضع `const showLabel = true` دائماً، فترسم عنصري `<text>` لكل من الـ 36 محطة مهما كان مستوى التصغير.

---

## 2. المميزات والحلول الناقصة (Missing High-Impact Features & UX Gaps)

تقييم المنصة من منظور مستخدم مصري حقيقي في شوارع الإسكندرية:

### أ) أعطال وتداخلات واجهة المستخدم الفعلية (رُصدت حياً على الموقع والكود)
1. **تداخل أزرار التحكم بالخريطة (Desktop & Mobile):**
   - **على الديسكتوب (`1280×800`):** أزرار `+` و`-` الخاصة بـ Leaflet مدفونة خلف زر `"تسجيل الدخول"` في الهيدر العلوي! السبب التقني: `LeafletFallbackMap.tsx:6` يستورد `leaflet/dist/leaflet.css` داخل Chunk كسول بعد `globals.css`، فيُلغي قاعدة `.leaflet-top { top: 5.25rem; }` في [globals.css:115](src/app/globals.css#L115). كما أن `<MapLegend />` ([MapLegend.tsx:9](src/components/map/MapLegend.tsx#L9)) موضوع عند `lg:bottom-4 lg:right-4` مباشرة خلف القائمة الجانبية (`w-[400px]`) ومخفي تحتها!
   - **على الموبايل (`375×812`):** في الهيدر العلوي، أيقونة البروفايل تتداخل مع تبويب `"المواصلات"` بنحو `45px` ([Navbar.tsx:224-292](src/components/Navbar.tsx#L224-L292)). وأيقونة الميكروفون تقطع نهاية نص الـ placeholder داخل حقل البحث ([SearchFilterBar.tsx:339](src/components/SearchFilterBar.tsx#L339)). والزر العائم `"عرض القائمة"` يتراكب فوق زر `"عرض التفاصيل والتقييم"` الأبيض داخل نافذة المعاينة المنبثقة!
2. **كارثة التباين في تبويب التصفية (`FilterStudioPanel.tsx`):**
   - العناوين الفرعية في [FilterStudioPanel.tsx:147,165,185](src/components/search/FilterStudioPanel.tsx#L147) مكتوبة بـ `text-slate-700 dark:text-zinc-200`. لأن المشروع يستخدم `@import "tailwindcss";` (Tailwind v4) بدون ربط `dark:` بسمة التطبيق، فإن أي مستخدم جهازه على Dark Mode يظهر له نص رمادي باهت جداً (`#e4e4e7`) فوق خلفية زجاجية بيضاء شبه شفافة تتسرب من خلالها ألوان علامات الخريطة!
3. **أعطال صفحة `/transit-map`:**
   - **فقدان رابط المحطة من التفاصيل:** [transit-map/page.tsx:11-15](src/app/transit-map/page.tsx#L11-L15) صفحة `'use client'` تقرأ `searchParams.stop` كـ prop عادي بدلاً من `useSearchParams()` — وهو سلوك مكسور في Next.js 15 عند الوصول المباشر بالرابط `/transit-map?stop=...`.
   - **تراكب شريط النتيجة على مفتاح الخريطة:** شريط ملخص المسار في [TransitGraphStatus.tsx:77](src/components/transit-graph/TransitGraphStatus.tsx#L77) (`bottom-4 left-1/2`) يغطي مفتاح الألوان في [TransitGraphChrome.tsx:54](src/components/transit-graph/TransitGraphChrome.tsx#L54) (`right-3 bottom-3`).
   - **أزرار متداخلة مخالفة لـ WCAG:** في [JourneyStepsPanel.tsx:118-176](src/components/transit-graph/JourneyStepsPanel.tsx#L118-L176)، بطاقة المرحلة تحمل `role="button"` وبداخلها `<button>` (`عرض المحطات في الطريق`) — عنصر تفاعلي داخل عنصر تفاعلي!

### ب) ميزات "شكلية" (Placebo / Mock) تكسر ثقة المستخدم
- **اقتراح مكان جديد (`SuggestPlaceModal.tsx:29-39`):** النموذج لا يرسل أي شيء لأي API ولا يحفظ أي ملف مرفق! يكتفي بمسح الحقول وإظهار رسالة نجاح وهمية، بل ويذكر *"رسوم رمزية كدعم لاستمرارية الموقع"* دون وجود أي آلية دفع أو إرسال!
- **ربط العائلة عبر QR/كود (`FamilyQrLinker.tsx:68-137`):** الربط بالكود اليدوي أو صورة QR لا يحفظ في قاعدة البيانات ولا يجلب موقع الطفل الحقيقي؛ السطر `81` و`126` يطبع حرفياً: `lastPlace: 'مكتبة الإسكندرية (مجهز بالكامل)'`! (وحده تبويب `OTP` يتصل بالباك إند لتوليد/التحقق من الرمز، لكن بدون تتبع حي لموقع الابن بعد الربط).
- **المراجعات والتعليقات (`PlaceDetailDrawer.tsx:381-449`):** مخزنة في `localStorage` فقط على جهاز المستخدم نفسه، وتبدأ كل الأماكن بتعليق ثابت مزيف باسم `"أحمد محمود — منذ يومين"`.
- **المفضلة (`src/lib/favorites.ts`):** محلية في `localStorage` فقط ولا تتزامن مع حساب المستخدم في Supabase، ولا تدعم حفظ المسارات المعتادة (مثل: من البيت إلى الجامعة).

### ج) الفجوات الحقيقية في حياة المستخدم المصري ذي الإعاقة
1. **ثقة بيانات الإتاحة (Accessibility Trust):**
   - لا يوجد **"تاريخ آخر تحقق ميداني"** (`last_verified_at`) ظاهر للمستخدم على البطاقة أو التفاصيل، ولا **معرض صور حقيقي للمدخل والمنحدر والحمام** موثق بالذكاء الاصطناعي وتاريخ التصوير. في مصر، المنحدر قد يُسد أو يتلف أو يُرفع بعد شهر، والعلامة الخضراء بلا تاريخ وتصوير ميداني قد توقع مستخدم الكرسي المتحرك في ورطة أمام عتبة مرتفعة.
   - للأشخاص **الصم وضعاف السمع**: شارة *"تواصل كتابي / إشارة متاح"* في [PlaceAccessibilitySpecs.tsx:33](src/components/places/PlaceAccessibilitySpecs.tsx#L33) تظهر ثابتة لكل الأماكن في وضع السمع دون فحص حقيقي لعمود `has_sign_language_or_written_support`! كما ينقص الموقع **"بطاقة تواصل فوري مع الموظف"** (شاشة نصية كبيرة مثل بطاقة السائق لطلب الخدمة في البنك أو المستشفى أو الصيدلية).
   - لـ **المكفوفين وضعاف البصر**: إزالة زر "اسأل الذكاء الاصطناعي" من `SearchFilterBar` جيدة للأداء، لكن غياب **وصف صوتي للاتجاه الدقيق للمدخل** (مثل: *"المدخل الرئيسي على شارع بورسعيد بعد التقاطع بـ 20 متر"*) وغياب **تنبيهات الاقتراب الصوتية/الاهتزازية** داخل `useLiveTripTracker` على الموبايل يضعف الاعتمادية الميدانية.
   - لـ **ذوي الحساسية الحسية والتوحد والأطفال**: الفلتر `"مكان هادئ"` يعتمد حالياً على Regex بسيط لأسماء الحدائق والمساجد والمكتبات ([MapExplorer.tsx:149-154](src/components/MapExplorer.tsx#L149-L154)) وليس على تقييمات ضوضاء وإضاءة حقيقية أو أوقات الذروة والهدوء.
2. **الواقعية على شبكات 3G/4G المصرية والانقطاع (Offline / PWA):**
   - لا يوجد `manifest.json` / `manifest.ts` ولا `Service Worker` (`public/sw.js` غير موجود). المستخدم في المواصلات أو داخل جراج تحت الأرض ينقطع عنده التطبيق فوراً عند تحديث الصفحة، رغم وجود `alexandria-places.json` و`FALLBACK_STOPS` جاهزين في المشروع!
3. **المواصلات والبحث في الإسكندرية:**
   - **البحث بالمعالم والمحاور (Landmarks):** الإسكندري لا يبحث فقط باسم المحل، بل يقول *"صيدلية قدام مكتبة الإسكندرية"* أو *"بنك في محطة الرمل"* أو *"مستشفى على الترام"*. البحث الحالي في `MapExplorer` يطابق `name_ar` و`formatted_address` (ومعظم عناوين `alexandria-places.json` مكتوب فيها فقط `"الإسكندرية، مصر"`!).
   - **أجرة وزحام المواصلات الحي:** بيانات `/transit-map` رائعة كمسارات و2026 fares، لكن لا يوجد زر سريع للإبلاغ عن **توقف خط ترام، زحام شديد، أو تعطل منحدر محطة** مع عرض أحدث 3 تقارير حية ووقتها، ولا تنبيه صوتي/اهتزازي عند الاقتراب من محطة النزول (`أنت على بعد محطة واحدة من سيدي جابر`).
   - **زر الطوارئ / مشاركة الرحلة الحية (SOS / Live Companion Link):** مشاركة الموقع الحالية ترسل رابط Google Maps ثابتاً للمكان (`PlaceNavigationActions.tsx:89`)، ولا توفر مشاركة رحلة حية أو زر تواصل طوارئ سريع مع المرافق المرتبط.

---

## 3. رأيك الصريح في المعمارية الحالية (Unfiltered Architectural Opinion)

### ما هو قوي فعلاً ويستحق البناء عليه
- **نظام التخصيص المتكيف (`AccessibilityContext`) والوضع عالي التباين (`7:1`) ووضع الأطفال (`64×64px`)** مبني بعقلية شمولية حقيقية وليس كإضافة تجميلية، مع دعم RTL كامل و`usePlaceSpeech` (`Edge Neural TTS` + Fallback محلي).
- **تطبيع البحث العربي (`src/lib/arabic-search.ts`):** احترافي، سريع، خفيف (`0` اعتماديات خارجية)، ويفهم المترادفات المصرية (`مشروع = ميكروباص`, `باركنج = جراج`, `أ/إ/آ`, `ة/ه`).
- **فصل مخطط المواصلات (`src/lib/transit/graph-layout.ts` و`journey-planner.ts`):** نظيف وقابل للاختبار المستقل، وقاعدة البيانات في Supabase منظفة (`36` محطة و`12` خطاً).
- **التحقق الأمني بالـ Zod وRBAC في `/api/v1/admin/*` و`/api/v1/family/otp/*`:** مصمم بوعي أمني جيد (مع ثغرات محددة أدناه).

### ما هو مبالغ فيه (Over-Engineered) أو هشّ وسينكسر مع نمو المستخدمين
1. **ثغرات أمنية ومنطقية خطيرة في قاعدة البيانات والتقارير (Critical Risks):**
   - **تجاوز المراجعة (Moderation Bypass):** في [POST /api/v1/reports](src/app/api/v1/reports/route.ts#L83-L89)، بمجرد أن يرسل أي مستخدم مسجل تقريراً واحداً، يقوم السيرفر فوراً بتحديث `places.accessibility_tier` قبل أن يراجعه أي مشرف! هذا يلغي عملياً قيمة لوحة `/admin` ويعرض الخريطة للتخريب بنقرة واحدة.
   - **فشل حتمي لتقارير 461 مكاناً من OSM:** جدول `accessibility_reports.place_id` في [001_init_postgis.sql:80](supabase/migrations/001_init_postgis.sql#L80) معرف كـ `UUID NOT NULL REFERENCES public.places(id)`، بينما `461` مكاناً في `alexandria-places.json` تحمل معرفات نصية مثل `"osm_293578673"`! إرسال أي تقرير ميداني على هذه الأماكن سينهار فوراً بخطأ `500` من Postgres!
   - **ثغرة RLS في التعديل الذاتي للتقارير:** سياسة `"Authenticated users can update own accessibility_reports"` في [001_init_postgis.sql:136-141](supabase/migrations/001_init_postgis.sql#L136-L141) لم يتم حذفها في `004_rbac_and_profiles.sql`، وبما أن سياسات Postgres `PERMISSIVE` تُجمع بـ `OR`، يمكن للمستخدم تعديل صف تقريره مباشرة عبر Supabase REST ورفع `moderation_status` إلى `'approved'`! كما أن قراءة `accessibility_reports` مفتوحة للجميع (`USING (true)`) شاملة التقارير المرفوضة وقيد المراجعة و`user_id`.
2. **ازدواجية Supabase + MongoDB + JSON Static File بدون استراتيجية موحدة:**
   - المشروع يربط بـ MongoDB Atlas في `mongodb.ts` و`tts/route.ts` و`summarize-place/route.ts`، لكن **`places-cache.ts` متروك كـ Stub لا يفعل شيئاً!** استيراد `mongodb` (`7.9.1`) من أجل كاش اختياري في بيئة Serverless مجانية يضيف خطر `serverSelectionTimeoutMS: 2000ms` في كل Cold Start إذا تعثر اتصال Atlas، بينما Supabase نفسه موجود أصلاً (وفيه `ai_summaries_cache` في `016_rate_limits_and_ai_cache.sql`!) أو يمكن استبداله بـ `Next.js Cache / Vercel CDN` مجاناً وبزمن استجابة أقل من 20ms.
   - `alexandria-places.json` (`181 KB`) يتم حقنه في كل Serverless Function تستورد `places-service.ts` وتُعاد معالجته مع كل طلب، مما يعني وجود **مصدرين للحقيقة** (Supabase `places` vs `alexandria-places.json`) تتضارب فيهما الـ IDs والتصنيفات.
3. **نظام الذكاء الاصطناعي الاحتياطي (Groq/Gemini Fallback) وهمي في المسارات الفعلية:**
   - يوجد ملف ممتاز في [src/lib/ai-provider.ts](src/lib/ai-provider.ts) يجمع Gemini → Groq (`llama-3.3-70b-versatile`) → Rule-based مع Timeout `4000ms`، ويوجد `GEMINI_FALLBACK_MODELS` في [src/lib/gemini.ts](src/lib/gemini.ts#L8) — **لكن لا يوجد أي Route في `src/app/api/v1/ai/*` يستدعي أياً منهما!** كل المسارات تستدعي `GEMINI_MODEL` (`'gemini-3.8-flash'`) مباشرة، وهو اسم موديل سيتسبب في فشل أو بطء معظم استدعاءات الذكاء الاصطناعي ما لم يُضبط `GEMINI_MODEL` يدوياً في Vercel Env.
4. **جمالية Liquid Glass على حساب الوضوح والأداء:**
   - استخدام `backdrop-filter: blur(28px)` + مرشح SVG `feDisplacementMap` + خلفيات شبه شفافة فوق خريطة مزدحمة يخلق فوضى بصرية في تبويب `التصفية` وعلى الشاشات الصغيرة، ويُضعف قابلية القراءة لذوي ضعف البصر والحساسية الحسية — وهو عكس الهدف الأساسي لتطبيق إتاحة!

---

## 4. خطة العمل المقترحة (Prioritized Roadmap — Zero-Cost / No-Credit-Card)

### المرحلة 1: مكاسب سريعة — Quick Wins (أقل من يوم شغل — أعلى عائد فوري)
| # | المهمة | الأثر المتوقع | الملفات المستهدفة |
|---|--------|---------------|-------------------|
| 1 | **إصلاح تدمير خريطة Leaflet وتكرار الجلب:** إزالة `[center.lat, center.lng]` من `useEffect` التهيئة، وفصل `fetchSpatialData` ليعتمد فقط على `(city/radius)` وتنفيذ الفلترة والبحث محلياً في `useMemo` بدون إظهار شاشة تحميل مع كل نقرة. | خفض زمن استجابة التفاعل من `~2–8s` إلى **`< 50ms`** وإلغاء إعادة تحميل بلاطات OSM. | `LeafletFallbackMap.tsx`, `MapExplorer.tsx`, `TransitStopsLayer.tsx` |
| 2 | **إصلاح تراكب الـ UI والتباين فوراً:** استيراد `leaflet.css` قبل `globals.css` (أو تحريك `.leaflet-top` بـ `!important`)، ونقل `MapLegend` ليسار الخريطة، وإزالة `dark:text-zinc-200` من `FilterStudioPanel`، وإصلاح عرض أزرار الهيدر والـ Placeholder في موبايل `375px`، ومنع تداخل أزرار المعاينة والـ CTA. | القضاء على **100% من مشاكل التراكب والـ `[occluded]`** المسجلة في الديسكتوب والموبايل. | `globals.css`, `MapLegend.tsx`, `FilterStudioPanel.tsx`, `Navbar.tsx`, `PlacePreviewPopup.tsx`, `TransitGraphStatus.tsx` |
| 3 | **تخفيف حزمة الجافاسكريبت (`-150KB+` على الأقل):** تحويل `motion` إلى `m` في `TareeqLogo`, `TareeqWheelchairLoader`, `ReportPlaceForm`, `KidsPlaceCard`, `TransitStopInspector`؛ وحذف `LazyMotion` المكرر في `AccessibilityContext`؛ وتحميل `jsqr` و`qrcode` ديناميكياً عند النقر فقط في `FamilyQrLinker`؛ وتحميل `ReportPlaceForm`, `SuggestPlaceModal`, `ShowToDriverModal` ديناميكياً؛ وإزالة الخريطة الثانية من `PlaceDetailDrawer`. | تقليص `/profile` من **`428 kB` إلى ~`230 kB`** وتسريع TBT على `/` والموبايل. | `TareeqLogo.tsx`, `TareeqWheelchairLoader.tsx`, `FamilyQrLinker.tsx`, `PlaceDetailDrawer.tsx`, `AccessibilityContext.tsx` |
| 4 | **إصلاح `GEMINI_MODEL` وتفعيل `ai-provider.ts`:** تغيير الافتراضي إلى `gemini-2.5-flash` وربط `summarize-place` و`parse-search` و`analyze-report` بـ `generateStructuredWithFallback` (Gemini → Groq مجاني → Rule-based). | عودة ميزات الذكاء الاصطناعي للعمل الفوري المجاني بدلاً من الـ Fallback الصامت. | `gemini.ts`, `src/app/api/v1/ai/*` |
| 5 | **إصلاح أعطال سريعة في التنقل والـ A11y:** استبدال `searchParams` في `transit-map/page.tsx` بـ `useSearchParams()`، وإزالة الأزرار المتداخلة في `JourneyStepsPanel.tsx`، وإصلاح `PlaceAccessibilitySpecs.tsx` ليعكس الحقول الحقيقية بدلاً من نصوص ثابتة في وضع السمع. | تفعيل رابط "عرض على شبكة المواصلات" وتصحيح التوافق مع قارئات الشاشة. | `transit-map/page.tsx`, `JourneyStepsPanel.tsx`, `PlaceAccessibilitySpecs.tsx` |

### المرحلة 2: ترقيات متوسطة المدى — Medium-Term Upgrades (أسبوع — إغلاق فجوات الثقة والميزات الناقصة)
1. **إغلاق ثغرات التقارير ودمج بيانات `alexandria-places.json` في Supabase (`Places` كـ Single Source of Truth):**
   - مزامنة كل الأماكن الـ `461` إلى Supabase بـ `UUID` حقيقي مع عمود `external_osm_id` (أو استخدام `google_place_id` كربط في API التقارير) حتى تعمل التقارير والصور على **كل الأماكن بلا استثناء**.
   - إزالة التحديث المباشر لـ `places.accessibility_tier` من `POST /api/v1/reports` ليمر عبر `/admin` (أو يتطلب إجماع تقريرين موثقين)، وتعديل سياسة RLS على `accessibility_reports` لمنع تعديل `moderation_status` من صاحب التقرير.
2. **تحويل الميزات الشكلية إلى ميزات حقيقية (Zero-Placebo):**
   - ربط `SuggestPlaceModal` بجدول `place_suggestions` في Supabase (مجاني) + رفع إثبات الصورة لـ Supabase Storage مع إزالة عبارة "الرسوم الرمزية" أو توضيح أنها غير مفعلة.
   - حفظ المراجعات الحقيقية والمفضلة في Supabase لكي لا تضيع عند تغيير الجهاز، وإلغاء المراجعة الوهمية الافتراضية (`أحمد محمود`).
   - إظهار **"تاريخ آخر تحقق"** + **معرض صور المدخل والمنحدر** في `PlaceDetailDrawer` (بناء ثقة حقيقية).
3. **تجميع علامات الخريطة (Marker Clustering) والـ Caching الحقيقي:**
   - استخدام `L.circleMarker` على Canvas أو `supercluster` (مكتبة JS صغيرة ~5KB مجانية) لتجميع الـ `400+` مكان عند التكبير البعيد، ما يجعل الخريطة تطير بسرعة `60fps` ويزيل التداخل البصري تماماً.
   - تقليص حمولة `/api/v1/places/nearby` إلى الحقول الضرورية فقط + حد أقصى `80` مكاناً مع Cache-Control حقيقي على Vercel Edge، والاستغناء عن MongoDB كاعتمادية صعبة أو تفعيل `places-cache.ts` عبر Supabase/In-Memory LRU.
4. **البحث بالمعالم الإسكندرانية + بطاقة التواصل للصم:**
   - إثراء `formatted_address` بأسماء الأحياء والمعالم (سموحة، محطة الرمل، الشاطبي، سيدي جابر، الورديان...) في قاعدة البيانات، وإضافة بطاقة نصية مكبرة في `PlaceDetailDrawer` لمساعدة الصم وضعاف السمع عند شباك الخدمة.

### المرحلة 3: التوسع والجاهزية الإنتاجية — Scale & Production Polish (لآلاف المستخدمين — مجاناً)
1. **دعم PWA والعمل أوفلاين (`Offline-First`) على شبكات 3G المصرية:**
   - إضافة `src/app/manifest.ts` + Service Worker خفيف يخزن Shell التطبيق وبيانات `/api/v1/transit/network` (`36` محطة و`12` خطاً) ومجموعة الأماكن الأساسية في Cache/IndexedDB، ليظل دليل المواصلات والخريطة المبدئية يعملان حتى مع انقطاع الإنترنت في الترام أو الأنفاق.
2. **تطوير التتبع الحي للمرافق العائلي والتنقل التعاوني (Real Family & Companion Link):**
   - تفعيل مشاركة رابط رحلة مؤقت مشفر (عبر Supabase Realtime Broadcast المجاني) بدلاً من `lastPlace` الثابت في `FamilyQrLinker.tsx`، وإضافة تنبيه صوتي/اهتزازي ذكي عند الاقتراب من محطة النزول (`< 250m`).
3. **نظام حوكمة وتوثيق مجتمعي (Community Trust & Freshness):**
   - عرض شارة `"تم التحقق هذا الأسبوع"` / `"يحتاج إعادة تأكيد"`، وإضافة زر بلاغ لحظي على مستوى خط المواصلات (زحام شديد / توقف خدمة / منحدر معطل) بتكلفة `0` عبر Supabase.
4. **مراقبة الأداء والجودة تلقائياً في CI:**
   - إضافة `@next/bundle-analyzer` + اختبار Playwright يراقب `CLS`, `overlapping bounding boxes`, وميزانية حجم الـ First Load JS (`< 220 kB` للصفحة الرئيسية) على كل Pull Request.
