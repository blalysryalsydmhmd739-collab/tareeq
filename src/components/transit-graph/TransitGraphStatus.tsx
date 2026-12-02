'use client';

import { AlertTriangle, RotateCw, Route, X } from 'lucide-react';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import type { ShortestPathResult, TransitNetworkResponse } from '@/lib/transit/types';

interface TransitGraphStatusProps {
  loading: boolean;
  error: boolean;
  isEmpty: boolean;
  source: TransitNetworkResponse['source'] | null;
  onRetry: () => void;
  isHighContrast: boolean;
  path: ShortestPathResult | null;
  onOpenPathDetails: () => void;
  onClearPath: () => void;
}

function formatFareEgp(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function TransitGraphStatus({
  loading,
  error,
  isEmpty,
  onRetry,
  isHighContrast,
  path,
  onOpenPathDetails,
  onClearPath,
}: TransitGraphStatusProps) {
  const panelClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-slate-200 bg-white text-slate-800';
  const summaryClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-emerald-200 bg-white text-emerald-950';

  return (
    <>
      {loading && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/20">
          <TareeqWheelchairLoader label="جاري تحميل شبكة مواصلات الإسكندرية..." />
        </div>
      )}

      {!loading && error && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/20 p-4">
          <div className={`max-w-sm rounded-2xl border p-5 text-center shadow-xl ${panelClass}`}>
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" aria-hidden="true" />
            <p className="mt-2 text-sm font-black">تعذر تحميل شبكة المواصلات</p>
            <p className="mt-1 text-xs font-semibold opacity-70">
              تحقق من اتصالك ثم أعد المحاولة.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-black text-white"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              إعادة المحاولة
            </button>
          </div>
        </div>
      )}

      {!loading && !error && isEmpty && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
          <p className={`rounded-xl border p-4 text-sm font-bold ${panelClass}`}>
            لا توجد بيانات مواصلات متاحة حالياً.
          </p>
        </div>
      )}

      {path && (
        <div
          role="status"
          aria-live="polite"
          className={`absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-lg sm:bottom-4 sm:max-w-[calc(100%-16rem)] ${summaryClass}`}
        >
          <span className="inline-flex items-center gap-1">
            <Route className="h-3.5 w-3.5" aria-hidden="true" />
            {path.totalStops} محطة
          </span>
          <span aria-hidden="true" className="opacity-40">•</span>
          <span>
            {path.transferHubs.length === 0
              ? 'بدون تحويل'
              : `تحويل: ${path.transferHubs.join('، ')}`}
          </span>
          <span aria-hidden="true" className="opacity-40">•</span>
          <span>{formatFareEgp(path.estimatedFareEgp)} ج.م</span>
          <button
            type="button"
            onClick={onOpenPathDetails}
            className="rounded-full px-2 py-0.5 underline decoration-2 underline-offset-2"
          >
            عرض التفاصيل
          </button>
          <button
            type="button"
            onClick={onClearPath}
            aria-label="مسح المسار المحسوب"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-current hover:opacity-70"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
