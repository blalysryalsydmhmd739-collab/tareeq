'use client';

import { ArrowLeftRight, ChevronDown, MapPin } from 'lucide-react';
import type { GraphNode, ShortestPathResult } from '@/lib/transit/types';
import { OFFICIAL_2026_TARIFF_NOTE_AR, formatFareEgp } from '@/lib/transit/fare';

interface TransitPathPlannerProps {
  nodes: GraphNode[];
  originId: string;
  destinationId: string;
  onOriginChange: (id: string) => void;
  onDestinationChange: (id: string) => void;
  onSwapEndpoints: () => void;
  pickingEndpoint: 'origin' | 'destination' | null;
  onStartPicking: (endpoint: 'origin' | 'destination') => void;
  path: ShortestPathResult | null;
  pathRequested: boolean;
  onClearPath: () => void;
  isHighContrast: boolean;
}

export function TransitPathPlanner({
  nodes,
  originId,
  destinationId,
  onOriginChange,
  onDestinationChange,
  onSwapEndpoints,
  pickingEndpoint,
  onStartPicking,
  path,
  pathRequested,
  onClearPath,
  isHighContrast,
}: TransitPathPlannerProps) {
  const controlClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-slate-200 bg-white/90 text-slate-800';
  const sortedNodes = [...nodes].sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  return (
    <div
      className={`rounded-xl border p-2 ${
        isHighContrast ? 'border-yellow-300/60' : 'border-slate-200/80 bg-slate-50/70'
      }`}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-black">
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          من موقف ← إلى موقف
        </p>
        {pathRequested && (
          <button
            type="button"
            onClick={onClearPath}
            className="inline-flex min-h-12 items-center rounded-lg px-3 text-[11px] font-extrabold underline decoration-2 underline-offset-2"
          >
            مسح المسار
          </button>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <label className="sr-only" htmlFor="transit-origin">نقطة البداية</label>
        <div className="relative">
          <select
            id="transit-origin"
            value={originId}
            onChange={(event) => onOriginChange(event.target.value)}
            className={`min-h-12 w-full appearance-none rounded-lg border py-2 pr-3 pl-8 text-xs font-bold ${controlClass}`}
          >
            <option value="">اختر موقف البداية</option>
            {sortedNodes.map((node) => (
              <option key={node.id} value={node.id}>{node.name}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={onSwapEndpoints}
          aria-label="تبديل نقطة البداية والوجهة"
          className={`inline-flex h-12 w-12 items-center justify-center rounded-lg border ${controlClass}`}
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <label className="sr-only" htmlFor="transit-destination">الوجهة</label>
        <div className="relative">
          <select
            id="transit-destination"
            value={destinationId}
            onChange={(event) => onDestinationChange(event.target.value)}
            className={`min-h-12 w-full appearance-none rounded-lg border py-2 pr-3 pl-8 text-xs font-bold ${controlClass}`}
          >
            <option value="">اختر الوجهة</option>
            {sortedNodes.map((node) => (
              <option key={node.id} value={node.id}>{node.name}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onStartPicking('origin')}
          aria-pressed={pickingEndpoint === 'origin'}
          className={`inline-flex min-h-12 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold ${
            pickingEndpoint === 'origin'
              ? 'border-emerald-700 bg-emerald-700 text-white'
              : controlClass
          }`}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          حدد البداية من الخريطة
        </button>
        <button
          type="button"
          onClick={() => onStartPicking('destination')}
          aria-pressed={pickingEndpoint === 'destination'}
          className={`inline-flex min-h-12 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold ${
            pickingEndpoint === 'destination'
              ? 'border-emerald-700 bg-emerald-700 text-white'
              : controlClass
          }`}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          حدد الوجهة من الخريطة
        </button>
        {pickingEndpoint && (
          <span role="status" className="text-[11px] font-bold opacity-75">
            اضغط على أي محطة في الرسم لتحديد{' '}
            {pickingEndpoint === 'origin' ? 'البداية' : 'الوجهة'}.
          </span>
        )}
      </div>

      <div aria-live="polite" className="mt-1.5">
        {path ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-950">
            <span>{path.totalStops} محطة</span>
            <span className="opacity-40" aria-hidden="true">|</span>
            <span>
              {path.transferHubs.length === 0
                ? 'بدون تحويل'
                : `تحويل عند: ${path.transferHubs.join('، ')}`}
            </span>
            <span className="opacity-40" aria-hidden="true">|</span>
            <span>الأجرة: {formatFareEgp(path.estimatedFareEgp)}</span>
            <span className="opacity-40" aria-hidden="true">|</span>
            <span className="opacity-80">{OFFICIAL_2026_TARIFF_NOTE_AR}</span>
            <span className="opacity-80">{path.linesUsed.join(' ← ')}</span>
          </div>
        ) : pathRequested ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-950">
            لا يوجد مسار متاح بين الموقفين ضمن هذا التصفية.
          </p>
        ) : (
          <p className="text-[11px] font-semibold opacity-65">
            اختر موقفين لعرض أقصر مسار، عدد المحطات، التحويلات، والأجرة التقديرية.
          </p>
        )}
      </div>
    </div>
  );
}
