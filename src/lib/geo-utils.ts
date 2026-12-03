/**
 * Shared geospatial distance and coordinate utilities.
 */

import { normalizeArabic } from '@/lib/arabic-search';

const EARTH_RADIUS_M = 6371000;

/**
 * Computes the great-circle distance in meters between two WGS84 coordinates
 * using the Haversine formula.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Deterministically deduplicates parking lots by normalized Arabic name
 * or coordinate proximity (< thresholdMeters, default 50m).
 */
export function deduplicateParkingLots<
  T extends { name_ar: string; lat: number; lng: number },
>(lots: T[], thresholdMeters = 50): T[] {
  const unique: T[] = [];
  const seenNames = new Set<string>();

  for (const lot of lots) {
    const normalizedName = normalizeArabic(lot.name_ar);
    if (seenNames.has(normalizedName)) continue;

    const isTooClose = unique.some(
      (existing) =>
        haversineMeters(existing.lat, existing.lng, lot.lat, lot.lng) <
        thresholdMeters
    );
    if (isTooClose) continue;

    seenNames.add(normalizedName);
    unique.push(lot);
  }

  return unique;
}
