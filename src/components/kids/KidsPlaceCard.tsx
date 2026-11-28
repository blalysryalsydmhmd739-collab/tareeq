'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Accessibility, MapPin } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { ExplorerPlace } from '@/components/MapExplorer';

interface KidsPlaceCardProps {
  place: ExplorerPlace;
  index: number;
  isSelected: boolean;
  hasNearbyParking: boolean;
  onSelect: (place: ExplorerPlace) => void;
}

export function KidsPlaceCard({
  place,
  index,
  isSelected,
  hasNearbyParking,
  onSelect,
}: KidsPlaceCardProps) {
  const { reducedMotion } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const shouldReduce = reducedMotion === 'always' || osReducedMotion === true;

  const transition = shouldReduce
    ? { duration: 0.08 }
    : {
        type: 'spring' as const,
        stiffness: 240,
        damping: 24,
        delay: Math.min(index * 0.05, 0.25),
      };

  return (
    <motion.article
      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={transition}
      whileHover={shouldReduce ? undefined : { scale: 1.04 }}
      whileTap={shouldReduce ? undefined : { scale: 0.98 }}
      className={`rounded-2xl border p-5 shadow-sm transition-colors ${
        isSelected
          ? 'border-teal-600 bg-emerald-50/70 text-slate-900'
          : 'border-slate-200/80 bg-white text-slate-900'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(place)}
        aria-pressed={isSelected}
        className="flex min-h-[64px] min-w-[64px] w-full flex-col items-start gap-3 text-start focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-emerald-900"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <h3 className="text-xl font-extrabold">{place.name_ar}</h3>
          <span className="inline-flex min-h-[40px] items-center gap-1 rounded-full border-2 border-slate-900 bg-amber-200 px-3 py-1 text-sm font-extrabold text-slate-950">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{place.distance_m} م</span>
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {place.has_ramp && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50/70 px-3 py-1.5 text-emerald-950">
              <Accessibility className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>منحدر سهل</span>
            </span>
          )}
          {place.has_restroom && (
            <span className="rounded-xl bg-sky-50/70 px-3 py-1.5 text-sky-950">
              حمام مريح
            </span>
          )}
          <span className="rounded-xl bg-amber-50/70 px-3 py-1.5 text-amber-950">
            مناسب للعربات والأطفال
          </span>
          {(place.has_parking || hasNearbyParking) && (
            <span className="rounded-xl bg-indigo-50/70 px-3 py-1.5 text-indigo-950">
              موقف قريب
            </span>
          )}
        </div>
      </button>
    </motion.article>
  );
}
