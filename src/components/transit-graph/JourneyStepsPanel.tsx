'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  Accessibility,
  Bus,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Footprints,
  MapPin,
  Repeat,
  Share2,
  TramFront,
  Volume2,
  X,
} from 'lucide-react';
import { getModeLabel, type JourneyLeg, type JourneyOption } from '@/lib/transit/journey-planner';
import { usePlaceSpeech } from '@/hooks/usePlaceSpeech';

interface JourneyStepsPanelProps {
  journey: JourneyOption;
  isHighContrast?: boolean;
  visualMode?: boolean;
  onFocusSegment: (nodeIds: string[]) => void;
}

function ModeIcon({ mode }: { mode: JourneyLeg['mode'] }) {
  if (mode === 'tram') return <TramFront className="h-4 w-4 shrink-0" aria-hidden="true" />;
  return <Bus className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

export function JourneyStepsPanel({
  journey,
  isHighContrast = false,
  visualMode = false,
  onFocusSegment,
}: JourneyStepsPanelProps) {
  const [expandedLegIndex, setExpandedLegIndex] = useState<number | null>(null);
  const [driverCardText, setDriverCardText] = useState<string | null>(null);
  const { speakText, stop, isSpeaking } = usePlaceSpeech();
  const [hasAutoNarrated, setHasAutoNarrated] = useState(false);

  const firstStop = journey.legs[0]?.stops[0];
  const lastLeg = journey.legs[journey.legs.length - 1];
  const finalStop = lastLeg?.stops[lastLeg.stops.length - 1];

  const speechSummary = useMemo(() => {
    const parts: string[] = [];
    if (firstStop) parts.push(`توجه إلى موقف ${firstStop.name}.`);
    journey.legs.forEach((leg, idx) => {
      const board = leg.stops[0]?.name ?? '';
      const alight = leg.stops[leg.stops.length - 1]?.name ?? '';
      const stopCount = Math.max(1, leg.stops.length - 1);
      parts.push(
        `المرحلة ${idx + 1}: اركب ${getModeLabel(leg.mode)} ${leg.routeNumber} من ${board}، وانزل بعد ${stopCount} محطات عند ${alight}. الأجرة ${leg.fareEgp} جنيه.`
      );
      if (idx < journey.legs.length - 1) {
        parts.push(`تحويل في ${alight}، دقيقتين مشي للموقف التالي.`);
      }
    });
    if (finalStop) parts.push(`وصلت إلى ${finalStop.name}.`);
    return parts.join(' ');
  }, [firstStop, finalStop, journey.legs]);

  // Auto-narrate when visualMode is active and journey first loads
  useEffect(() => {
    if (visualMode && !hasAutoNarrated && speechSummary) {
      const timer = setTimeout(() => {
        void speakText(speechSummary);
        setHasAutoNarrated(true);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [visualMode, hasAutoNarrated, speechSummary, speakText]);

  // Reset auto-narrate flag when journey changes
  useEffect(() => {
    setHasAutoNarrated(false);
  }, [journey.id]);

  const walkToBoardUrl = firstStop
    ? `https://www.google.com/maps/dir/?api=1&destination=${firstStop.lat},${firstStop.lng}&travelmode=walking`
    : '#';

  const handleShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share || !finalStop) return;
    try {
      await navigator.share({
        title: 'رحلة تريق',
        text: `${firstStop?.name} → ${finalStop.name}\n\n${speechSummary}`,
      });
    } catch (err) {
      console.warn('Share cancelled or failed:', err);
    }
  };

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-black text-slate-900">خطوات الرحلة خطوة بخطوة</h3>
        <button
          type="button"
          onClick={() => (isSpeaking ? stop() : void speakText(speechSummary))}
          aria-label="استمع للخطوات بالصوت"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>{isSpeaking ? 'إيقاف الصوت' : 'استمع بالصوت'}</span>
        </button>
      </div>

      {/* Step 1: Walk to boarding stop */}
      {firstStop && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white">
              <Footprints className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-500">الخطوة 1 — امشِ للموقف</p>
              <p className="text-sm font-extrabold text-slate-900">
                توجه إلى موقف {firstStop.name}
              </p>
              <a
                href={walkToBoardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline"
              >
                <span>مسار المشي على الخريطة</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Transit Legs + Transfers */}
      {journey.legs.map((leg, idx) => {
        const boardStop = leg.stops[0];
        const alightStop = leg.stops[leg.stops.length - 1];
        const stopCount = Math.max(1, leg.stops.length - 1);
        const isExpanded = expandedLegIndex === idx;
        const nextLeg = journey.legs[idx + 1];

        return (
          <React.Fragment key={`${leg.lineId}-${idx}`}>
            <div
              className={`rounded-2xl border p-3 transition hover:shadow-sm ${
                isHighContrast
                  ? 'border-slate-900 bg-white'
                  : 'border-slate-200 bg-white hover:border-sky-300'
              }`}
            >
              <div className="w-full">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusSegment(leg.stops.map((s) => s.id))}
                    aria-label={`التركيز على مرحلة ${leg.routeNumber}`}
                    className="flex items-center gap-2 cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  >
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-white"
                      style={{ backgroundColor: leg.color }}
                    >
                      <ModeIcon mode={leg.mode} />
                      <span>{getModeLabel(leg.mode)}</span>
                      <span>{leg.routeNumber}</span>
                    </span>
                  </button>
                  <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-black text-emerald-800">
                    {leg.fareEgp} ج.م
                  </span>
                </div>

                <p className="mt-2 text-sm font-bold leading-relaxed text-slate-900">
                  اركب {getModeLabel(leg.mode)} {leg.routeNumber} باتجاه{' '}
                  <span className="text-sky-800">{alightStop?.name}</span> — انزل بعد{' '}
                  <span className="font-black">{stopCount}</span> محطات عند{' '}
                  <span className="underline decoration-sky-400">{alightStop?.name}</span>
                </p>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                <span>
                  من {boardStop?.name} ← {alightStop?.name} (~{leg.estimatedMinutes} د)
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedLegIndex(isExpanded ? null : idx)}
                  className="inline-flex min-h-9 items-center gap-1 font-bold text-sky-700 hover:underline"
                >
                  <span>عرض المحطات في الطريق ({leg.stops.length})</span>
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {isExpanded && (
                <ol className="mt-2.5 space-y-1 border-r-2 border-slate-200 pr-3 text-xs text-slate-700">
                  {leg.stops.map((stop, sIdx) => (
                    <li key={`${stop.id}-${sIdx}`} className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: leg.color }}
                      />
                      <span className={sIdx === 0 || sIdx === leg.stops.length - 1 ? 'font-bold text-slate-900' : ''}>
                        {stop.name}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {nextLeg && alightStop && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white">
                    <Repeat className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-amber-900">التحويل</p>
                    <p className="text-xs font-bold leading-relaxed text-amber-950">
                      انزل في <span className="font-black">{alightStop.name}</span> ← انتقل إلى موقف{' '}
                      <span className="font-black">
                        {getModeLabel(nextLeg.mode)} {nextLeg.routeNumber}
                      </span>{' '}
                      (دقيقتين مشي)
                    </p>
                    {alightStop.isWheelchairAccessible && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                        <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>محطة تحويل مهيأة للكرسي المتحرك</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </React.Fragment>
        );
      })}

      {/* Final Step: Arrival + Show to Driver */}
      {finalStop && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-emerald-800">وصلت!</p>
              <p className="text-sm font-black text-emerald-950">{finalStop.name}</p>
              <button
                type="button"
                onClick={() => setDriverCardText(`على جنب عند ${finalStop.name} من فضلك`)}
                className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-black text-white hover:bg-slate-800"
              >
                أرِها للسائق (على جنب عند {finalStop.name})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High-contrast Show-to-Driver Modal with Print Styling + Web Share */}
      {driverCardText && (
        <div
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-950/80 p-4 print:bg-white"
          role="dialog"
          aria-modal="true"
          aria-label="بطاقة السائق"
        >
          <div className="w-full max-w-md rounded-3xl border-4 border-amber-400 bg-slate-950 p-6 text-center text-white shadow-2xl print:border-8 print:border-black print:bg-white print:text-black print:shadow-none">
            <div className="flex justify-end print:hidden">
              <button
                type="button"
                onClick={() => setDriverCardText(null)}
                aria-label="إغلاق النافذة"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs font-bold text-amber-300 print:text-black print:text-base">أرِ هذه الشاشة للسائق</p>
            <p className="mt-4 text-3xl font-black leading-snug text-white print:mt-8 print:text-6xl print:text-black">{driverCardText}</p>
            <div className="mt-6 flex gap-2 print:hidden">
              {typeof navigator !== 'undefined' && typeof navigator.share !== 'undefined' && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-600 px-4 py-3 text-base font-black text-white hover:bg-sky-700"
                >
                  <Share2 className="h-5 w-5" aria-hidden="true" />
                  <span>مشاركة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDriverCardText(null)}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-amber-400 px-4 py-3 text-base font-black text-slate-950 hover:bg-amber-500"
              >
                تم / إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
