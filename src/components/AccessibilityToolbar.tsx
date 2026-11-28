'use client';

import React from 'react';
import { Contrast, PauseCircle, Sparkles } from 'lucide-react';
import { AuthButton } from '@/components/AuthButton';
import { useAccessibility } from '@/context/AccessibilityContext';

export function AccessibilityToolbar() {
  const {
    themeMode,
    setThemeMode,
    toggleHighContrast,
    reducedMotion,
    toggleReducedMotion,
    accessibilityNeed,
    setAccessibilityNeed,
  } = useAccessibility();

  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';
  const isReducedMotion = reducedMotion === 'always';

  const baseBtn = isKids
    ? 'inline-flex min-h-[64px] min-w-[64px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-base font-bold transition-colors'
    : 'inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-sm font-bold transition-colors';

  const inactiveClass = isHighContrast
    ? 'border-white bg-black text-white hover:border-yellow-300 hover:text-yellow-300'
    : 'border-slate-300 bg-white text-slate-900 hover:border-emerald-800 hover:bg-emerald-50';

  const activeClass = isHighContrast
    ? 'border-yellow-300 bg-yellow-300 text-black'
    : 'border-emerald-800 bg-emerald-800 text-white';

  return (
    <div
      role="region"
      aria-label="شريط أدوات إمكانية الوصول"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-3 ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-white'
          : 'border-slate-300 bg-white text-slate-900'
      }`}
    >
      <span className="text-sm font-bold">إعدادات الوصول السريعة:</span>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={isHighContrast}
          aria-label="تبديل وضع التباين العالي 7 إلى 1"
          onClick={toggleHighContrast}
          className={`${baseBtn} ${isHighContrast ? activeClass : inactiveClass}`}
        >
          <Contrast className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>تباين عالٍ</span>
        </button>

        <button
          type="button"
          aria-pressed={isReducedMotion}
          aria-label="تبديل تقليل الحركة والرسوم المتحركة"
          onClick={toggleReducedMotion}
          className={`${baseBtn} ${isReducedMotion ? activeClass : inactiveClass}`}
        >
          <PauseCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>تقليل الحركة</span>
        </button>

        <button
          type="button"
          aria-pressed={isKids}
          aria-label="تبديل وضع الأطفال بأزرار كبيرة"
          onClick={() => setThemeMode(isKids ? 'standard' : 'kids')}
          className={`${baseBtn} ${isKids ? activeClass : inactiveClass}`}
        >
          <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>وضع الأطفال</span>
        </button>

        <select
          aria-label="تخصيص تجربة الوصول"
          value={accessibilityNeed}
          onChange={(e) =>
            setAccessibilityNeed(
              e.target.value as 'all' | 'wheelchair' | 'visual' | 'hearing' | 'sensory'
            )
          }
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
        >
          <option value="all">الوضع العام</option>
          <option value="wheelchair">كرسي متحرك</option>
          <option value="visual">إعاقة بصرية</option>
          <option value="hearing">إعاقة سمعية</option>
          <option value="sensory">حسية / هدوء</option>
        </select>

        <AuthButton />
      </div>
    </div>
  );
}
