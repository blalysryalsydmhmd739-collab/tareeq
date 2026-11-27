# إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)

لتفعيل تسجيل الدخول بحساب Google في بيئة الإنتاج والتطوير، يرجى تنفيذ الخطوات الثلاث التالية:

## الخطوة 1: إعداد Google Cloud Console
1. افتح **Google Cloud Console** وانتقل إلى:
   `APIs & Services > Credentials > Create Credentials > OAuth client ID`
2. اختر نوع التطبيق: **Web application**.
3. أضف الرابط التالي ضمن **Authorized redirect URIs**:
   ```
   https://kmnbdcdkbxmtveugajbz.supabase.co/auth/v1/callback
   ```
4. احفظ الإعدادات وانسخ كلاً من **Client ID** و**Client Secret**.

## الخطوة 2: تفعيل مزود Google في Supabase
1. افتح لوحة تحكم **Supabase Dashboard** وانتقل إلى:
   `Authentication > Providers > Google`
2. فعّل الخيار (**Enable Sign in with Google**).
3. الصق **Client ID** و**Client Secret** اللذين نسختهما في الخطوة السابقة.
4. اضغط على **Save**.

## الخطوة 3: تشغيل ترحيل قاعدة البيانات (SQL Migration)
1. افتح **SQL Editor** في لوحة تحكم Supabase.
2. شغّل محتوى الملف `supabase/migrations/003_user_profile_fields.sql` لإضافة حقول الملف الشخصي (`age`, `gender`, `city`, `default_location`, `onboarding_completed`) وتفعيل المشغّل التلقائي `on_auth_user_created`.
