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
            : 'border-slate-900/10 bg-white/75 text-slate-900 shadow-xs backdrop-blur-md'
        }`}
      >
        <div
          className={`mb-1.5 flex items-center gap-2 text-sm font-extrabold ${
            isHighContrast ? 'text-yellow-300' : 'text-slate-950'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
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
          className={`liquid-sheen flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold shadow-md transition-colors ${
            isSpeaking
              ? 'bg-red-700 text-white hover:bg-red-800'
              : isHighContrast
                ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                : 'bg-[#111111] text-white hover:bg-black'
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
