'use client';

import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  MODE_COLORS,
  MODE_HIGH_CONTRAST_COLORS,
  MODE_LABELS_AR,
  type TransitMode,
} from '@/lib/transit/types';

interface ZoomControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  isHighContrast: boolean;
}

export function TransitGraphZoomControls({
  onZoomIn,
  onZoomOut,
  onFit,
  isHighContrast,
}: ZoomControlsProps) {
  const buttonClass = `flex min-h-12 min-w-12 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition-colors ${
    isHighContrast
      ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-zinc-900'
      : 'border-slate-200/90 bg-white/90 text-slate-800 hover:bg-white'
  }`;

  return (
    <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-2">
      <button type="button" onClick={onZoomIn} aria-label="تكبير الشبكة" className={buttonClass}>
        <ZoomIn className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={onZoomOut} aria-label="تصغير الشبكة" className={buttonClass}>
        <ZoomOut className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onFit}
        aria-label="إعادة ضبط العرض لملاءمة الشبكة"
        className={buttonClass}
      >
        <Maximize2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function TransitGraphLegend({ isHighContrast }: { isHighContrast: boolean }) {
  const modes: TransitMode[] = ['tram', 'bus', 'minibus', 'microbus'];
  return (
    <div
      className={`absolute right-4 bottom-4 z-10 flex max-w-[calc(100%-6rem)] flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border px-3.5 py-2 text-[11px] font-bold shadow-sm backdrop-blur-md ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-yellow-300'
          : 'border-slate-200/80 bg-white/90 text-slate-800'
      }`}
      aria-label="مفتاح ألوان الشبكة"
    >
      {modes.map((mode) => (
        <span key={mode} className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: isHighContrast
                ? MODE_HIGH_CONTRAST_COLORS[mode]
                : MODE_COLORS[mode],
            }}
            aria-hidden="true"
          />
          {MODE_LABELS_AR[mode]}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-3 w-3 rounded-full border-2 border-dashed border-sky-600"
          aria-hidden="true"
        />
        مجهز للكرسي المتحرك
      </span>
    </div>
  );
}
