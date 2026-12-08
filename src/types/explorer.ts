import type { PlaceCategory } from '@/lib/places-filtering';
import type { AccessibilityTier } from '@/types/database';

export type ExplorerFilter = 'all' | 'accessible' | 'partial' | 'parking' | 'transit';
export type CityKey = 'alexandria';

/**
 * UI-facing place shape used by MapExplorer, its hooks, and list/map cards.
 * Kept outside the MapExplorer component so hooks can depend on it without
 * importing the component module.
 */
export interface ExplorerPlace {
  id: string;
  name_ar: string;
  lat: number;
  lng: number;
  distance_m: number;
  accessibility_tier: AccessibilityTier;
  tier_label_ar: string;
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  has_elevator?: boolean;
  kids_friendly?: boolean;
  kid_friendly?: boolean;
  is_sensory_quiet?: boolean;
  has_sign_language_or_written_support?: boolean;
  has_visual_signage?: boolean;
  last_verified_at?: string | null;
  category?: PlaceCategory;
  formatted_address?: string;
  parkingLot?: ExplorerParking;
}

export interface ExplorerParking {
  id: string;
  name_ar: string;
  lat: number;
  lng: number;
  total_accessible_spots: number;
  available_spots_est: number;
  max_height_cm: number | null;
  is_covered: boolean;
  distance_to_main_hub_m: number | null;
  distance_m: number;
}
