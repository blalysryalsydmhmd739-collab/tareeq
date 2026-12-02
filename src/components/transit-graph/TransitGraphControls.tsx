'use client';

import { useEffect } from 'react';
import {
  Accessibility,
  BusFront,
  CarFront,
  ChevronDown,
  Network,
  TramFront,
  X,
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
  isPlannerOpen: boolean;
  onTogglePlanner: () => void;
  onClosePlanner: () => void;
}

const MODE_CHIPS: Array<{ mode: TransitMode | 'all'; label: string }> = [
  { mode: 'all', label: 'الكل' },
  { mode: 'tram', label: 'ترام' },
  { mode: 'bus', label: 'أتوبيس' },
  { mode: 'minibus', label: 'ميني باص' },
  { mode: 'microbus', label: 'مشروع' },
];

function ModeIcon({ mode }: { mode: TransitMode }) {
  if (mode === 'tram') return <TramFront className="h-3.5 w-3.5" aria-hidden="true" />;
  if (mode === 'microbus') return <CarFront className="h-3.5 w-3.5" aria-hidden="true" />;
  return <BusFront className="h-3.5 w-3.5" aria-hidden="true" />;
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
  isPlannerOpen,
  onTogglePlanner,
  onClosePlanner,
}: TransitGraphControlsProps) {
  const controlClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-slate-200 bg-white text-slate-800';
  const chipBase = `inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors ${
    isHighContrast ? 'focus-visible:outline-yellow-300' : 'focus-visible:outline-emerald-900'
  }`;
  const lineCount = new Set(nodes.flatMap((node) => node.lines.map((line) => line.id))).size;

  useEffect(() => {
    if (!isPlannerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClosePlanner();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isPlannerOpen, onClosePlanner]);

  return (
    <section
      aria-label="شريط أدوات شبكة المواصلات"
      className={`relative z-30 flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b px-2 py-1.5 sm:px-3 ${
        isHighContrast ? 'border-yellow-300 bg-black text-white' : 'border-slate-200 bg-white/95 text-slate-900'
      }`}
    >
      <div className="min-h-12 w-full shrink-0 sm:w-56 lg:w-72">
        <TransitSearchBox
          query={searchQuery}
          onQueryChange={onSearchQueryChange}
          results={searchResults}
          onSelect={onSearchSelect}
          isHighContrast={isHighContrast}
        />
      </div>

      <div
        className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto py-0.5"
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
          aria-label="تصفية المحطات المجهزة للكرسي المتحرك"
          onClick={onToggleAccessibleOnly}
          className={`${chipBase} ${
            accessibleOnly
              ? isHighContrast
                ? 'border-yellow-300 bg-yellow-300 text-black'
                : 'border-sky-700 bg-sky-700 text-white'
              : controlClass
          }`}
        >
          <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
          <span>كرسي متحرك</span>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className={`hidden rounded-full border px-3 py-1 text-[11px] font-bold opacity-70 lg:inline-flex ${controlClass}`}>
          {nodes.length} محطة • {lineCount} خط
        </span>
        <button
          type="button"
          onClick={onTogglePlanner}
          aria-expanded={isPlannerOpen}
          aria-controls="transit-path-planner"
          aria-label="تخطيط المسار"
          className={`inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold ${controlClass}`}
        >
          <Network className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">تخطيط المسار</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${isPlannerOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {isPlannerOpen && (
        <div
          id="transit-path-planner"
          role="dialog"
          aria-label="تخطيط المسار"
          className={`absolute top-[calc(100%+0.5rem)] left-2 right-2 z-50 max-h-[70dvh] overflow-y-auto rounded-2xl border p-3 shadow-2xl sm:left-2 sm:right-auto sm:w-[26rem] ${
            isHighContrast ? 'border-yellow-300 bg-black text-white' : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <div className={`mb-2 flex items-center justify-between gap-2 border-b pb-2 ${isHighContrast ? 'border-yellow-300/40' : 'border-slate-200'}`}>
            <p className="inline-flex items-center gap-1.5 text-xs font-black">تخطيط المسار</p>
            <button
              type="button"
              onClick={onClosePlanner}
              aria-label="إغلاق نافذة تخطيط المسار"
              className={`inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border ${controlClass}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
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
    </section>
  );
}
