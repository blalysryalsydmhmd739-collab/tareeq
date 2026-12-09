'use client';

import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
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
  onReset: () => void;
  isHighContrast: boolean;
}

export function TransitGraphZoomControls({
  onZoomIn,
  onZoomOut,
  onFit,
  onReset,
  isHighContrast,
}: ZoomControlsProps) {
  const buttonClass = `liquid-sheen flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border shadow-sm transition-colors ${
    isHighContrast
      ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-zinc-900'
      : 'liquid-glass-pill text-slate-900 hover:bg-white'
  }`;

  return (
    <div data-testid="transit-zoom-controls" className="absolute bottom-3 left-3 z-10 flex flex-col gap-1.5">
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
      <button
        type="button"
        onClick={onReset}
        aria-label="إعادة ضبط الخريطة"
        title="إعادة ضبط الخريطة والفلاتر"
        className={buttonClass}
      >
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function TransitGraphLegend({ isHighContrast }: { isHighContrast: boolean }) {
  const modes: TransitMode[] = ['tram', 'bus', 'minibus', 'microbus'];
  return (
    <div
      data-testid="transit-legend"
      className={`absolute right-3 bottom-3 z-10 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-full border px-3.5 py-1.5 text-[11px] font-bold shadow-sm ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-yellow-300'
          : 'liquid-glass-pill text-slate-900'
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
