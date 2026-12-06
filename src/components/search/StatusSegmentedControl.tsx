'use client';

import React from 'react';
import type { ExplorerFilter } from '@/components/SearchFilterBar';
import {
  LiquidSegmentedControl,
  type LiquidSegmentOption,
} from '@/components/ui/LiquidSegmentedControl';

export interface FilterChipItem {
  id: ExplorerFilter;
  label: string;
  ariaLabel: string;
}

interface StatusSegmentedControlProps {
  chips: FilterChipItem[];
  activeFilter: ExplorerFilter;
  onFilterChange: (filter: ExplorerFilter) => void;
  isHighContrast?: boolean;
  compactMobile?: boolean;
}

export function StatusSegmentedControl({
  chips,
  activeFilter,
  onFilterChange,
  compactMobile = true,
}: StatusSegmentedControlProps) {
  const options: Array<LiquidSegmentOption<ExplorerFilter>> = chips.map((chip) => ({
    value: chip.id,
    label: chip.label,
    ariaLabel: chip.ariaLabel,
  }));

  const resolvedValue = chips.some((c) => c.id === activeFilter)
    ? activeFilter
    : chips[0]?.id ?? 'all';

  return (
    <LiquidSegmentedControl<ExplorerFilter>
      options={options}
      value={resolvedValue}
      onChange={onFilterChange}
      ariaLabel="تصنيف النتائج"
      fullWidth
      compactMobile={compactMobile}
    />
  );
}
