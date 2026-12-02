'use client';

import React from 'react';
import type { ExplorerFilter } from '@/components/SearchFilterBar';

export interface FilterChipItem {
  id: ExplorerFilter;
  label: string;
  ariaLabel: string;
}

interface StatusSegmentedControlProps {
  chips: FilterChipItem[];
  activeFilter: ExplorerFilter;
  onFilterChange: (filter: ExplorerFilter) => void;
  isHighContrast: boolean;
}

export function StatusSegmentedControl({
  chips,
  activeFilter,
  onFilterChange,
  isHighContrast,
}: StatusSegmentedControlProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div
        role="group"
        aria-label="تصنيف النتائج"
        className={`inline-flex w-full items-center gap-1 rounded-lg p-1 lg:w-auto ${
          isHighContrast ? 'border border-yellow-300 bg-black' : 'bg-slate-100'
        }`}
      >
        {chips.map((chip) => {
          const isActive = activeFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={isActive}
              aria-label={chip.ariaLabel}
              onClick={() => onFilterChange(chip.id)}
              className={`min-h-[38px] flex-1 whitespace-nowrap rounded-md px-3 text-xs transition-all sm:text-sm lg:flex-initial ${
                isActive
                  ? isHighContrast
                    ? 'bg-yellow-300 font-bold text-black'
                    : 'bg-white font-semibold text-[#0B4F4A] shadow-sm'
                  : isHighContrast
                    ? 'text-white hover:text-yellow-300'
                    : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
