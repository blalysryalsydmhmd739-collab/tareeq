export type TransitMode =
  | 'bus'
  | 'tram'
  | 'metro'
  | 'train'
  | 'microbus'
  | 'minibus';

export type TransitZone = 'west' | 'central' | 'east';

export type TransitTier = 1 | 2 | 3;

export interface NetworkStop {
  id: string;
  name_ar: string;
  stop_type: TransitMode;
  line_name_ar: string;
  lat: number;
  lng: number;
  is_wheelchair_accessible: boolean;
  has_visual_displays: boolean;
  has_audio_announcements: boolean;
  is_quiet_friendly: boolean;
  /** Optional semantic-zoom tier from the database; falls back to name mapping. */
  tier?: TransitTier;
  /** Optional Tier 1/2 hub that owns this Tier 3 feeder stop. */
  parent_hub_id?: string | null;
}

export interface NetworkLine {
  id: string;
  routeNumber: string;
  mode: TransitMode;
  lineName: string;
  waypoints: string[];
  frequencyMinutes: number;
  estimatedFareEgp: number;
  isWheelchairAccessible: boolean;
  isLowFloor: boolean;
}

export interface TransitNetworkResponse {
  stops: NetworkStop[];
  lines: NetworkLine[];
  source: 'supabase' | 'fallback';
}

export interface GraphLineSummary {
  id: string;
  routeNumber: string;
  lineName: string;
  mode: TransitMode;
  fareEgp: number;
  frequencyMinutes: number;
  isWheelchairAccessible: boolean;
}

export interface GraphNode {
  id: string;
  name: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  hubDegree: number;
  radius: number;
  isWheelchairAccessible: boolean;
  hasVisualDisplays: boolean;
  hasAudioAnnouncements: boolean;
  isQuietFriendly: boolean;
  lines: GraphLineSummary[];
  zone: TransitZone;
  labelX: number;
  labelY: number;
  labelWidth: number;
  labelHeight: number;
  /** Semantic-zoom level: 1 = mega-hub, 2 = district, 3 = feeder. */
  tier: TransitTier;
  /** Tier 1/2 parent hub for a Tier 3 feeder stop. */
  parentHubId: string | null;
  /** Number of hidden Tier 3 feeder stops attached to this hub. */
  hiddenChildCount: number;
}

export interface GraphEdge {
  id: string;
  lineId: string;
  routeNumber: string;
  lineName: string;
  mode: TransitMode;
  sourceId: string;
  targetId: string;
  pathD: string;
  fareEgp: number;
  frequencyMinutes: number;
  isWheelchairAccessible: boolean;
  /**
   * Level-of-detail tier for semantic zoom. A Level 1 edge is a backbone edge
   * between Tier 1 hubs, Level 2 connects Tier 1/2 stops, and Level 3 is the
   * full detailed edge set.
   */
  lodTier?: TransitTier;
  /** True for virtual walk/taxi bridges between nearby stops. */
  isBridge?: boolean;
  /** Kind of virtual bridge, when isBridge is true. */
  bridgeMode?: 'walk' | 'taxi-feeder';
  /** Straight-line bridge distance in meters. */
  bridgeDistanceMeters?: number;
  /** Estimated travel time for virtual bridge edges, in minutes. */
  estimatedMinutes?: number;
}

export interface ShortestPathResult {
  nodeIds: string[];
  edgeIds: string[];
  totalStops: number;
  transferHubs: string[];
  estimatedFareEgp: number;
  linesUsed: string[];
}

export const CANVAS_WIDTH = 2200;
export const CANVAS_HEIGHT = 1250;

export const MODE_COLORS: Record<TransitMode, string> = {
  tram: '#D97706',
  bus: '#059669',
  minibus: '#2563EB',
  microbus: '#E11D48',
  metro: '#7C3AED',
  train: '#0F766E',
};

export const MODE_HIGH_CONTRAST_COLORS: Record<TransitMode, string> = {
  tram: '#FBBF24',
  bus: '#34D399',
  minibus: '#60A5FA',
  microbus: '#FB7185',
  metro: '#C4B5FD',
  train: '#5EEAD4',
};

export const MODE_LABELS_AR: Record<TransitMode, string> = {
  tram: 'ترام',
  bus: 'أتوبيس',
  minibus: 'ميني باص',
  microbus: 'مشروع / ميكروباص',
  metro: 'مترو',
  train: 'قطار',
};

export const ZONE_LABELS_AR: Record<TransitZone, string> = {
  west: 'غرب الإسكندرية',
  central: 'وسط الإسكندرية',
  east: 'شرق الإسكندرية',
};
