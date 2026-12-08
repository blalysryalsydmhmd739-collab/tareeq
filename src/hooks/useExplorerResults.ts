'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { matchesArabicQuery } from '@/lib/arabic-search';
import { isKidFriendlyPlace, isQuietFriendlyPlace } from '@/lib/places-filtering';
import type { ExplorerFiltersState } from '@/hooks/useExplorerFilters';
import type { ExplorerParking, ExplorerPlace } from '@/types/explorer';

const PAGE_SIZE = 24;
const LOAD_MORE_STEP = 20;

interface UseExplorerResultsOptions {
  places: ExplorerPlace[];
  parkingLots: ExplorerParking[];
  filters: ExplorerFiltersState;
}

/**
 * Derives the filtered/visible place and parking lists from already-fetched
 * data. Pure client-side work: no fetching, caching, or API calls here.
 */
export function useExplorerResults({
  places,
  parkingLots,
  filters,
}: UseExplorerResultsOptions) {
  const {
    activeFilter,
    selectedCategory,
    selectedFeatures,
    quietOnly,
    searchQuery,
    onlyAvailable,
    coveredOnly,
    minHeight220,
    maxHub150,
  } = filters;

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filteredPlaces = useMemo(() => {
    if (activeFilter === 'parking' || activeFilter === 'transit') return [];
    return places.filter((place) => {
      const matchesTier =
        activeFilter === 'all' || place.accessibility_tier === activeFilter;
      const matchesCategory =
        selectedCategory === 'all' || place.category === selectedCategory;
      const matchesQuery =
        !searchQuery.trim() ||
        matchesArabicQuery(place.name_ar, searchQuery) ||
        matchesArabicQuery(place.formatted_address ?? '', searchQuery);
      const matchesFeatures =
        selectedFeatures.length === 0 ||
        ((!selectedFeatures.includes('ramp') || place.has_ramp) &&
          (!selectedFeatures.includes('restroom') || place.has_restroom) &&
          (!selectedFeatures.includes('parking') || place.has_parking) &&
          (!selectedFeatures.includes('kids') || isKidFriendlyPlace(place)));
      const matchesQuiet = !quietOnly || isQuietFriendlyPlace(place);
      return matchesTier && matchesCategory && matchesQuery && matchesFeatures && matchesQuiet;
    });
  }, [places, activeFilter, selectedCategory, searchQuery, selectedFeatures, quietOnly]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, activeFilter, selectedCategory, selectedFeatures, quietOnly]);

  const filteredParking = useMemo(() => {
    if (activeFilter === 'accessible' || activeFilter === 'partial' || activeFilter === 'transit') {
      return [];
    }
    if (
      activeFilter !== 'parking' &&
      (selectedFeatures.length > 0 || selectedCategory !== 'all' || quietOnly)
    ) {
      return [];
    }
    return parkingLots.filter((lot) => {
      if (searchQuery.trim() && !matchesArabicQuery(lot.name_ar, searchQuery)) return false;
      if (onlyAvailable && lot.available_spots_est <= 0) return false;
      if (coveredOnly && !lot.is_covered) return false;
      if (minHeight220 && lot.max_height_cm !== null && lot.max_height_cm < 220) return false;
      if (maxHub150 && (lot.distance_to_main_hub_m === null || lot.distance_to_main_hub_m > 150)) {
        return false;
      }
      return true;
    });
  }, [
    parkingLots,
    activeFilter,
    selectedFeatures,
    selectedCategory,
    quietOnly,
    searchQuery,
    onlyAvailable,
    coveredOnly,
    minHeight220,
    maxHub150,
  ]);

  const visiblePlaces = useMemo(
    () => filteredPlaces.slice(0, visibleCount),
    [filteredPlaces, visibleCount]
  );

  const remainingPlaces = Math.max(0, filteredPlaces.length - visiblePlaces.length);

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + LOAD_MORE_STEP, filteredPlaces.length));
  }, [filteredPlaces.length]);

  return { filteredPlaces, filteredParking, visiblePlaces, remainingPlaces, loadMore };
}
