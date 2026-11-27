'use client';

import React from 'react';
import { Eye, Sparkles, SlidersHorizontal } from 'lucide-react';
import { useAccessibilityMode } from '@/components/Providers';
import type { PreferredMode } from '@/types/database';

interface ModeOption {
  id: PreferredMode;
  label: string;
  ariaLabel: string;
  description: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'standard',
    label: 'الوضع القياسي',
    ariaLabel: 'تفعيل الوضع القياسي للعرض',
    description: 'تصميم متوازن بمساحات لمس 48×48 بكسل على الأقل.',
    Icon: SlidersHorizontal,
  },
  {
    id: 'kids',
    label: 'وضع الأطفال',
    ariaLabel: 'تفعيل وضع الأطفال بأزرار كبيرة',
    description: 'أزرار أكبر (64×64 بكسل) وتجربة مبسطة ومبهجة.',
    Icon: Sparkles,
  },
  {
    id: 'high_contrast',
    label: 'تباين عالٍ',
    ariaLabel: 'تفعيل وضع التباين العالي 7 إلى 1',
    description: 'تباين لوني مرتفع (7:1 فأكثر) لوضوح فائق.',
    Icon: Eye,
  },
];

export function ModeSwitcher() {
  const { mode, setMode } = useAccessibilityMode();
  const isKids = mode === 'kids';
  const isHighContrast = mode === 'high_contrast';

  return (
    <section aria-labelledby="mode-switcher-heading" className="w-full">
      <h2
        id="mode-switcher-heading"
        className={`mb-4 font-bold ${
          isKids ? 'text-2xl' : 'text-xl'
        } ${isHighContrast ? 'text-yellow-300' : 'text-slate-900'}`}
      >
        وضع العرض وإمكانية الوصول
      </h2>

      <div
        role="radiogroup"
        aria-label="اختيار وضع العرض وإمكانية الوصول"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {MODE_OPTIONS.map(({ id, label, ariaLabel, description, Icon }) => {
          const selected = mode === id;
          const sizeClass = isKids ? 'min-h-16 min-w-16 p-5' : 'min-h-12 min-w-12 p-4';

          let cardColors =
            'border-slate-300 bg-white text-slate-900 hover:border-emerald-700 hover:bg-emerald-50';
          if (isHighContrast) {
            cardColors = selected
              ? 'border-yellow-300 bg-yellow-300 text-black'
              : 'border-white bg-black text-white hover:border-yellow-300';
          } else if (selected) {
            cardColors = 'border-emerald-800 bg-emerald-800 text-white';
          }

          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={ariaLabel}
              onClick={() => setMode(id)}
              className={`flex flex-col items-start justify-between rounded-2xl border-2 text-start transition-colors focus-visible:outline-4 focus-visible:outline-offset-2 ${
                isHighContrast
                  ? 'focus-visible:outline-yellow-300'
                  : 'focus-visible:outline-emerald-700'
              } ${sizeClass} ${cardColors}`}
            >
              <div className="flex w-full items-center justify-between gap-3">
                <span className={isKids ? 'text-xl font-bold' : 'text-lg font-bold'}>
                  {label}
                </span>
                <Icon className="h-6 w-6 shrink-0" aria-hidden={true} />
              </div>
              <p
                className={`mt-2 text-sm leading-relaxed ${
                  selected
                    ? isHighContrast
                      ? 'text-black'
                      : 'text-emerald-50'
                    : isHighContrast
                      ? 'text-white'
                      : 'text-slate-700'
                }`}
              >
                {description}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
