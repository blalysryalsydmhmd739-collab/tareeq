'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Crosshair, Navigation, Route, X } from 'lucide-react';
import { matchesArabicQuery } from '@/lib/arabic-search';
import type { GraphNode } from '@/lib/transit/types';
import { getModeLabel, type JourneyOption, type TransitFilterMode } from '@/lib/transit/journey-planner';
import { JourneyStepsPanel } from '@/components/transit-graph/JourneyStepsPanel';

interface JourneyPlannerSidebarProps {
  nodes: GraphNode[];
  originId: string;
  destinationId: string;
  filterMode: TransitFilterMode;
  accessibleOnly: boolean;
  journeyOptions: JourneyOption[];
  selectedJourneyId: string;
  isHighContrast?: boolean;
  onChangeOrigin: (id: string) => void;
  onChangeDestination: (id: string) => void;
  onSwapEndpoints: () => void;
  onChangeFilterMode: (mode: TransitFilterMode) => void;
  onToggleAccessibleOnly: () => void;
  onSelectJourney: (id: string) => void;
  onFocusSegment: (nodeIds: string[]) => void;
  onClearJourney: () => void;
}

const EXAMPLE_TRIPS = [
  { origin: 'الورديان', destination: 'سيدي جابر' },
  { origin: 'الهانوفيل', destination: 'محطة الرمل' },
  { origin: 'الموقف الجديد', destination: 'سموحة' },
];

export function JourneyPlannerSidebar({
  nodes,
  originId,
  destinationId,
  filterMode,
  accessibleOnly,
  journeyOptions,
  selectedJourneyId,
  isHighContrast = false,
  onChangeOrigin,
  onChangeDestination,
  onSwapEndpoints,
  onChangeFilterMode,
  onToggleAccessibleOnly,
  onSelectJourney,
  onFocusSegment,
  onClearJourney,
}: JourneyPlannerSidebarProps) {
  const originNode = useMemo(() => nodes.find((n) => n.id === originId), [nodes, originId]);
  const destNode = useMemo(() => nodes.find((n) => n.id === destinationId), [nodes, destinationId]);

  const [originQuery, setOriginQuery] = useState('');
  const [destQuery, setDestQuery] = useState('');
  const [activeField, setActiveField] = useState<'origin' | 'dest' | null>(null);
  const [locating, setLocating] = useState(false);

  const originMatches = useMemo(() => {
    if (activeField !== 'origin') return [];
    const q = originQuery.trim();
    if (!q) return nodes.slice(0, 6);
    return nodes.filter((n) => matchesArabicQuery(n.name, q)).slice(0, 6);
  }, [nodes, originQuery, activeField]);

  const destMatches = useMemo(() => {
    if (activeField !== 'dest') return [];
    const q = destQuery.trim();
    if (!q) return nodes.slice(0, 6);
    return nodes.filter((n) => matchesArabicQuery(n.name, q)).slice(0, 6);
  }, [nodes, destQuery, activeField]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation || nodes.length === 0) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        let nearest = nodes[0];
        let minDist = Infinity;
        for (const node of nodes) {
          const d = Math.hypot(node.lat - pos.coords.latitude, node.lng - pos.coords.longitude);
          if (d < minDist) {
            minDist = d;
            nearest = node;
          }
        }
        onChangeOrigin(nearest.id);
        setOriginQuery(nearest.name);
        setActiveField(null);
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const applyExample = (originName: string, destName: string) => {
    const o = nodes.find((n) => matchesArabicQuery(n.name, originName));
    const d = nodes.find((n) => matchesArabicQuery(n.name, destName));
    if (o) {
      onChangeOrigin(o.id);
      setOriginQuery(o.name);
    }
    if (d) {
      onChangeDestination(d.id);
      setDestQuery(d.name);
    }
    setActiveField(null);
  };

  const selectedJourney =
    journeyOptions.find((j) => j.id === selectedJourneyId) ?? journeyOptions[0] ?? null;

  return (
    <aside
      dir="rtl"
      aria-label="مخطط الرحلات خطوة بخطوة"
      className={`flex h-full min-h-0 flex-col overflow-y-auto border-l p-4 ${
        isHighContrast ? 'border-slate-900 bg-white' : 'border-slate-200 bg-white'
      }`}
    >
      {/* 3-Way Hybrid Mode Switcher */}
      <div
        role="group"
        aria-label="تصفية نوع المواصلات"
        className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1"
      >
        {(
          [
            { id: 'all', label: 'الكل (هجين)' },
            { id: 'public', label: 'مواصلات عامة' },
            { id: 'microbus', label: 'ميكروباص' },
          ] as const
        ).map((tab) => {
          const active = filterMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeFilterMode(tab.id)}
              aria-pressed={active}
              className={`min-h-10 rounded-xl px-2 py-1.5 text-xs font-extrabold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Origin / Destination Planner Box */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-black text-slate-900">
            <Navigation className="h-4 w-4 text-sky-700" aria-hidden="true" />
            <span>منين ← رايح فين؟</span>
          </div>
          {(originId || destinationId) && (
            <button
              type="button"
              onClick={() => {
                onClearJourney();
                setOriginQuery('');
                setDestQuery('');
              }}
              aria-label="مسح الرحلة"
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مسح</span>
            </button>
          )}
        </div>

        <div className="relative space-y-2">
          {/* Origin */}
          <div className="relative flex items-center gap-1.5">
            <input
              type="search"
              value={activeField === 'origin' ? originQuery : originNode?.name ?? originQuery}
              onFocus={() => {
                setOriginQuery(originNode?.name ?? '');
                setActiveField('origin');
              }}
              onChange={(e) => {
                setOriginQuery(e.target.value);
                setActiveField('origin');
              }}
              placeholder="من: محطة البداية..."
              aria-label="محطة البداية"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              aria-label="موقعي الحالي"
              title="موقعي الحالي"
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-sky-700 hover:bg-sky-50"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
            </button>
            {originMatches.length > 0 && (
              <ul className="absolute top-12 right-0 left-12 z-30 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                {originMatches.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeOrigin(node.id);
                        setOriginQuery(node.name);
                        setActiveField(null);
                      }}
                      className="w-full rounded-lg px-3 py-2 text-right text-xs font-bold text-slate-800 hover:bg-sky-50"
                    >
                      {node.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Destination + Swap */}
          <div className="relative flex items-center gap-1.5">
            <input
              type="search"
              value={activeField === 'dest' ? destQuery : destNode?.name ?? destQuery}
              onFocus={() => {
                setDestQuery(destNode?.name ?? '');
                setActiveField('dest');
              }}
              onChange={(e) => {
                setDestQuery(e.target.value);
                setActiveField('dest');
              }}
              placeholder="إلى: رايح فين..."
              aria-label="محطة الوصول"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={onSwapEndpoints}
              aria-label="تبديل البداية والوجهة"
              title="تبديل"
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            </button>
            {destMatches.length > 0 && (
              <ul className="absolute top-12 right-0 left-12 z-30 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                {destMatches.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDestination(node.id);
                        setDestQuery(node.name);
                        setActiveField(null);
                      }}
                      className="w-full rounded-lg px-3 py-2 text-right text-xs font-bold text-slate-800 hover:bg-sky-50"
                    >
                      {node.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={accessibleOnly}
            onChange={onToggleAccessibleOnly}
            className="h-4 w-4 rounded border-slate-300 text-emerald-700"
          />
          <span>مسارات مهيأة للكرسي المتحرك فقط</span>
        </label>
      </div>

      {/* Quick One-Tap Example Chips when empty */}
      {(!originId || !destinationId) && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-bold text-slate-500">جرب رحلة سريعة:</p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_TRIPS.map((trip) => (
              <button
                key={`${trip.origin}-${trip.destination}`}
                type="button"
                onClick={() => applyExample(trip.origin, trip.destination)}
                className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-100"
              >
                {trip.origin} ← {trip.destination}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Ranked Route Options */}
      {originId && destinationId && journeyOptions.length === 0 && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-900">
          لا يوجد مسار متاح بهذه التصفية. جرب اختيار &quot;الكل (هجين)&quot; أو إلغاء فلتر الكرسي المتحرك.
        </div>
      )}

      {journeyOptions.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-black text-slate-600">
            <Route className="h-3.5 w-3.5" aria-hidden="true" />
            <span>خيارات المسار ({journeyOptions.length})</span>
          </p>
          {journeyOptions.map((opt) => {
            const isSelected = selectedJourney?.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectJourney(opt.id)}
                className={`w-full rounded-2xl border p-2.5 text-right transition ${
                  isSelected
                    ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-black text-white">
                    {opt.label}
                  </span>
                  <div className="flex items-center gap-2 text-xs font-black">
                    <span className="text-slate-800">~{opt.totalMinutes} د</span>
                    <span className="text-emerald-700">{opt.totalFareEgp} ج.م</span>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-bold text-slate-600">
                  <span>
                    {opt.transferCount === 0 ? 'مباشر' : `${opt.transferCount} تحويلة`}
                  </span>
                  <span>•</span>
                  {opt.legs.map((leg, i) => (
                    <React.Fragment key={`${leg.lineId}-${i}`}>
                      {i > 0 && <span>←</span>}
                      <span
                        className="rounded px-1.5 py-0.5 text-white"
                        style={{ backgroundColor: leg.color }}
                      >
                        {getModeLabel(leg.mode)}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Step-by-Step Timeline */}
      {selectedJourney && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <JourneyStepsPanel
            journey={selectedJourney}
            isHighContrast={isHighContrast}
            visualMode={accessibleOnly}
            onFocusSegment={onFocusSegment}
          />
        </div>
      )}
    </aside>
  );
}
