'use client';

import { List, Map as MapIcon } from 'lucide-react';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';

interface ExplorerMobileToggleProps {
  isHighContrast: boolean;
  mobileView: 'list' | 'map';
  onToggle: () => void;
}

/** Mobile-only floating button that switches between the list and map views. */
export function ExplorerMobileToggle({
  isHighContrast,
  mobileView,
  onToggle,
}: ExplorerMobileToggleProps) {
  return (
    <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 lg:hidden">
      <button
        type="button"
        onClick={onToggle}
        onPointerMove={handleLiquidPointerMove}
        aria-label={mobileView === 'list' ? 'عرض الخريطة' : 'عرض القائمة'}
        className={`liquid-sheen inline-flex min-h-12 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold shadow-xl transition-colors ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
            : 'bg-[#111111] text-white hover:bg-black'
        }`}
      >
        {mobileView === 'list' ? (
          <>
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>عرض الخريطة</span>
          </>
        ) : (
          <>
            <List className="h-4 w-4" aria-hidden="true" />
            <span>عرض القائمة</span>
          </>
        )}
      </button>
    </div>
  );
}
