'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LatLng } from '@/hooks/useMapGeolocation';
import { haversineMeters } from '@/lib/geo-utils';
import type { ExplorerParking, ExplorerPlace } from '@/types/explorer';

const DEMO_PARKING_FALLBACK: ExplorerParking[] = [
  {
    id: 'demo-parking-1',
    name_ar: 'جراج مكتبة الإسكندرية المخصص',
    lat: 31.2085,
    lng: 29.9084,
    total_accessible_spots: 14,
    available_spots_est: 6,
    max_height_cm: 220,
    is_covered: true,
    distance_to_main_hub_m: 65,
    distance_m: 95,
  },
  {
    id: 'demo-parking-2',
    name_ar: 'موقف سيتي سنتر الإسكندرية — البوابة الشرقية',
    lat: 31.1691,
    lng: 29.9405,
    total_accessible_spots: 20,
    available_spots_est: 9,
    max_height_cm: 240,
    is_covered: true,
    distance_to_main_hub_m: 45,
    distance_m: 1380,
  },
];

interface UseMapExplorerDataOptions {
  fetchCenter: LatLng;
  radiusMeters: number;
  geoReady: boolean;
  searchQuery: string;
}

/**
 * Fetches nearby places/parking for the current spatial center and merges a
 * background full-dataset search when the user types. Local filter changes do
 * not trigger network requests.
 */
export function useMapExplorerData({
  fetchCenter,
  radiusMeters,
  geoReady,
  searchQuery,
}: UseMapExplorerDataOptions) {
  const [places, setPlaces] = useState<ExplorerPlace[]>([]);
  const [searchExtraPlaces, setSearchExtraPlaces] = useState<ExplorerPlace[]>([]);
  const [parkingLots, setParkingLots] = useState<ExplorerParking[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSpatialData = useCallback(async () => {
    if (!geoReady) return;
    setIsLoading(true);
    try {
      const parkingParams = new URLSearchParams({
        lat: String(fetchCenter.lat),
        lng: String(fetchCenter.lng),
        radius: String(radiusMeters),
        vehicleHeight: '0',
      });

      const placesParams = new URLSearchParams({
        lat: String(fetchCenter.lat),
        lng: String(fetchCenter.lng),
        radius: String(radiusMeters),
      });

      const [placesRes, parkingRes] = await Promise.all([
        fetch(`/api/v1/places/nearby?${placesParams.toString()}`),
        fetch(`/api/v1/parking/available?${parkingParams.toString()}`),
      ]);

      const placesJson = placesRes.ok
        ? ((await placesRes.json()) as { places?: ExplorerPlace[] })
        : { places: [] };
      const parkingJson = parkingRes.ok
        ? ((await parkingRes.json()) as { parking_lots?: ExplorerParking[] })
        : { parking_lots: [] };

      const fetchedPlaces = (placesJson.places ?? [])
        .map((p) => ({
          ...p,
          distance_m: Math.round(
            haversineMeters(fetchCenter.lat, fetchCenter.lng, p.lat, p.lng)
          ),
        }))
        .sort((a, b) => a.distance_m - b.distance_m);
      const fetchedParking = (parkingJson.parking_lots ?? [])
        .map((pk) => ({
          ...pk,
          distance_m: Math.round(
            haversineMeters(fetchCenter.lat, fetchCenter.lng, pk.lat, pk.lng)
          ),
        }))
        .sort((a, b) => a.distance_m - b.distance_m);

      setPlaces(fetchedPlaces);
      setParkingLots(fetchedParking.length > 0 ? fetchedParking : DEMO_PARKING_FALLBACK);
    } catch {
      setPlaces([]);
      setParkingLots(DEMO_PARKING_FALLBACK);
    } finally {
      setIsLoading(false);
    }
  }, [fetchCenter.lat, fetchCenter.lng, radiusMeters, geoReady]);

  useEffect(() => {
    void fetchSpatialData();
  }, [fetchSpatialData]);

  // Background full-dataset search when user types 2+ chars (no loading screen wipe).
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!geoReady || trimmed.length < 2) {
      setSearchExtraPlaces([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        lat: String(fetchCenter.lat),
        lng: String(fetchCenter.lng),
        radius: String(Math.max(radiusMeters, 15000)),
        q: trimmed,
      });
      fetch(`/api/v1/places/nearby?${params.toString()}`, { signal: controller.signal })
        .then((res) =>
          res.ok ? (res.json() as Promise<{ places?: ExplorerPlace[] }>) : { places: [] }
        )
        .then((json) => {
          const rows = (json.places ?? []).map((p) => ({
            ...p,
            distance_m: Math.round(
              haversineMeters(fetchCenter.lat, fetchCenter.lng, p.lat, p.lng)
            ),
          }));
          setSearchExtraPlaces(rows);
        })
        .catch(() => {
          // Ignore abort or transient search errors; local filter remains active.
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, fetchCenter.lat, fetchCenter.lng, radiusMeters, geoReady]);

  const combinedPlaces = useMemo(() => {
    if (searchQuery.trim().length < 2 || searchExtraPlaces.length === 0) {
      return places;
    }
    const seen = new Set(places.map((p) => p.id));
    const merged = [...places];
    for (const extra of searchExtraPlaces) {
      if (!seen.has(extra.id)) {
        seen.add(extra.id);
        merged.push(extra);
      }
    }
    return merged;
  }, [places, searchExtraPlaces, searchQuery]);

  return { places, parkingLots, combinedPlaces, isLoading };
}
