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
  _cellKey: string
): Promise<T | null> {
  void _cellKey;
  return null;
}

export async function setCachedNearbyPlaces<T = unknown>(
  _cellKey: string,
  _payload: T
): Promise<boolean> {
  void _cellKey;
  void _payload;
  return false;
}
