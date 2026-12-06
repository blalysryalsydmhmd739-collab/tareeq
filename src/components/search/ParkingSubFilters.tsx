'use client';

import React from 'react';

interface ParkingSubFiltersProps {
  isHighContrast: boolean;
  onlyAvailable: boolean;
  onOnlyAvailableChange?: (val: boolean) => void;
  coveredOnly: boolean;
  onCoveredOnlyChange?: (val: boolean) => void;
  minHeight220: boolean;
  onMinHeight220Change?: (val: boolean) => void;
  maxHub150: boolean;
  onMaxHub150Change?: (val: boolean) => void;
}

export function ParkingSubFilters({
  isHighContrast,
  onlyAvailable,
  onOnlyAvailableChange,
  coveredOnly,
  onCoveredOnlyChange,
  minHeight220,
  onMinHeight220Change,
  maxHub150,
  onMaxHub150Change,
}: ParkingSubFiltersProps) {
  return (
    <div
      role="group"
      aria-label="فلاتر المواقف المتاحة"
      className="mt-2.5 flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 scrollbar-none sm:flex-wrap"
    >
      {[
        {
          label: 'متاح حالياً فقط',
          active: onlyAvailable,
          onToggle: () => onOnlyAvailableChange?.(!onlyAvailable),
        },
        {
          label: 'مواقف مغطاة / مظللة',
          active: coveredOnly,
          onToggle: () => onCoveredOnlyChange?.(!coveredOnly),
        },
        {
          label: 'مناسب لسيارة برفع (≥ 220 سم)',
          active: minHeight220,
          onToggle: () => onMinHeight220Change?.(!minHeight220),
        },
        {
          label: 'قريب جداً من المدخل (≤ 150 م)',
          active: maxHub150,
          onToggle: () => onMaxHub150Change?.(!maxHub150),
        },
      ].map((chip) => (
        <button
          key={chip.label}
          type="button"
          aria-pressed={chip.active}
          onClick={chip.onToggle}
          className={`liquid-sheen min-h-12 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-extrabold transition-colors ${
            chip.active
              ? isHighContrast
                ? 'border-yellow-300 bg-yellow-300 text-black'
                : 'border-[#111111] bg-[#111111] text-white shadow-sm'
              : isHighContrast
                ? 'border-white bg-black text-white hover:border-yellow-300'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
