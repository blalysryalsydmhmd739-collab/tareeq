import { NextRequest, NextResponse } from 'next/server';
import {
  buildSpatialCellKey,
  getCachedNearbyPlaces,
  setCachedNearbyPlaces,
} from '@/lib/places-cache';
import {
  getAccessibilityTierLabelAr,
  searchNearbyPlacesWithAccessibility,
  type UnifiedNearbyPlace,
} from '@/lib/places-service';
import { nearbyPlacesQuerySchema } from '@/lib/validators';

interface NearbyPlacesResponsePayload {
  places: Array<UnifiedNearbyPlace & { tier_label_ar: string }>;
  source: 'google_places_new' | 'supabase_seed';
  cached: boolean;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = nearbyPlacesQuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
    radius: searchParams.get('radius') ?? undefined,
    status: searchParams.get('status') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'بيانات البحث غير صالحة',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { lat, lng, radius, status } = parsed.data;
  const cellKey = buildSpatialCellKey(lat, lng, radius, status);

  const cachedPayload = await getCachedNearbyPlaces<NearbyPlacesResponsePayload>(cellKey);
  if (cachedPayload) {
    return NextResponse.json({
      ...cachedPayload,
      cached: true,
    });
  }

  try {
    const { places, source } = await searchNearbyPlacesWithAccessibility({
      lat,
      lng,
      radius,
      status,
    });

    const enrichedPlaces = places.map((place) => ({
      ...place,
      tier_label_ar: getAccessibilityTierLabelAr(place.accessibility_tier),
    }));

    const payload: NearbyPlacesResponsePayload = {
      places: enrichedPlaces,
      source,
      cached: false,
    };

    if (enrichedPlaces.length > 0) {
      await setCachedNearbyPlaces(cellKey, payload);
    }

    return NextResponse.json(payload);
  } catch (error) {
    console.error('[GET /api/v1/places/nearby] Unexpected error:', error);
    return NextResponse.json(
      { error: 'تعذر جلب الأماكن القريبة حالياً' },
      { status: 500 }
    );
  }
}
