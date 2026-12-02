'use client';

import { useEffect, useState } from 'react';
import {
  Accessibility,
  BusFront,
  CarFront,
  ChevronDown,
  Network,
  Route,
  TramFront,
} from 'lucide-react';
import type { GraphNode, ShortestPathResult, TransitMode } from '@/lib/transit/types';
import {
  TransitSearchBox,
  type TransitSearchResult,
} from '@/components/transit-graph/TransitSearchBox';
import { TransitPathPlanner } from '@/components/transit-graph/TransitPathPlanner';

export type { TransitSearchResult };

interface TransitGraphControlsProps {
  nodes: GraphNode[];
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchResults: TransitSearchResult[];
  onSearchSelect: (result: TransitSearchResult) => void;
  activeMode: TransitMode | 'all';
  onModeChange: (mode: TransitMode | 'all') => void;
  accessibleOnly: boolean;
  onToggleAccessibleOnly: () => void;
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

const MODE_CHIPS: Array<{ mode: TransitMode | 'all'; label: string }> = [
  { mode: 'all', label: 'الكل' },
  { mode: 'tram', label: 'ترام' },
  { mode: 'bus', label: 'أتوبيس' },
  { mode: 'minibus', label: 'ميني باص' },
  { mode: 'microbus', label: 'مشروع / ميكروباص' },
];

function ModeIcon({ mode }: { mode: TransitMode }) {
  if (mode === 'tram') return <TramFront className="h-4 w-4" aria-hidden="true" />;
  if (mode === 'microbus') return <CarFront className="h-4 w-4" aria-hidden="true" />;
  return <BusFront className="h-4 w-4" aria-hidden="true" />;
}

export function TransitGraphControls({
  nodes,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  onSearchSelect,
  activeMode,
  onModeChange,
  accessibleOnly,
  onToggleAccessibleOnly,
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
}: TransitGraphControlsProps) {
  const panelClass = isHighContrast
    ? 'border-yellow-300 bg-black/95 text-white'
    : 'border-white/70 bg-white/82 text-slate-900';
  const controlClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-slate-200 bg-white/90 text-slate-800';
  const chipBase = `inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
    isHighContrast ? 'focus-visible:outline-yellow-300' : 'focus-visible:outline-emerald-900'
  }`;
  const lineCount = new Set(nodes.flatMap((node) => node.lines.map((line) => line.id))).size;
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);

  useEffect(() => {
    if (pathRequested || pickingEndpoint) setIsPlannerOpen(true);
  }, [pathRequested, pickingEndpoint]);

  return (
    <section
      aria-label="لوحة التحكم بشبكة المواصلات"
      className={`pointer-events-auto absolute inset-x-3 top-3 z-30 mx-auto max-w-5xl rounded-2xl border p-2.5 shadow-xl shadow-slate-900/10 backdrop-blur-xl sm:inset-x-4 sm:top-4 sm:p-3 ${panelClass}`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isHighContrast ? 'bg-yellow-300 text-black' : 'bg-emerald-900 text-white'
          }`}
        >
          <Route className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-black sm:text-lg">شبكة المواصلات</h1>
          <p className="truncate text-[11px] font-semibold opacity-65">
            محطات ومسارات الإسكندرية في رسم واحد
          </p>
        </div>
        <span className="hidden rounded-full border border-slate-200/80 bg-white/70 px-3 py-1 text-[11px] font-bold text-slate-600 sm:inline-flex">
          {nodes.length} محطة · {lineCount} خط
        </span>
        <button
          type="button"
          onClick={() => setIsPlannerOpen((previous) => !previous)}
          aria-expanded={isPlannerOpen}
          aria-controls="transit-path-planner"
          className={`inline-flex min-h-12 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold ${controlClass}`}
        >
          <Network className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">تخطيط المسار</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${isPlannerOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="mt-2 flex flex-col gap-2">
        <TransitSearchBox
          query={searchQuery}
          onQueryChange={onSearchQueryChange}
          results={searchResults}
          onSelect={onSearchSelect}
          isHighContrast={isHighContrast}
        />

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="تصفية حسب وسيلة المواصلات"
        >
          {MODE_CHIPS.map((chip) => {
            const isActive = !accessibleOnly && activeMode === chip.mode;
            return (
              <button
                key={chip.mode}
                type="button"
                aria-pressed={isActive}
                onClick={() => onModeChange(chip.mode)}
                className={`${chipBase} ${
                  isActive
                    ? isHighContrast
                      ? 'border-yellow-300 bg-yellow-300 text-black'
                      : 'border-slate-900 bg-slate-900 text-white'
                    : controlClass
                }`}
              >
                {chip.mode !== 'all' && <ModeIcon mode={chip.mode} />}
                <span>{chip.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={accessibleOnly}
            onClick={onToggleAccessibleOnly}
            className={`${chipBase} ${
              accessibleOnly
                ? isHighContrast
                  ? 'border-yellow-300 bg-yellow-300 text-black'
                  : 'border-sky-700 bg-sky-700 text-white'
                : controlClass
            }`}
          >
            <Accessibility className="h-4 w-4" aria-hidden="true" />
            <span>مجهز للكرسي المتحرك</span>
          </button>
        </div>

        {isPlannerOpen && (
          <div id="transit-path-planner">
            <TransitPathPlanner
              nodes={nodes}
              originId={originId}
              destinationId={destinationId}
              onOriginChange={onOriginChange}
              onDestinationChange={onDestinationChange}
              onSwapEndpoints={onSwapEndpoints}
              pickingEndpoint={pickingEndpoint}
              onStartPicking={onStartPicking}
              path={path}
              pathRequested={pathRequested}
              onClearPath={onClearPath}
              isHighContrast={isHighContrast}
            />
          </div>
        )}

        {path && !isPlannerOpen && (
          <button
            type="button"
            onClick={() => setIsPlannerOpen(true)}
            aria-label="عرض تفاصيل المسار المحسوب"
            className={`flex min-h-12 w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border px-3 text-[11px] font-bold ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-950'
            }`}
          >
            <span>{path.totalStops} محطة</span>
            <span aria-hidden="true" className="opacity-40">|</span>
            <span>
              {path.transferHubs.length === 0
                ? 'بدون تحويل'
                : `تحويل عند: ${path.transferHubs.join('، ')}`}
            </span>
            <span aria-hidden="true" className="opacity-40">|</span>
            <span>{path.estimatedFareEgp.toFixed(2)} ج.م</span>
            <span className="underline decoration-2 underline-offset-2">عرض المسار</span>
          </button>
        )}
      </div>
    </section>
  );
}
