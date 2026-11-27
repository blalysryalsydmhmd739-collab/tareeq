'use client';

import React from 'react';

interface TareeqMascotProps {
  message: string;
}

export function TareeqMascot({ message }: TareeqMascotProps) {
  return (
    <div
      role="region"
      aria-label="رفيق طريق للأطفال"
      className="flex flex-col items-center gap-4 rounded-3xl border-4 border-slate-900 bg-white p-5 text-slate-950 shadow-sm sm:flex-row"
    >
      {/* Decorative SVG Mascot */}
      <svg
        aria-hidden="true"
        viewBox="0 0 96 96"
        className="h-20 w-20 shrink-0"
        fill="none"
      >
        <circle cx="48" cy="48" r="44" fill="#FEF08A" stroke="#0F172A" strokeWidth="4" />
        <circle cx="34" cy="40" r="5" fill="#0F172A" />
        <circle cx="62" cy="40" r="5" fill="#0F172A" />
        <path
          d="M32 58C36 66 60 66 64 58"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M48 8L53 18H43L48 8Z"
          fill="#047857"
          stroke="#0F172A"
          strokeWidth="2"
        />
      </svg>

      <div className="flex-1 text-center sm:text-start">
        <p className="text-lg font-extrabold text-emerald-900">رفيق طريق</p>
        <p
          aria-live="polite"
          aria-atomic="true"
          data-testid="mascot-speech-bubble"
          className="mt-1 text-base font-bold leading-relaxed text-slate-950"
        >
          {message}
        </p>
      </div>
    </div>
  );
}
