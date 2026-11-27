'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LocateFixed, MapPin, Save } from 'lucide-react';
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
      <header className="mb-6 flex items-center gap-3 border-b border-slate-300 pb-4">
        <span
          aria-hidden="true"
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-800 text-white"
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
          className={`flex flex-col gap-6 rounded-2xl border-2 p-6 ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-white'
              : 'border-slate-300 bg-white text-slate-900'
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
              className="mt-2 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-4 text-base font-bold"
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
            <legend className="text-base font-bold">الجنس</legend>
            <div
              role="radiogroup"
              aria-label="اختيار الجنس"
              className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {(
                [
                  { id: 'male', label: 'ذكر' },
                  { id: 'female', label: 'أنثى' },
                  { id: 'prefer_not_to_say', label: 'أفضل عدم التحديد' },
                ] as const
              ).map((option) => (
                <label
                  key={option.id}
                  className={`flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border-2 px-4 py-2 font-bold ${
                    gender === option.id
                      ? 'border-emerald-800 bg-emerald-50 text-slate-950'
                      : 'border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={option.id}
                    checked={gender === option.id}
                    onChange={() => setGender(option.id)}
                    className="h-5 w-5"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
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
                className="min-h-[48px] flex-1 rounded-xl border-2 border-slate-400 px-4 text-base font-bold"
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
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-800 bg-white px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-50"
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
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-6 py-3 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{isSubmitting ? 'جاري الحفظ...' : 'حفظ والمتابعة'}</span>
          </button>
        </form>
      </main>
    </div>
  );
}
