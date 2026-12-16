export type AccessibilityTier = 'accessible' | 'partial' | 'not_accessible';

export type PreferredMode = 'standard' | 'kids' | 'high_contrast';

export type PlaceRow = {
  id: string;
  google_place_id: string;
  name_ar: string;
  /** GeoJSON Point or WKT string returned by PostGIS */
  location: unknown;
  accessibility_tier: AccessibilityTier;
  has_ramp: boolean;
  has_restroom: boolean;
  kids_friendly: boolean;
  has_parking?: boolean;
  last_synced_at: string;
  last_verified_at?: string | null;
  formatted_address?: string | null;
  created_at: string;
};

export type ParkingLotRow = {
  id: string;
  name_ar: string;
  location: unknown;
  total_accessible_spots: number;
  available_spots_est: number;
  max_height_cm: number | null;
  is_covered: boolean;
  distance_to_main_hub_m: number | null;
  created_at: string;
  updated_at: string;
};

export type UserRole = 'user' | 'moderator' | 'admin';

export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type AccessibilityReportRow = {
  id: string;
  place_id: string;
  user_id: string;
  reported_tier: AccessibilityTier;
  ramp_slope_ok: boolean | null;
  door_width_ok: boolean | null;
  notes: string | null;
  photo_url: string | null;
  moderation_status: ModerationStatus;
  reviewed_by: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
  created_at: string;
};

export type PlaceSuggestionRow = {
  id: string;
  user_id: string | null;
  name_ar: string;
  address_ar: string | null;
  category: string | null;
  district: string | null;
  photo_url: string | null;
  lat: number | null;
  lng: number | null;
  accessibility_tier: AccessibilityTier;
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  notes: string | null;
  status: ModerationStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
};

export type ModerationLogRow = {
  id: string;
  moderator_id: string;
  action: 'approve_report' | 'reject_report' | 'approve_suggestion' | 'reject_suggestion' | 'hide_review' | 'verify_place';
  target_type: 'accessibility_report' | 'place_suggestion' | 'place_review' | 'place';
  target_id: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type UserGender = 'male' | 'female' | 'prefer_not_to_say';

export type UserRow = {
  id: string;
  email: string;
  role: UserRole;
  preferred_mode: PreferredMode;
  reduced_motion_pref: boolean;
  preferred_language?: 'ar' | 'en';
  font_scale?: 'normal' | 'large' | 'xlarge';
  accessibility_need?: 'all' | 'wheelchair' | 'visual' | 'hearing' | 'sensory';
  auto_voice_readout?: boolean;
  default_radius_m?: 1000 | 3000 | 5000 | 10000;
  full_name: string | null;
  avatar_url: string | null;
  age: number | null;
  gender: UserGender | null;
  city: string | null;
  default_location: unknown | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type KidsBadgeRow = {
  id: string;
  user_id: string;
  badge_code: string;
  unlocked_at: string;
};

export type TransitLineRow = {
  id: string;
  route_number: string;
  mode: 'bus' | 'tram' | 'metro' | 'microbus' | 'minibus';
  line_name_ar: string;
  waypoints_ar: string[];
  first_departure: string;
  last_departure: string;
  frequency_minutes: number;
  is_wheelchair_accessible: boolean;
  estimated_fare_egp?: number;
  is_low_floor?: boolean;
  created_at: string;
};

export type TransitStopReportRow = {
  id: string;
  stop_id: string;
  user_id: string | null;
  platform_ramp_ok: boolean | null;
  vehicle_low_floor_ok: boolean | null;
  created_at: string;
};

export type TransitStopRow = {
  id: string;
  name_ar: string;
  stop_type: 'bus' | 'tram' | 'metro' | 'train' | 'microbus' | 'minibus';
  line_name_ar: string;
  location: unknown;
  is_wheelchair_accessible: boolean;
  has_visual_displays: boolean;
  has_audio_announcements: boolean;
  is_quiet_friendly: boolean;
  line_ids?: string[];
  tier?: 1 | 2 | 3;
  parent_hub_id?: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      places: {
        Row: PlaceRow;
        Insert: Omit<PlaceRow, 'id' | 'created_at' | 'last_synced_at'> & {
          id?: string;
          created_at?: string;
          last_synced_at?: string;
        };
        Update: Partial<Omit<PlaceRow, 'id'>>;
        Relationships: [];
      };
      parking_lots: {
        Row: ParkingLotRow;
        Insert: Omit<ParkingLotRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<ParkingLotRow, 'id'>>;
        Relationships: [];
      };
      accessibility_reports: {
        Row: AccessibilityReportRow;
        Insert: Omit<
          AccessibilityReportRow,
          'id' | 'created_at' | 'moderation_status' | 'reviewed_by'
        > & {
          id?: string;
          created_at?: string;
          moderation_status?: ModerationStatus;
          reviewed_by?: string | null;
        };
        Update: Partial<Omit<AccessibilityReportRow, 'id'>>;
        Relationships: [];
      };
      place_suggestions: {
        Row: PlaceSuggestionRow;
        Insert: Omit<PlaceSuggestionRow, 'id' | 'created_at' | 'status' | 'reviewed_by' | 'reviewed_at' | 'rejection_reason'> & {
          id?: string;
          created_at?: string;
          status?: ModerationStatus;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          rejection_reason?: string | null;
        };
        Update: Partial<Omit<PlaceSuggestionRow, 'id'>>;
        Relationships: [];
      };
      moderation_logs: {
        Row: ModerationLogRow;
        Insert: Omit<ModerationLogRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<ModerationLogRow, 'id'>>;
        Relationships: [];
      };
      users: {
        Row: UserRow;
        Insert: Omit<UserRow, 'created_at' | 'updated_at'> & {
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<UserRow, 'id'>>;
        Relationships: [];
      };
      kids_badges: {
        Row: KidsBadgeRow;
        Insert: Omit<KidsBadgeRow, 'id' | 'unlocked_at'> & {
          id?: string;
          unlocked_at?: string;
        };
        Update: Partial<Omit<KidsBadgeRow, 'id'>>;
        Relationships: [];
      };
      transit_lines: {
        Row: TransitLineRow;
        Insert: Omit<TransitLineRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<TransitLineRow, 'id'>>;
        Relationships: [];
      };
      transit_stops: {
        Row: TransitStopRow;
        Insert: Omit<TransitStopRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<TransitStopRow, 'id'>>;
        Relationships: [];
      };
      transit_stop_reports: {
        Row: TransitStopReportRow;
        Insert: {
          id?: string;
          stop_id: string;
          user_id?: string | null;
          platform_ramp_ok?: boolean | null;
          vehicle_low_floor_ok?: boolean | null;
          created_at?: string;
        };
        Update: Partial<Omit<TransitStopReportRow, 'id'>>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_reviewer_pending_counts: {
        Args: {
          reviewer_user_id: string;
        };
        Returns: {
          pending_reports: number;
          pending_suggestions: number;
          reviewed_today: number;
          reviewed_total: number;
          verified_places_count: number;
        };
      };
      log_moderation_action: {
        Args: {
          p_moderator_id: string;
          p_action: string;
          p_target_type: string;
          p_target_id: string;
          p_reason?: string | null;
          p_metadata?: Record<string, unknown> | null;
        };
        Returns: string;
      };
      find_nearby_places: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_m: number;
          p_tier?: string | null;
        };
        Returns: {
          id: string;
          google_place_id: string;
          name_ar: string;
          lat: number;
          lng: number;
          accessibility_tier: AccessibilityTier;
          has_ramp: boolean;
          has_restroom: boolean;
          kids_friendly: boolean;
          last_synced_at: string;
          distance_m: number;
        }[];
      };
      find_nearby_parking: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_m: number;
          p_min_height_cm?: number;
        };
        Returns: {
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
        }[];
      };
      find_nearby_transit_stops: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_m?: number;
          p_wheelchair_only?: boolean;
        };
        Returns: {
          id: string;
          name_ar: string;
          stop_type: 'bus' | 'tram' | 'metro' | 'train' | 'microbus' | 'minibus';
          line_name_ar: string;
          lat: number;
          lng: number;
          is_wheelchair_accessible: boolean;
          has_visual_displays: boolean;
          has_audio_announcements: boolean;
          is_quiet_friendly: boolean;
          tier?: 1 | 2 | 3;
          parent_hub_id?: string | null;
          distance_m: number;
        }[];
      };
    };
    Enums: {
      accessibility_tier: AccessibilityTier;
      preferred_mode: PreferredMode;
    };
    CompositeTypes: Record<string, never>;
  };
}
