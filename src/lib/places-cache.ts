/**
 * Builds a deterministic spatial cache key quantized to ~110m grid cells (3 decimal places).
 */
export function buildSpatialCellKey(
  lat: number,
  lng: number,
  radius: number,
  status?: string | null
): string {
  const qLat = lat.toFixed(3);
  const qLng = lng.toFixed(3);
  const tierKey = status ?? 'all';
  return `places:${qLat}:${qLng}:${radius}:${tierKey}`;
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
