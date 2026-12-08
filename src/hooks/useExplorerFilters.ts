'use client';

import { useCallback, useState } from 'react';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-filtering';
import type { ExplorerFilter } from '@/types/explorer';

/**
 * Local-only filter state for the explorer. Changing any of these values never
 * triggers a network request; filtering happens in `useExplorerResults`.
 */
export function useExplorerFilters() {
  const [activeFilter, setActiveFilter] = useState<ExplorerFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory | 'all'>('all');
  const [selectedFeatures, setSelectedFeatures] = useState<AccessibilityFeature[]>([]);
  const [quietOnly, setQuietOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [coveredOnly, setCoveredOnly] = useState(false);
  const [minHeight220, setMinHeight220] = useState(false);
  const [maxHub150, setMaxHub150] = useState(false);

  const toggleFeature = useCallback((feat: AccessibilityFeature) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  }, []);

  const resetFilters = useCallback(() => {
    setActiveFilter('all');
    setSelectedCategory('all');
    setSelectedFeatures([]);
    setQuietOnly(false);
    setOnlyAvailable(false);
    setCoveredOnly(false);
    setMinHeight220(false);
    setMaxHub150(false);
    setSearchQuery('');
  }, []);

  return {
    activeFilter,
    setActiveFilter,
    selectedCategory,
    setSelectedCategory,
    selectedFeatures,
    setSelectedFeatures,
    quietOnly,
    setQuietOnly,
    searchQuery,
    setSearchQuery,
    onlyAvailable,
    setOnlyAvailable,
    coveredOnly,
    setCoveredOnly,
    minHeight220,
    setMinHeight220,
    maxHub150,
    setMaxHub150,
    toggleFeature,
    resetFilters,
  };
}

export type ExplorerFiltersState = ReturnType<typeof useExplorerFilters>;
