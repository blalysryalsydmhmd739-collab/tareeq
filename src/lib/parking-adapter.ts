import type { ExplorerParking, ExplorerPlace } from '@/components/MapExplorer';

export function parkingToExplorerPlace(lot: ExplorerParking): ExplorerPlace {
  const heightNote = lot.max_height_cm
    ? `ارتفاع حتى ${lot.max_height_cm} سم`
    : 'موقف مفتوح بدون حد ارتفاع';
  const hubNote =
    lot.distance_to_main_hub_m !== null
      ? `يبعد ${lot.distance_to_main_hub_m} م عن المدخل الرئيسي`
      : null;

  return {
    id: lot.id,
    name_ar: lot.name_ar,
    lat: lot.lat,
    lng: lot.lng,
    distance_m: lot.distance_m,
    accessibility_tier: 'accessible',
    tier_label_ar: `موقف مجهز — متاح ${lot.available_spots_est} من ${lot.total_accessible_spots}`,
    has_ramp: true,
    has_restroom: false,
    has_parking: true,
    has_elevator: false,
    kids_friendly: false,
    category: 'services',
    formatted_address: [lot.is_covered ? 'جراج مغطى' : 'موقف مفتوح', heightNote, hubNote]
      .filter(Boolean)
      .join(' • '),
    parkingLot: lot,
  };
}
