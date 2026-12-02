/**
 * Geographic bounds & coastline sanity helpers for Egyptian cities.
 * Prevents synthetic or user-submitted Alexandria coordinates from landing
 * north of the Corniche in the Mediterranean Sea.
 */

const ALEX_COASTLINE_POINTS: ReadonlyArray<readonly [lng: number, lat: number]> = [
  [29.88, 31.198],
  [29.915, 31.215],
  [29.965, 31.245],
  [30.01, 31.275],
];

/**
 * Piecewise-linear approximation of the Alexandria Corniche coastline latitude
 * for a given longitude.
 */
export function getAlexandriaCoastlineLat(lng: number): number {
  if (lng <= ALEX_COASTLINE_POINTS[0][0]) {
    const [x0, y0] = ALEX_COASTLINE_POINTS[0];
    const [x1, y1] = ALEX_COASTLINE_POINTS[1];
    return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0);
  }
  for (let i = 0; i < ALEX_COASTLINE_POINTS.length - 1; i++) {
    const [x0, y0] = ALEX_COASTLINE_POINTS[i];
    const [x1, y1] = ALEX_COASTLINE_POINTS[i + 1];
    if (lng <= x1) {
      return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  const [x0, y0] = ALEX_COASTLINE_POINTS[ALEX_COASTLINE_POINTS.length - 2];
  const [x1, y1] = ALEX_COASTLINE_POINTS[ALEX_COASTLINE_POINTS.length - 1];
  return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0);
}

/**
 * Returns true if the coordinate falls inside the Alexandria coastal band
 * and lies north of the Corniche line (in the Mediterranean Sea).
 */
export function isOffshoreAlexandria(lat: number, lng: number): boolean {
  if (lng < 29.84 || lng > 30.08 || lat < 31.1 || lat > 31.35) {
    return false;
  }
  const coastLat = getAlexandriaCoastlineLat(lng);
  return lat > coastLat + 0.001;
}

/**
 * Clamps any offshore Alexandria coordinate safely inland (south of Corniche).
 */
export function clampInlandAlexandria(
  lat: number,
  lng: number
): { lat: number; lng: number } {
  if (!isOffshoreAlexandria(lat, lng)) {
    return { lat, lng };
  }
  const coastLat = getAlexandriaCoastlineLat(lng);
  return {
    lat: Number((coastLat - 0.004).toFixed(6)),
    lng,
  };
}

/**
 * Validates that a coordinate is within Egypt and not offshore in Alexandria.
 */
export function isValidEgyptianInlandCoord(lat: number, lng: number): boolean {
  if (lat < 22 || lat > 31.7 || lng < 24.5 || lng > 36.9) {
    return false;
  }
  return !isOffshoreAlexandria(lat, lng);
}
