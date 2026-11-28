export interface DirectionSummary {
  distanceMeters: number;
  walkingMinutes: number;
  compassDirectionAr: string;
}

const COMPASS_8_AR = [
  'شمال',
  'شمال شرق',
  'شرق',
  'جنوب شرق',
  'جنوب',
  'جنوب غرب',
  'غرب',
  'شمال غرب',
] as const;

export function getDirectionSummary(
  userLat: number,
  userLng: number,
  destLat: number,
  destLng: number
): DirectionSummary {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(userLat);
  const phi2 = toRad(destLat);
  const dPhi = toRad(destLat - userLat);
  const dLambda = toRad(destLng - userLng);

  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const distanceMeters = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  const walkingMinutes = Math.max(1, Math.round(distanceMeters / 75));

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const index = Math.round(bearing / 45) % 8;

  return {
    distanceMeters,
    walkingMinutes,
    compassDirectionAr: COMPASS_8_AR[index],
  };
}

export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  travelMode: 'walking' | 'driving' = 'walking',
  originLat?: number,
  originLng?: number
): string {
  // Only include origin if provided and at least 50m away from destination
  let url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=${travelMode}`;
  
  if (originLat !== undefined && originLng !== undefined) {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(destLat - originLat);
    const dLng = toRad(destLng - originLng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(originLat)) * Math.cos(toRad(destLat)) * Math.sin(dLng / 2) ** 2;
    const distanceM = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    
    // Only add origin if at least 50m away
    if (distanceM >= 50) {
      url += `&origin=${originLat},${originLng}`;
    }
  }
  
  return url;
}
