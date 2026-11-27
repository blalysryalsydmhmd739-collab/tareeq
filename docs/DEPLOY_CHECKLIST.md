# قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)

اتبع هذه الخطوات الأربع بالترتيب لنشر منصة **طريق** بأمان على بيئة الإنتاج:

## 1. النشر على Vercel وإعداد متغيرات البيئة
1. ارفع المستودع إلى **GitHub** (فرع `main`).
2. افتح لوحة تحكم **Vercel** واختر **Add New > Project** ثم استورد مستودع `tareeq`.
3. في **Project Settings > Environment Variables**، أضف جميع المتغيرات الموجودة في `.env.example`:
   - `NEXT_PUBLIC_GOOGLE_MAPS_KEY`
   - `GOOGLE_PLACES_SERVER_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `MONGODB_URI`
4. اضغط **Deploy** وانتظر اكتمال البناء، ثم تحقق من عمل `/api/health`.

## 2. تأمين MongoDB Atlas
1. افتح **MongoDB Atlas > Network Access** وأضف `0.0.0.0/0` للسماح لاتصالات دوال Vercel Serverless.
2. **مهم جداً قبل الإطلاق**: قم بتغيير كلمة مرور مستخدم قاعدة البيانات التطويرية من **Database Access** وحدّث `MONGODB_URI` في Vercel.

## 3. إعداد روابط Supabase Authentication
1. افتح **Supabase Dashboard > Authentication > URL Configuration**.
2. حدّث **Site URL** إلى رابط موقعك الحي على Vercel:
   `https://<your-app>.vercel.app`
3. أضف الرابط التالي في **Redirect URLs**:
   `https://<your-app>.vercel.app/**`

## 4. تقييد مفاتيح Google Cloud Console
1. افتح **Google Cloud Console > APIs & Services > Credentials**.
2. قيّد مفتاح `NEXT_PUBLIC_GOOGLE_MAPS_KEY` (HTTP referrers) ليقتصر على نطاق Vercel الحي:
   `https://<your-app>.vercel.app/*`
3. تأكد من وجود رابط استدعاء Supabase OAuth ضمن **Authorized redirect URIs** في عميل OAuth:
   `https://kmnbdcdkbxmtveugajbz.supabase.co/auth/v1/callback`

## 5. تشغيل مخطط قاعدة البيانات (إلزامي قبل النشر)
1. افتح **Supabase Dashboard > SQL Editor**.
2. نفّذ الملفات بالترتيب:
   `001_init_postgis.sql` → `002_spatial_functions.sql` → `003_user_profile_fields.sql` → `004_rbac_and_profiles.sql` → `005_storage_and_parking_logs.sql` → `006_grants_repair.sql`، ثم `seed.sql`.
3. **مهم:** الملف `006_grants_repair.sql` يمنح أدوار PostgREST (`anon`, `authenticated`, `service_role`) الصلاحيات المطلوبة. بدونه ستظهر أخطاء `permission denied for table places` و`permission denied for table parking_lots`.
4. تحقق سريع: افتح في المتصفح
   `https://kmnbdcdkbxmtveugajbz.supabase.co/rest/v1/places?select=id,name_ar&limit=1`
   مع ترويسة `apikey: <NEXT_PUBLIC_SUPABASE_ANON_KEY>` — يجب أن يعيد `200` وقائمة أماكن (وليس `401`).

## 6. التحقق بعد النشر
1. افتح `https://<your-app>.vercel.app/api/health` — يجب أن يعيد `{ "status": "ok", "services": { "supabase": true, "mongodb": true } }`.
2. إذا كانت `mongodb: false`، تحقق من `MONGODB_URI` ومن **Network Access** في Atlas (الخطوة 2).
3. افتح الصفحة الرئيسية وتأكد من ظهور الأماكن الحقيقية من Supabase بدل بيانات العرض التجريبية.
