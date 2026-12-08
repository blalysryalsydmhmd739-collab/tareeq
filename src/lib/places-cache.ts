interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const NEARBY_CACHE_TTL_MS = 5 * 60 * 1000;
const NEARBY_CACHE_MAX_ENTRIES = 120;
const nearbyCache = new Map<string, CacheEntry<unknown>>();

/**
 * Builds a deterministic spatial cache key quantized to ~110m grid cells (3 decimal places).
 */
export function buildSpatialCellKey(
  lat: number,
  lng: number,
  radius: number,
  status?: string | null,
  category?: string | null,
  features?: string | null
): string {
  const qLat = lat.toFixed(3);
  const qLng = lng.toFixed(3);
  const tierKey = status ?? 'all';
  const catKey = category ?? 'all';
  const featKey = features ?? 'none';
  return `places:${qLat}:${qLng}:${radius}:${tierKey}:${catKey}:${featKey}`;
}

export async function getCachedNearbyPlaces<T = unknown>(
  cellKey: string
): Promise<T | null> {
  const entry = nearbyCache.get(cellKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    nearbyCache.delete(cellKey);
    return null;
  }
  return entry.value as T;
}

export async function setCachedNearbyPlaces<T = unknown>(
  cellKey: string,
  payload: T
): Promise<boolean> {
  if (nearbyCache.size >= NEARBY_CACHE_MAX_ENTRIES) {
    const oldestKey = nearbyCache.keys().next().value;
    if (oldestKey !== undefined) nearbyCache.delete(oldestKey);
  }
  nearbyCache.set(cellKey, {
    value: payload,
    expiresAt: Date.now() + NEARBY_CACHE_TTL_MS,
  });
  return true;
}
