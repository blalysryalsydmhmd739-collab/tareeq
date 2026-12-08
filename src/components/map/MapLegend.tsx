'use client';

import { TrainFront } from 'lucide-react';

export function MapLegend({ showTransit = false }: { showTransit?: boolean }) {
  return (
    <div
      data-testid="map-legend"
      className="pointer-events-none absolute bottom-20 right-3 z-10 flex items-center gap-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md lg:bottom-4 lg:left-4 lg:right-auto"
    >
      <span className="flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
        مجهز
      </span>
      <span className="flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
        شبه مجهز
      </span>
      <span className="flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
        جراج
      </span>
      {showTransit && (
        <span className="flex items-center gap-1">
          <TrainFront className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
          محطات
        </span>
      )}
    </div>
  );
}
