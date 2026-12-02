'use client';

import { AlertTriangle, Database, RotateCw } from 'lucide-react';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import type { TransitNetworkResponse } from '@/lib/transit/types';

interface TransitGraphStatusProps {
  loading: boolean;
  error: boolean;
  isEmpty: boolean;
  source: TransitNetworkResponse['source'] | null;
  onRetry: () => void;
  isHighContrast: boolean;
}

export function TransitGraphStatus({
  loading,
  error,
  isEmpty,
  source,
  onRetry,
  isHighContrast,
}: TransitGraphStatusProps) {
  return (
    <>
      {loading && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/20 backdrop-blur-[2px]">
          <TareeqWheelchairLoader label="جاري تحميل شبكة مواصلات الإسكندرية..." />
        </div>
      )}

      {!loading && error && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/20 p-4">
          <div
            className={`max-w-sm rounded-2xl border p-5 text-center shadow-xl ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-white'
                : 'border-slate-200 bg-white'
            }`}
          >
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
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-bold text-slate-700">
            لا توجد بيانات مواصلات متاحة حالياً.
          </p>
        </div>
      )}

      {!loading && !error && source && (
        <div
          className={`pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold shadow-sm backdrop-blur-md sm:inline-flex ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-yellow-300'
              : 'border-slate-200/80 bg-white/80 text-slate-600'
          }`}
        >
          <Database className="h-3 w-3" aria-hidden="true" />
          {source === 'supabase' ? 'بيانات مباشرة من Supabase' : 'بيانات احتياطية محلية'}
        </div>
      )}
    </>
  );
}
