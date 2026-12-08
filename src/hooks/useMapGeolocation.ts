'use client';

import { useCallback, useEffect, useState } from 'react';

export interface LatLng {
  lat: number;
  lng: number;
}

interface UseMapGeolocationOptions {
  initialCenter: LatLng;
  /** Maximum time to wait for the browser geolocation prompt before using the fallback center. */
  geolocationTimeoutMs?: number;
}

/**
 * Owns the map center, the debounced fetch center, the user location, and the
 * one-shot geolocation bootstrap used by MapExplorer.
 */
export function useMapGeolocation({
  initialCenter,
  geolocationTimeoutMs = 800,
}: UseMapGeolocationOptions) {
  const [center, setCenter] = useState<LatLng>(initialCenter);
  const [fetchCenter, setFetchCenter] = useState<LatLng>(initialCenter);
  const [userLocation, setUserLocation] = useState<LatLng>(initialCenter);
  const [geoReady, setGeoReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoReady(true);
      return;
    }

    let settled = false;
    const fallbackTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        setGeoReady(true);
      }
    }, geolocationTimeoutMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        clearTimeout(fallbackTimer);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(coords);
        setFetchCenter(coords);
        setUserLocation(coords);
        setGeoReady(true);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(fallbackTimer);
        setGeoReady(true);
      },
      { enableHighAccuracy: false, timeout: 750, maximumAge: 60000 }
    );

    return () => clearTimeout(fallbackTimer);
  }, [geolocationTimeoutMs]);

  /** Move the map, user marker, and next fetch center together (city switch). */
  const moveTo = useCallback((coords: LatLng) => {
    setCenter(coords);
    setFetchCenter(coords);
    setUserLocation(coords);
  }, []);

  /** Re-request the browser position and move all centers on success. */
  const locateMe = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      moveTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  }, [moveTo]);

  return {
    center,
    setCenter,
    fetchCenter,
    setFetchCenter,
    userLocation,
    setUserLocation,
    geoReady,
    moveTo,
    locateMe,
  };
}
