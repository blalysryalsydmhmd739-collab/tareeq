'use client';

import React from 'react';
import { Accessibility, Car, Check, ShieldCheck, Trees } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import type { AccessibilityFeature } from '@/lib/places-filtering';

interface FloatingAmenitiesDockProps {
  selectedFeatures: AccessibilityFeature[];
  onToggleFeature: (feature: AccessibilityFeature) => void;
  quietOnly: boolean;
  onToggleQuietOnly: () => void;
}

export function FloatingAmenitiesDock({
  selectedFeatures,
  onToggleFeature,
  quietOnly,
  onToggleQuietOnly,
}: FloatingAmenitiesDockProps) {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const items: Array<{
    id: string;
    label: string;
    ariaLabel: string;
    active: boolean;
    onToggle: () => void;
    icon: React.ReactNode;
  }> = [
    {
      id: 'ramp',
      label: 'منحدر آمن',
      ariaLabel: 'تصفية الأماكن المزودة بمنحدر آمن',
      active: selectedFeatures.includes('ramp'),
      onToggle: () => onToggleFeature('ramp'),
      icon: <Accessibility className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'restroom',
      label: 'حمام مجهز',
      ariaLabel: 'تصفية الأماكن المزودة بحمام مجهز',
      active: selectedFeatures.includes('restroom'),
      onToggle: () => onToggleFeature('restroom'),
      icon: <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'parking',
      label: 'موقف قريب',
      ariaLabel: 'تصفية الأماكن ذات الموقف القريب',
      active: selectedFeatures.includes('parking'),
      onToggle: () => onToggleFeature('parking'),
      icon: <Car className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'quiet',
      label: 'مكان هادئ',
      ariaLabel: 'تصفية الأماكن الهادئة والمناسبة للراحة الحسية',
      active: quietOnly,
      onToggle: onToggleQuietOnly,
      icon: <Trees className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <aside
      aria-label="تصفية سريعة للمرافق الأساسية"
      className="pointer-events-auto hidden lg:flex fixed bottom-16 left-4 z-20 max-w-[calc(100vw-460px)] flex-wrap items-center gap-2 rounded-full p-1.5 liquid-glass"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={item.active}
          aria-label={item.ariaLabel}
          onClick={item.onToggle}
          onPointerMove={handleLiquidPointerMove}
          className={`liquid-sheen inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-extrabold transition-colors ${
            item.active
              ? isHighContrast
                ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
                : 'border border-[#111111] bg-[#111111] text-white shadow-md'
              : isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-white hover:bg-yellow-300/15'
                : 'liquid-glass-pill text-slate-900 hover:bg-white/95'
          }`}
        >
          {item.active ? (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            item.icon
          )}
          <span>{item.label}</span>
        </button>
      ))}
    </aside>
  );
}
