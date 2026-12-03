import { NextRequest, NextResponse } from 'next/server';
import alexandriaParkingJson from '@/data/alexandria-parking.json';
import { deduplicateParkingLots } from '@/lib/geo-utils';
import { haversineDistanceMeters } from '@/lib/places-service';
import { getSupabaseServerClient } from '@/lib/supabase';
import { availableParkingQuerySchema } from '@/lib/validators';

const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = availableParkingQuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
    radius: searchParams.get('radius') ?? undefined,
    vehicleHeight: searchParams.get('vehicleHeight') ?? undefined,
    minHeightCm: searchParams.get('minHeightCm') ?? undefined,
    onlyAvailable: searchParams.get('onlyAvailable') ?? undefined,
    coveredOnly: searchParams.get('coveredOnly') ?? undefined,
    maxHubDistanceM: searchParams.get('maxHubDistanceM') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'معايير البحث عن المواقف غير صالحة',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({
      parking_lots: [],
      count: 0,
      note: 'إعدادات Supabase غير مكتملة في البيئة المحلية',
    });
  }

  const {
    lat,
    lng,
    radius,
    vehicleHeight,
    minHeightCm,
    onlyAvailable,
    coveredOnly,
    maxHubDistanceM,
  } = parsed.data;
  const effectiveMinHeight = minHeightCm ?? vehicleHeight;

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.rpc('find_nearby_parking', {
      p_lat: lat,
      p_lng: lng,
      p_radius_m: radius,
      p_min_height_cm: effectiveMinHeight,
    });

    if (!error && data && data.length > 0) {
      const parkingLots = deduplicateParkingLots(
        data
          .filter((lot) => {
            if (onlyAvailable && lot.available_spots_est <= 0) return false;
            if (coveredOnly && !lot.is_covered) return false;
            if (
              maxHubDistanceM !== undefined &&
              (lot.distance_to_main_hub_m === null ||
                lot.distance_to_main_hub_m > maxHubDistanceM)
            ) {
              return false;
            }
            return true;
          })
          .map((lot) => ({
            ...lot,
            distance_m: Math.round(lot.distance_m),
            coverage_label_ar: lot.is_covered ? 'موقف مغطى' : 'موقف مكشوف',
          }))
          .sort((a, b) => {
            const aAvail = a.available_spots_est > 0 ? 1 : 0;
            const bAvail = b.available_spots_est > 0 ? 1 : 0;
            if (aAvail !== bAvail) return bAvail - aAvail;
            return a.distance_m - b.distance_m;
          })
      );

      return NextResponse.json({ parking_lots: parkingLots, count: parkingLots.length }, { headers: PUBLIC_CACHE_HEADERS });
    }

    const fallbackLots = deduplicateParkingLots(
      (
        alexandriaParkingJson as Array<{
          id: string;
          name_ar: string;
          lat: number;
          lng: number;
          total_accessible_spots: number;
          available_spots_est: number;
          max_height_cm: number | null;
          is_covered: boolean;
          distance_to_main_hub_m: number;
        }>
      )
        .map((lot) => ({
          ...lot,
          distance_m: haversineDistanceMeters(lat, lng, lot.lat, lot.lng),
          coverage_label_ar: lot.is_covered ? 'موقف مغطى' : 'موقف مكشوف',
        }))
        .filter(
          (lot) =>
            lot.distance_m <= radius &&
            (effectiveMinHeight <= 0 ||
              (lot.max_height_cm !== null &&
                lot.max_height_cm >= effectiveMinHeight)) &&
            (!onlyAvailable || lot.available_spots_est > 0) &&
            (!coveredOnly || lot.is_covered) &&
            (maxHubDistanceM === undefined ||
              lot.distance_to_main_hub_m <= maxHubDistanceM)
        )
        .sort((a, b) => {
        const aAvail = a.available_spots_est > 0 ? 1 : 0;
        const bAvail = b.available_spots_est > 0 ? 1 : 0;
        if (aAvail !== bAvail) return bAvail - aAvail;
        return a.distance_m - b.distance_m;
      })
    );

    return NextResponse.json({ parking_lots: fallbackLots, count: fallbackLots.length }, { headers: PUBLIC_CACHE_HEADERS });
  } catch (error) {
    console.error('[GET /api/v1/parking/available] Unexpected error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع أثناء البحث عن المواقف' },
      { status: 500 }
    );
  }
}
