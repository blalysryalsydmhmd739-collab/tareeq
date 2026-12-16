'use client';

import React, { memo } from 'react';
import { ParkingSquare } from 'lucide-react';
import type { ExplorerParking } from '@/components/MapExplorer';
import { ParkingOccupancyControl } from '@/components/parking/ParkingOccupancyControl';

interface ParkingListCardProps {
  lot: ExplorerParking;
  isSelected: boolean;
  isHighContrast: boolean;
  onSelect: (lot: ExplorerParking) => void;
}

// Memoized to prevent unnecessary re-renders during list updates
const ParkingListCardComponent = ({
  lot,
  isSelected,
  isHighContrast,
  onSelect,
}: ParkingListCardProps) => {
  return (
    <article
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '140px',
      }}
      className={`rounded-2xl border p-4 shadow-sm transition-all hover:shadow-md ${
        isSelected
          ? isHighContrast
            ? 'border-yellow-300 bg-black text-white ring-2 ring-yellow-300'
            : 'border-blue-800 bg-blue-50/40 ring-2 ring-blue-700/20'
          : isHighContrast
            ? 'border-white bg-black text-white'
            : 'border-slate-200/80 bg-white hover:border-slate-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelect(lot)}
          aria-label={`عرض تفاصيل ${lot.name_ar}`}
          className="flex min-h-[44px] items-center gap-1.5 text-start text-base font-extrabold hover:underline"
        >
          <ParkingSquare
            className={`h-4 w-4 shrink-0 ${
              isHighContrast ? 'text-yellow-300' : 'text-blue-700'
            }`}
            aria-hidden="true"
          />
          <span>{lot.name_ar}</span>
        </button>
        <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-950">
          موقف سيارات
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-900">
          متاح {lot.available_spots_est} من {lot.total_accessible_spots} موقف
        </span>
        {lot.is_covered && (
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-900">
            مغطى
          </span>
        )}
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
          {lot.max_height_cm ? `ارتفاع حتى ${lot.max_height_cm} سم` : 'مفتوح'}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
          {lot.distance_m} م
        </span>
      </div>

      <ParkingOccupancyControl
        parkingId={lot.id}
        parkingName={lot.name_ar}
        initialAvailable={lot.available_spots_est}
        totalSpots={lot.total_accessible_spots}
      />
    </article>
  );
};

// Export memoized version for performance
export const ParkingListCard = memo(ParkingListCardComponent);
