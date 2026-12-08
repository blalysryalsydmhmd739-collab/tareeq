import { haversineMeters } from '@/lib/geo-utils';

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
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(userLat);
  const phi2 = toRad(destLat);
  const dLambda = toRad(destLng - userLng);

  const distanceMeters = Math.round(haversineMeters(userLat, userLng, destLat, destLng));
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
    const distanceM = Math.round(haversineMeters(originLat, originLng, destLat, destLng));

    // Only add origin if at least 50m away
    if (distanceM >= 50) {
      url += `&origin=${originLat},${originLng}`;
    }
  }
  
  return url;
}
