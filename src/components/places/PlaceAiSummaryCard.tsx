'use client';

import React from 'react';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';

interface PlaceAiSummaryCardProps {
  isHighContrast: boolean;
  aiSummary: string | null;
  isLoadingSummary: boolean;
  accessibilityNeed: string;
  isSpeaking: boolean;
  onSpeakPlaceDetails: () => void;
}

export function PlaceAiSummaryCard({
  isHighContrast,
  aiSummary,
  isLoadingSummary,
  accessibilityNeed,
  isSpeaking,
  onSpeakPlaceDetails,
}: PlaceAiSummaryCardProps) {
  return (
    <>
      <div
        data-testid="ai-summary-card"
        className={`rounded-2xl border p-4 transition-colors ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-emerald-200 bg-emerald-50/60 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-2 mb-1.5 font-extrabold text-sm text-emerald-800">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>ملخص الوصول المخصص (Gemini AI)</span>
        </div>
        <p className="text-sm font-medium leading-relaxed">
          {aiSummary ||
            (isLoadingSummary
              ? 'جاري إعداد ملخص الوصول المخصص لاحتياجك...'
              : 'تتوفر التجهيزات الأساسية لتسهيل الزيارة والتنقل بسلاسة.')}
        </p>
      </div>

      {accessibilityNeed === 'visual' && (
        <button
          type="button"
          onClick={onSpeakPlaceDetails}
          className={`flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold shadow-sm transition-colors ${
            isSpeaking
              ? 'bg-red-700 text-white hover:bg-red-800'
              : 'bg-[#0B4F4A] text-white hover:bg-[#083b37]'
          }`}
        >
          {isSpeaking ? (
            <>
              <VolumeX className="h-5 w-5" aria-hidden="true" />
              <span>إيقاف الصوت</span>
            </>
          ) : (
            <>
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>استمع لتفاصيل المكان</span>
            </>
          )}
        </button>
      )}
    </>
  );
}
