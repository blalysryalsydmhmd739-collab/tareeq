/**
 * Pure place classification, filtering, and sorting helpers.
 *
 * This module intentionally has no server-side fetching, Supabase, or Google
 * Places dependencies so UI code and tests can import filtering logic without
 * pulling the data-access layer into their bundle.
 */

import type { AccessibilityTier } from '@/types/database';

export type PlaceCategory =
  | 'health'
  | 'dining'
  | 'services'
  | 'shopping'
  | 'parks'
  | 'education'
  | 'general';

export type AccessibilityFeature = 'ramp' | 'restroom' | 'parking' | 'kids';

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

/**
 * Quiet-friendly venues are sensory-quiet, family venues, or categories and
 * names that imply a calm environment.
 */
export function isQuietFriendlyPlace(place: {
  name_ar: string;
  is_sensory_quiet?: boolean;
  category?: PlaceCategory;
  kids_friendly?: boolean;
  kid_friendly?: boolean;
  has_ramp?: boolean;
}): boolean {
  if (place.is_sensory_quiet) return true;
  if (place.category === 'parks' || place.category === 'education') return true;
  if (/مكتبة|حديقة|متحف|منتزه|هادئ|مسجد|كنيسة/.test(place.name_ar)) return true;
  return isKidFriendlyPlace(place);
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
