import { NextRequest, NextResponse } from 'next/server';
import {
  buildSpatialCellKey,
  getCachedNearbyPlaces,
  setCachedNearbyPlaces,
} from '@/lib/places-cache';
import {
  filterPlacesByFeatures,
  getAccessibilityTierLabelAr,
  searchNearbyPlacesWithAccessibility,
  type AccessibilityFeature,
  type UnifiedNearbyPlace,
} from '@/lib/places-service';
import { nearbyPlacesQuerySchema } from '@/lib/validators';
import { clampInlandAlexandria } from '@/lib/geo-bounds';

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
    category: searchParams.get('category') ?? undefined,
    features: searchParams.get('features') ?? undefined,
    need: searchParams.get('need') ?? undefined,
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

  const { lat, lng, radius, status, category, features } = parsed.data;
  const featureList = (features ?? '')
    .split(',')
    .map((f) => f.trim())
    .filter((f): f is AccessibilityFeature =>
      ['ramp', 'restroom', 'parking', 'kids'].includes(f)
    );
  const cellKey = buildSpatialCellKey(lat, lng, radius, status, category, features);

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
      category,
    });

    const q = searchParams.get('q')?.trim() ?? '';
    let filtered = filterPlacesByFeatures(places, featureList);
    if (q) {
      filtered = filtered.filter(
        (p) => p.name_ar.includes(q) || (p.formatted_address?.includes(q) ?? false)
      );
    }

    const enrichedPlaces = filtered.map((place) => {
      const safeCoords = clampInlandAlexandria(place.lat, place.lng);
      return {
        ...place,
        lat: safeCoords.lat,
        lng: safeCoords.lng,
        tier_label_ar: getAccessibilityTierLabelAr(place.accessibility_tier),
      };
    });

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
