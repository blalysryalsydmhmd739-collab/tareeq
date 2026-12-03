'use client';

import React, { memo } from 'react';
import { MapPin } from 'lucide-react';
import type { ExplorerPlace } from '@/components/MapExplorer';

interface PlaceListCardProps {
  place: ExplorerPlace;
  isSelected: boolean;
  isHighContrast: boolean;
  onSelect: (place: ExplorerPlace) => void;
}

// Memoized to prevent unnecessary re-renders during list updates
const PlaceListCardComponent = ({
  place,
  isSelected,
  isHighContrast,
  onSelect,
}: PlaceListCardProps) => {
  const isAccessible = place.accessibility_tier === 'accessible';

  return (
    <article
      data-testid={`place-card-${place.id}`}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '140px',
      }}
      className={`rounded-2xl border p-4 shadow-sm transition-all hover:shadow-md ${
        isSelected
          ? isHighContrast
            ? 'border-yellow-300 bg-black text-white ring-2 ring-yellow-300'
            : 'border-[#0B4F4A] bg-emerald-50/40 ring-2 ring-[#0B4F4A]/20'
          : isHighContrast
            ? 'border-white bg-black text-white'
            : 'border-slate-200/80 bg-white hover:border-slate-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base font-extrabold">{place.name_ar}</h2>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            isAccessible
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-amber-100 text-amber-950'
          }`}
        >
          {isAccessible ? 'مجهز بالكامل' : 'شبه مجهز'}
        </span>
      </div>

      <p className="mt-1 flex items-center gap-1 text-xs opacity-75">
        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>على بُعد {place.distance_m} متر</span>
      </p>

      <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-semibold">
        {place.has_ramp && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
            منحدر
          </span>
        )}
        {place.has_restroom && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
            حمام مجهز
          </span>
        )}
        {place.has_parking && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
            موقف
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelect(place)}
        aria-label={`التفاصيل والتقييم لمكان ${place.name_ar}`}
        className={`mt-3 inline-flex min-h-[44px] items-center text-xs font-extrabold hover:underline ${
          isHighContrast ? 'text-yellow-300' : 'text-emerald-800'
        }`}
      >
        التفاصيل والتقييم ←
      </button>
    </article>
  );
};

// Export memoized version for performance
export const PlaceListCard = memo(PlaceListCardComponent);
