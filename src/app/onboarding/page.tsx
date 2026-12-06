'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LocateFixed, MapPin, Save } from 'lucide-react';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import {
  onboardingProfileSchema,
  resolvePreferredModeForAge,
} from '@/lib/validators';
import type { UserGender } from '@/types/database';

const EGYPT_CITIES = [
  'الإسكندرية',
  'القاهرة',
  'الجيزة',
  'المنصورة',
  'طنطا',
  'أسيوط',
  'الأقصر',
  'أسوان',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { themeMode, setThemeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [age, setAge] = useState('');
  const [gender, setGender] = useState<UserGender>('prefer_not_to_say');
  const [city, setCity] = useState('الإسكندرية');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedAge = Number.parseInt(age, 10);
  const willSuggestKidsMode = !Number.isNaN(parsedAge) && parsedAge > 0 && parsedAge < 13;

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('متصفحك لا يدعم تحديد الموقع تلقائياً.');
      return;
    }

    setLocationStatus('جاري تحديد موقعك الحالي...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationStatus('تم تحديد موقعك الجغرافي بنجاح.');
      },
      () => {
        setLocationStatus('تعذر الوصول للموقع. يمكنك اختيار المدينة يدوياً.');
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = onboardingProfileSchema.safeParse({
      age,
      gender,
      city,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });

    if (!parsed.success) {
      const firstError =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
        'يرجى التحقق من البيانات المدخلة.';
      setErrorMsg(firstError);
      return;
    }

    setIsSubmitting(true);
    const nextMode = resolvePreferredModeForAge(parsed.data.age, themeMode);
    setThemeMode(nextMode);

    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      try {
        const supabase = getSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          await supabase
            .from('users')
            .update({
              age: parsed.data.age,
              gender: parsed.data.gender,
              city: parsed.data.city,
              preferred_mode: nextMode,
              default_location:
                parsed.data.lat != null && parsed.data.lng != null
                  ? `POINT(${parsed.data.lng} ${parsed.data.lat})`
                  : null,
              onboarding_completed: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', user.id);
        }
      } catch {
        // Continue to home even if offline/demo
      }
    }

    setIsSubmitting(false);
    router.push('/');
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-8 sm:px-6">
      <header
        className={`mb-6 flex items-center gap-3 rounded-3xl p-4 sm:px-5 ${
          isHighContrast ? 'border-2 border-yellow-300 bg-black text-white' : 'liquid-glass text-slate-950'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
            isHighContrast ? 'bg-yellow-300 text-black' : 'bg-[#111111] text-white'
          }`}
        >
          <MapPin className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold">إعداد الملف الشخصي — طريق</h1>
          <p className="text-sm opacity-85">
            ساعدنا في تخصيص تجربة الوصول المناسبة لك
          </p>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className={`flex flex-col gap-6 rounded-3xl border p-6 ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-white'
              : 'liquid-glass text-slate-900'
          }`}
        >
          {/* Age */}
          <div>
            <label htmlFor="onboarding-age" className="block text-base font-bold">
              العمر
            </label>
            <p id="age-hint" className="mt-1 text-sm opacity-80">
              إذا كان العمر أقل من 13 عاماً، سيتم تفعيل وضع الأطفال تلقائياً.
            </p>
            <input
              id="onboarding-age"
              type="number"
              min={1}
              max={120}
              required
              aria-describedby="age-hint"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="مثال: 25"
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-4 text-base font-bold text-slate-900 shadow-inner"
            />
            {willSuggestKidsMode && (
              <p
                role="status"
                className="mt-2 rounded-xl bg-amber-100 p-3 text-sm font-bold text-slate-950"
              >
                سيتم تفعيل وضع الأطفال (أزرار كبيرة وتجربة مبسطة) تلقائياً!
              </p>
            )}
          </div>

          {/* Gender */}
          <fieldset>
            <legend className="mb-2 text-base font-bold">الجنس</legend>
            <LiquidSegmentedControl<UserGender>
              ariaLabel="اختيار الجنس"
              fullWidth
              compactMobile
              value={gender}
              onChange={setGender}
              options={[
                { value: 'male', label: 'ذكر' },
                { value: 'female', label: 'أنثى' },
                { value: 'prefer_not_to_say', label: 'أفضل عدم التحديد' },
              ]}
            />
          </fieldset>

          {/* City & Geolocation */}
          <div>
            <label htmlFor="onboarding-city" className="block text-base font-bold">
              الموقع / المدينة
            </label>
            <p id="city-hint" className="mt-1 text-sm opacity-80">
              اختر مدينتك أو استخدم التحديد التلقائي لعرض الأماكن القريبة منك.
            </p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <select
                id="onboarding-city"
                aria-describedby="city-hint"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="min-h-[48px] flex-1 rounded-2xl border border-slate-900/15 bg-white/85 px-4 text-base font-bold text-slate-900 shadow-inner"
              >
                {EGYPT_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleDetectLocation}
                aria-label="تحديد موقعي الحالي تلقائياً"
                className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-slate-900 hover:bg-white"
              >
                <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>تحديد موقعي الحالي تلقائياً</span>
              </button>
            </div>
            {locationStatus && (
              <p role="status" className="mt-2 text-sm font-medium">
                {locationStatus}
              </p>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border-2 border-red-700 bg-red-50 p-3 text-sm font-bold text-red-900"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            aria-label="حفظ الملف الشخصي والانتقال إلى الخريطة"
            className={`liquid-sheen inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base font-extrabold shadow-md transition-colors disabled:opacity-60 ${
              isHighContrast
                ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                : 'bg-[#111111] text-white hover:bg-black'
            }`}
          >
            <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{isSubmitting ? 'جاري الحفظ...' : 'حفظ والمتابعة'}</span>
          </button>
        </form>
      </main>
    </div>
  );
}
