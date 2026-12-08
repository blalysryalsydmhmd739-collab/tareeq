import { getSupabaseServerClient } from '@/lib/supabase';
import type { AccessibilityTier } from '@/types/database';

const GOOGLE_PLACES_NEARBY_URL =
  'https://places.googleapis.com/v1/places:searchNearby';

const GOOGLE_PLACES_FIELD_MASK =
  'places.id,places.displayName,places.location,places.formattedAddress,places.accessibilityOptions,places.types';

export interface GoogleAccessibilityOptions {
  wheelchairAccessibleParking?: boolean;
  wheelchairAccessibleEntrance?: boolean;
  wheelchairAccessibleRestroom?: boolean;
  wheelchairAccessibleSeating?: boolean;
}

export interface CommunityReportSummary {
  reported_tier: AccessibilityTier;
  ramp_slope_ok?: boolean | null;
  door_width_ok?: boolean | null;
}

export interface AccessibilityClassification {
  tier: AccessibilityTier;
  confidence: number;
  source: 'google' | 'community' | 'hybrid' | 'unverified';
}

export type PlaceCategory =
  | 'health'
  | 'dining'
  | 'services'
  | 'shopping'
  | 'parks'
  | 'education'
  | 'general';

export type AccessibilityFeature = 'ramp' | 'restroom' | 'parking' | 'kids';

const GOOGLE_INCLUDED_TYPES_MAP: Record<PlaceCategory, string[]> = {
  health: ['hospital', 'pharmacy', 'doctor'],
  dining: ['restaurant', 'cafe'],
  services: ['bank', 'post_office', 'local_government_office'],
  shopping: ['shopping_mall', 'supermarket'],
  parks: ['park', 'playground', 'tourist_attraction'],
  education: ['school', 'university', 'library'],
  general: [],
};

export function mapCategoryToGoogleIncludedTypes(
  category?: PlaceCategory | null
): string[] {
  if (!category) return [];
  return GOOGLE_INCLUDED_TYPES_MAP[category] ?? [];
}

const FAMILY_STROLLER_CATEGORIES = new Set<PlaceCategory>([
  'parks',
  'shopping',
  'dining',
  'education',
]);

/**
 * Returns true when a place is explicitly tagged kids_friendly or is a
 * stroller-accessible (ramped) family venue (parks, malls, dining, education).
 */
export function isKidFriendlyPlace(place: {
  kids_friendly?: boolean;
  kid_friendly?: boolean;
  has_ramp?: boolean;
  category?: PlaceCategory;
}): boolean {
  if (place.kids_friendly || place.kid_friendly) return true;
  if (place.has_ramp && place.category && FAMILY_STROLLER_CATEGORIES.has(place.category)) {
    return true;
  }
  return false;
}

export function filterPlacesByFeatures<
  T extends {
    has_ramp: boolean;
    has_restroom: boolean;
    has_parking: boolean;
    kids_friendly: boolean;
    category?: PlaceCategory;
  },
>(places: T[], features: AccessibilityFeature[]): T[] {
  if (features.length === 0) return places;
  return places.filter((p) => {
    if (features.includes('ramp') && !p.has_ramp) return false;
    if (features.includes('restroom') && !p.has_restroom) return false;
    if (features.includes('parking') && !p.has_parking) return false;
    if (features.includes('kids') && !isKidFriendlyPlace(p)) return false;
    return true;
  });
}

export interface UnifiedNearbyPlace {
  id: string;
  google_place_id: string;
  name_ar: string;
  formatted_address?: string;
  lat: number;
  lng: number;
  distance_m: number;
  accessibility_tier: AccessibilityTier;
  confidence: number;
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  kids_friendly: boolean;
  reports_count: number;
  data_source: 'google_places_new' | 'supabase_seed';
  category?: PlaceCategory;
}

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  accessibilityOptions?: GoogleAccessibilityOptions;
  types?: string[];
}

export function mapGoogleTypesToCategory(
  types: string[] = [],
  nameAr = ''
): PlaceCategory {
  for (const [cat, googleTypes] of Object.entries(GOOGLE_INCLUDED_TYPES_MAP)) {
    if (types.some((t) => googleTypes.includes(t))) {
      return cat as PlaceCategory;
    }
  }
  const n = nameAr.toLowerCase();
  if (/مستشفى|عيادة|صيدلية|مركز طبي/.test(n)) return 'health';
  if (/مطعم|كافيه|مقهى|فندق/.test(n)) return 'dining';
  if (/بنك|بريد|مصلحة|حكوم|خدم/.test(n)) return 'services';
  if (/مول|سوبرماركت|متجر|سوق/.test(n)) return 'shopping';
  if (/حديقة|منتزه|نادي|مكتبة|متحف|كورنيش/.test(n)) return 'parks';
  if (/جامعة|مدرسة|كلية|معهد|أكاديمية/.test(n)) return 'education';
  return 'general';
}

const TIER_LABELS_AR: Record<AccessibilityTier, string> = {
  accessible: 'مهيأ بالكامل',
  partial: 'مهيأ جزئياً',
  not_accessible: 'غير مهيأ',
};

export function getAccessibilityTierLabelAr(tier: AccessibilityTier): string {
  return TIER_LABELS_AR[tier];
}

/**
 * Computes great-circle distance between two WGS84 coordinates in meters.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Classifies a place into 'accessible' | 'partial' | 'not_accessible' with a 0..1 confidence score
 * by combining Google Places accessibilityOptions and community reports.
 */
export function classifyPlaceAccessibility(
  googleOptions?: GoogleAccessibilityOptions | null,
  communityReports: CommunityReportSummary[] = []
): AccessibilityClassification {
  const totalReports = communityReports.length;

  if (totalReports > 0) {
    const counts: Record<AccessibilityTier, number> = {
      accessible: 0,
      partial: 0,
      not_accessible: 0,
    };

    for (const report of communityReports) {
      counts[report.reported_tier] += 1;
    }

    const accessibleRatio = counts.accessible / totalReports;
    const notAccessibleRatio = counts.not_accessible / totalReports;

    // Confirmed negative consensus overrides optimistic Google metadata
    if (notAccessibleRatio >= 0.6 && (totalReports >= 2 || counts.not_accessible === totalReports)) {
      return {
        tier: 'not_accessible',
        confidence: Number(Math.min(0.95, 0.7 + totalReports * 0.05).toFixed(2)),
        source: googleOptions ? 'hybrid' : 'community',
      };
    }

    // Verified positive consensus (>= 2/3 accessible reports)
    if (accessibleRatio >= 0.66 && (totalReports >= 2 || googleOptions?.wheelchairAccessibleEntrance !== false)) {
      return {
        tier: 'accessible',
        confidence: Number(Math.min(0.98, 0.75 + totalReports * 0.05).toFixed(2)),
        source: googleOptions ? 'hybrid' : 'community',
      };
    }

    // Mixed or explicitly partial reports
    if (counts.partial > 0 || (counts.accessible > 0 && counts.not_accessible > 0)) {
      return {
        tier: 'partial',
        confidence: Number(Math.min(0.9, 0.6 + totalReports * 0.05).toFixed(2)),
        source: googleOptions ? 'hybrid' : 'community',
      };
    }
  }

  if (googleOptions) {
    const {
      wheelchairAccessibleEntrance,
      wheelchairAccessibleRestroom,
      wheelchairAccessibleParking,
    } = googleOptions;

    if (wheelchairAccessibleEntrance === false) {
      return { tier: 'not_accessible', confidence: 0.85, source: 'google' };
    }

    if (
      wheelchairAccessibleEntrance === true &&
      (wheelchairAccessibleRestroom === true || wheelchairAccessibleParking === true)
    ) {
      return { tier: 'accessible', confidence: 0.9, source: 'google' };
    }

    if (wheelchairAccessibleEntrance === true) {
      return { tier: 'partial', confidence: 0.75, source: 'google' };
    }
  }

  return { tier: 'partial', confidence: 0.25, source: 'unverified' };
}

async function fetchCommunityReportsByPlaceIds(
  googlePlaceIds: string[]
): Promise<Map<string, CommunityReportSummary[]>> {
  const reportMap = new Map<string, CommunityReportSummary[]>();
  if (
    googlePlaceIds.length === 0 ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return reportMap;
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data: matchedPlaces } = await supabase
      .from('places')
      .select('id, google_place_id')
      .in('google_place_id', googlePlaceIds);

    if (!matchedPlaces || matchedPlaces.length === 0) {
      return reportMap;
    }

    const idToGoogleId = new Map(
      matchedPlaces.map((p) => [p.id, p.google_place_id])
    );
    const placeIds = matchedPlaces.map((p) => p.id);

    const { data: reports } = await supabase
      .from('accessibility_reports')
      .select('place_id, reported_tier, ramp_slope_ok, door_width_ok')
      .in('place_id', placeIds);

    for (const report of reports ?? []) {
      const gId = idToGoogleId.get(report.place_id);
      if (!gId) continue;
      const list = reportMap.get(gId) ?? [];
      list.push({
        reported_tier: report.reported_tier,
        ramp_slope_ok: report.ramp_slope_ok,
        door_width_ok: report.door_width_ok,
      });
      reportMap.set(gId, list);
    }
  } catch (error) {
    console.warn('[places-service] Could not merge community reports:', error);
  }

  return reportMap;
}

export async function fetchFallbackSeededPlaces(
  lat: number,
  lng: number,
  radius: number,
  status?: AccessibilityTier
): Promise<UnifiedNearbyPlace[]> {
  let supabaseRows: UnifiedNearbyPlace[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = getSupabaseServerClient();
      const { data, error } = await supabase.rpc('find_nearby_places', {
        p_lat: lat,
        p_lng: lng,
        p_radius_m: radius,
        p_tier: status ?? null,
        p_category: null,
        p_require_ramp: false,
        p_require_restroom: false,
        p_require_parking: false,
        p_kids_friendly: false,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        supabaseRows = data.map((row) => ({
          id: row.id,
          google_place_id: row.google_place_id,
          name_ar: row.name_ar,
          lat: row.lat,
          lng: row.lng,
          distance_m: Math.round(row.distance_m),
          accessibility_tier: row.accessibility_tier,
          confidence: 0.85,
          has_ramp: row.has_ramp,
          has_restroom: row.has_restroom,
          has_parking: row.accessibility_tier === 'accessible',
          kids_friendly: row.kids_friendly,
          reports_count: 0,
          data_source: 'supabase_seed' as const,
          category: mapGoogleTypesToCategory([], row.name_ar),
        }));
      }
    } catch (err) {
      console.warn('[places-service] Supabase RPC fallback failed, using JSON dataset:', err);
    }
  }

  // Always merge with verified OpenStreetMap Alexandria dataset (461 real places)
  // loaded lazily so partial Supabase seeds never hide green 'accessible' places.
  const { default: alexandriaPlacesJson } = await import('@/data/alexandria-places.json');
  const allJsonPlaces: UnifiedNearbyPlace[] = (alexandriaPlacesJson as Array<{
    id: string;
    google_place_id: string;
    name_ar: string;
    lat: number;
    lng: number;
    accessibility_tier: AccessibilityTier;
    has_ramp: boolean;
    has_restroom: boolean;
    has_parking: boolean;
    kids_friendly: boolean;
    formatted_address?: string;
  }>).map((p) => ({
    ...p,
    distance_m: haversineDistanceMeters(lat, lng, p.lat, p.lng),
    confidence: 0.8,
    reports_count: 0,
    data_source: 'supabase_seed' as const,
    category: mapGoogleTypesToCategory([], p.name_ar),
  }));

  const seenKeys = new Set<string>();
  const merged: UnifiedNearbyPlace[] = [];

  for (const row of supabaseRows) {
    seenKeys.add(row.google_place_id || row.name_ar);
    merged.push(row);
  }
  for (const item of allJsonPlaces) {
    const key = item.google_place_id || item.name_ar;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push(item);
    }
  }

  const tierFiltered = status
    ? merged.filter((p) => p.accessibility_tier === status)
    : merged;

  const inRadius = tierFiltered
    .filter((p) => p.distance_m <= radius)
    .sort((a, b) => a.distance_m - b.distance_m);

  // Auto-expand radius up to 15km when local results are sparse (< 20)
  // or when no green 'accessible' places appear in a small local radius.
  const hasAccessible = inRadius.some((p) => p.accessibility_tier === 'accessible');
  if (inRadius.length < 20 || (!status && !hasAccessible)) {
    const expandedRadius = Math.max(radius, 15000);
    return tierFiltered
      .filter((p) => p.distance_m <= expandedRadius)
      .sort((a, b) => a.distance_m - b.distance_m);
  }

  return inRadius;
}

/**
 * Fetches nearby places from Google Places API (New) merged with Supabase community reports,
 * or falls back to seeded Supabase PostGIS places when GOOGLE_PLACES_SERVER_KEY is absent.
 */
export async function searchNearbyPlacesWithAccessibility(params: {
  lat: number;
  lng: number;
  radius: number;
  status?: AccessibilityTier;
  category?: PlaceCategory;
}): Promise<{ places: UnifiedNearbyPlace[]; source: 'google_places_new' | 'supabase_seed' }> {
  const { lat, lng, radius, status, category } = params;
  const apiKey = process.env.GOOGLE_PLACES_SERVER_KEY?.trim();

  if (!apiKey) {
    const fallbackPlaces = await fetchFallbackSeededPlaces(lat, lng, radius, status);
    const filteredFallback = category
      ? fallbackPlaces.filter((p) => p.category === category)
      : fallbackPlaces;
    return { places: filteredFallback, source: 'supabase_seed' };
  }

  const includedTypes = mapCategoryToGoogleIncludedTypes(category);

  const response = await fetch(GOOGLE_PLACES_NEARBY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': GOOGLE_PLACES_FIELD_MASK,
    },
    body: JSON.stringify({
      languageCode: 'ar',
      maxResultCount: 20,
      ...(includedTypes.length > 0 ? { includedTypes } : {}),
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius,
        },
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.warn(
      `[places-service] Google Places API error (${response.status}), falling back to Supabase:`,
      errText
    );
    const fallbackPlaces = await fetchFallbackSeededPlaces(lat, lng, radius, status);
    return { places: fallbackPlaces, source: 'supabase_seed' };
  }

  const json = (await response.json()) as { places?: GooglePlaceItem[] };
  const rawPlaces = json.places ?? [];
  const googleIds = rawPlaces
    .map((p) => p.id)
    .filter((id): id is string => Boolean(id));

  const reportsByGoogleId = await fetchCommunityReportsByPlaceIds(googleIds);

  const unified: UnifiedNearbyPlace[] = rawPlaces
    .filter((p) => p.id && p.location?.latitude !== undefined && p.location?.longitude !== undefined)
    .map((p) => {
      const gId = p.id as string;
      const pLat = p.location!.latitude as number;
      const pLng = p.location!.longitude as number;
      const reports = reportsByGoogleId.get(gId) ?? [];
      const classification = classifyPlaceAccessibility(p.accessibilityOptions, reports);

      return {
        id: gId,
        google_place_id: gId,
        name_ar: p.displayName?.text ?? 'مكان بدون اسم',
        formatted_address: p.formattedAddress,
        lat: pLat,
        lng: pLng,
        distance_m: haversineDistanceMeters(lat, lng, pLat, pLng),
        accessibility_tier: classification.tier,
        confidence: classification.confidence,
        has_ramp: p.accessibilityOptions?.wheelchairAccessibleEntrance ?? false,
        has_restroom: p.accessibilityOptions?.wheelchairAccessibleRestroom ?? false,
        has_parking: p.accessibilityOptions?.wheelchairAccessibleParking ?? false,
        kids_friendly: classification.tier === 'accessible',
        reports_count: reports.length,
        data_source: 'google_places_new' as const,
        category: mapGoogleTypesToCategory(p.types, p.displayName?.text),
      };
    })
    .filter(
      (place) =>
        (!status || place.accessibility_tier === status) &&
        (!category || place.category === category || includedTypes.length > 0)
    )
    .sort((a, b) => a.distance_m - b.distance_m);

  return { places: unified, source: 'google_places_new' };
}
