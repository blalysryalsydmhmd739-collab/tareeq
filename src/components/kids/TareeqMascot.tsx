'use client';

import React from 'react';
import { TareeqLogo } from '@/components/ui/TareeqLogo';

interface TareeqMascotProps {
  message: string;
}

export function TareeqMascot({ message }: TareeqMascotProps) {
  return (
    <div
      role="region"
      aria-label="رفيق طريق للأطفال"
      className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200/80 bg-sky-50/70 p-5 text-slate-900 shadow-sm sm:flex-row"
    >
      <div
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-white shadow-xs"
      >
        <TareeqLogo className="h-12 w-12" />
      </div>

      <div className="flex-1 text-center sm:text-start">
        <p className="text-base font-extrabold text-[#0B4F4A]">رفيق طريق</p>
        <p
          aria-live="polite"
          aria-atomic="true"
          data-testid="mascot-speech-bubble"
          className="mt-1 text-sm font-semibold leading-relaxed text-slate-800 sm:text-base"
        >
          {message}
        </p>
      </div>
    </div>
  );
}
