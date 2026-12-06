'use client';

import React from 'react';
import { Smartphone, X } from 'lucide-react';

interface ShowToDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessibilityNeed: string;
  transitMode: string;
  alightingStopName: string;
  boardingStopName: string;
  routeLabel: string;
  estimatedFareEgp?: number;
  stopsCount?: number;
  stopsCountLabel?: string;
}

export function ShowToDriverModal({
  isOpen,
  onClose,
  accessibilityNeed,
  transitMode,
  alightingStopName,
  boardingStopName,
  routeLabel,
  estimatedFareEgp,
  stopsCount,
  stopsCountLabel,
}: ShowToDriverModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="بطاقة إرشاد السائق والمرافق"
      data-testid="show-to-driver-modal"
      className="fixed inset-0 z-[2100] flex flex-col justify-between bg-slate-950 p-6 text-white overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-amber-400">
          <Smartphone className="h-6 w-6" aria-hidden="true" />
          <span className="text-base font-extrabold">بطاقة إرشاد السائق / المرافق</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق بطاقة السائق"
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-slate-800 text-white hover:bg-slate-700 font-bold"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <div className="my-auto py-8 text-center space-y-6">
        <p className="text-xl sm:text-2xl font-bold text-slate-300">
          {accessibilityNeed === 'hearing' || transitMode === 'microbus'
            ? `على جنب من فضلك عند: ${alightingStopName}`
            : 'من فضلك أنزلني عند:'}
        </p>
        {(accessibilityNeed === 'hearing' || transitMode === 'microbus') && (
          <p className="text-sm font-semibold text-slate-400">
            من فضلك أنزلني عند:
          </p>
        )}
        <h2 className="text-3xl sm:text-5xl font-black text-amber-300 tracking-wide leading-tight">
          محطة {alightingStopName}
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-2.5 text-lg sm:text-2xl font-black text-white shadow-lg">
            <span>عبر {routeLabel}</span>
          </div>
          {estimatedFareEgp !== undefined && (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-slate-900 px-4 py-2.5 text-base sm:text-lg font-extrabold text-amber-300">
              <span>الأجرة: {estimatedFareEgp} ج.م</span>
            </div>
          )}
        </div>
        {stopsCount && stopsCountLabel && (
          <p className="text-sm font-bold text-slate-400">
            المسافة حوالي {stopsCountLabel} من محطة الركوب ({boardingStopName})
          </p>
        )}
      </div>

      <div className="space-y-3 border-t border-slate-800 pt-4 text-center">
        <p className="text-xs font-semibold text-slate-400">
          شكراً لتعاونكم ومساعدتكم للأشخاص ذوي الإعاقة للتنقل بأمان.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-amber-400 text-base font-extrabold text-slate-950 hover:bg-amber-300"
        >
          إغلاق والعودة للتفاصيل (Esc)
        </button>
      </div>
    </div>
  );
}
