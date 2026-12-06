'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Accessibility,
  BusFront,
  CarFront,
  Clock3,
  Footprints,
  MapPin,
  Route,
  Target,
  TramFront,
  Wallet,
  X,
} from 'lucide-react';
import { formatFareEgp } from '@/lib/transit/fare';
import {
  MODE_COLORS,
  MODE_LABELS_AR,
  ZONE_LABELS_AR,
  type GraphNode,
  type TransitMode,
} from '@/lib/transit/types';

interface TransitStopInspectorProps {
  node: GraphNode | null;
  onClose: () => void;
  onSetOrigin: (nodeId: string) => void;
  onSetDestination: (nodeId: string) => void;
  isHighContrast: boolean;
}

function ModeIcon({ mode }: { mode: TransitMode }) {
  if (mode === 'tram') return <TramFront className="h-4 w-4" aria-hidden="true" />;
  if (mode === 'microbus') return <CarFront className="h-4 w-4" aria-hidden="true" />;
  return <BusFront className="h-4 w-4" aria-hidden="true" />;
}

export function TransitStopInspector({
  node,
  onClose,
  onSetOrigin,
  onSetDestination,
  isHighContrast,
}: TransitStopInspectorProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!node) return;
    previousFocusRef.current = document.activeElement;
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 40);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current instanceof HTMLElement) previousFocusRef.current.focus();
    };
  }, [node, onClose]);

  const panelClass = isHighContrast
    ? 'border-yellow-300 bg-black text-white'
    : 'liquid-glass text-slate-950';
  const mutedClass = isHighContrast ? 'text-yellow-100/80' : 'text-slate-600';
  const cardClass = isHighContrast
    ? 'border-yellow-300/60 bg-zinc-950'
    : 'border-slate-900/10 bg-white/75 backdrop-blur-md';
  const walkingUrl = node
    ? `https://www.google.com/maps/dir/?api=1&destination=${node.lat},${node.lng}&travelmode=walking`
    : '#';

  return (
    <AnimatePresence>
      {node && (
        <>
          <motion.div
            key="transit-inspector-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[1990] bg-slate-950/35 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            key="transit-inspector"
            role="dialog"
            aria-modal="true"
            aria-label={`تفاصيل موقف ${node.name}`}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
            className={`fixed inset-y-0 left-0 z-[2000] flex w-full max-w-md flex-col overflow-y-auto border-l shadow-2xl ${panelClass}`}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-900/10 bg-white/90 px-4 py-3 backdrop-blur-xl">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${isHighContrast ? 'bg-yellow-300 text-black' : 'bg-[#111111] text-white'}`}>
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold opacity-65">تفاصيل الموقف</p>
                  <h2 className="truncate text-lg font-black leading-tight">{node.name}</h2>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="إغلاق النافذة"
                className={`inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full border ${isHighContrast ? 'border-yellow-300 hover:bg-yellow-300 hover:text-black' : 'liquid-glass-pill hover:bg-white'}`}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-4 p-4">
              <section className={`rounded-2xl border p-3.5 ${cardClass}`} aria-label="حالة الموقف">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#111111] px-2.5 py-1 text-[11px] font-extrabold text-white">
                    {ZONE_LABELS_AR[node.zone]}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${node.isWheelchairAccessible ? 'bg-sky-100 text-sky-950' : 'bg-slate-200 text-slate-800'}`}>
                    <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
                    {node.isWheelchairAccessible ? 'مجهز للكرسي المتحرك' : 'غير مجهز بالكامل'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-950">
                    <Route className="h-3.5 w-3.5" aria-hidden="true" />
                    درجة المركز: {node.hubDegree}
                  </span>
                </div>
                <p className={`mt-2 text-xs font-semibold ${mutedClass}`}>
                  إحداثيات: {node.lat.toFixed(4)}, {node.lng.toFixed(4)}
                </p>
                {(node.hasVisualDisplays || node.hasAudioAnnouncements || node.isQuietFriendly) && (
                  <ul className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {node.hasVisualDisplays && <li className="rounded-md bg-white px-2 py-1 text-slate-800">شاشات عرض</li>}
                    {node.hasAudioAnnouncements && <li className="rounded-md bg-white px-2 py-1 text-slate-800">إعلانات صوتية</li>}
                    {node.isQuietFriendly && <li className="rounded-md bg-white px-2 py-1 text-slate-800">هادئ نسبياً</li>}
                  </ul>
                )}
              </section>

              <section aria-label="الخطوط المارة بالموقف">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-black">الخطوط المارة</h3>
                  <span className="text-[11px] font-bold opacity-65">{node.lines.length} خط</span>
                </div>

                {node.lines.length === 0 ? (
                  <p className={`rounded-xl border p-3 text-xs font-semibold ${cardClass} ${mutedClass}`}>
                    لا توجد خطوط مرتبطة بهذا الموقف حالياً.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {node.lines.map((line) => {
                      const color = MODE_COLORS[line.mode] ?? MODE_COLORS.bus;
                      return (
                        <li key={line.id} className={`rounded-xl border p-3 ${cardClass}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              <span
                                className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                                style={{ backgroundColor: color }}
                              >
                                <ModeIcon mode={line.mode} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-black">{line.routeNumber || line.lineName}</p>
                                <p className={`truncate text-[11px] font-semibold ${mutedClass}`}>{line.lineName}</p>
                                <p className="mt-1 text-[11px] font-extrabold" style={{ color: isHighContrast ? '#FACC15' : color }}>
                                  {MODE_LABELS_AR[line.mode]}
                                  {line.isWheelchairAccessible ? ' — مجهز' : ''}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2 text-[11px] font-bold ${isHighContrast ? 'border-yellow-300/30' : 'border-slate-200'}`}>
                            <span className="inline-flex items-center gap-1">
                              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatFareEgp(line.fareEgp)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                              كل {line.frequencyMinutes} دقيقة
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section aria-label="إجراءات سريعة" className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetOrigin(node.id);
                    onClose();
                  }}
                  className={`liquid-sheen inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black shadow-md ${isHighContrast ? 'bg-yellow-300 text-black' : 'bg-[#111111] text-white hover:bg-black'}`}
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  تعيين كنقطة البداية
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(node.id);
                    onClose();
                  }}
                  className={`liquid-sheen inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black shadow-sm ${isHighContrast ? 'border-2 border-yellow-300 bg-black text-yellow-300' : 'liquid-glass-pill text-slate-950 hover:bg-white'}`}
                >
                  <Target className="h-4 w-4" aria-hidden="true" />
                  تعيين كوجهة
                </button>
                <a
                  href={walkingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`liquid-sheen inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-center text-sm font-black shadow-sm ${isHighContrast ? 'border-2 border-yellow-300 bg-black text-yellow-300' : 'liquid-glass-pill text-slate-900 hover:bg-white'}`}
                >
                  <Footprints className="h-4 w-4" aria-hidden="true" />
                  مشي للموقف عبر خرائط جوجل
                </a>
              </section>
            </div>

            <div className={`sticky bottom-0 border-t bg-inherit p-3 ${isHighContrast ? 'border-yellow-300/50' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={onClose}
                className={`inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-black ${isHighContrast ? 'bg-yellow-300 text-black' : 'bg-slate-900 text-white hover:bg-slate-800'}`}
              >
                تم / إغلاق
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
