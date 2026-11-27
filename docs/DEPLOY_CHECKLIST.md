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
