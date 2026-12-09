import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';
import type {
  NetworkLine,
  NetworkStop,
  TransitMode,
  TransitNetworkResponse,
} from '@/lib/transit/types';

const ALEXANDRIA_CENTER = { lat: 31.2, lng: 29.92 };
const ALEXANDRIA_RADIUS_M = 60_000;
const MAX_STOPS_LIMIT = 100;
const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
};

function toMode(value: unknown): TransitMode {
  return (
    ['bus', 'tram', 'metro', 'train', 'microbus', 'minibus'].includes(String(value))
      ? String(value)
      : 'bus'
  ) as TransitMode;
}

function toTier(value: unknown): 1 | 2 | 3 | undefined {
  const tier = Number(value);
  return tier === 1 || tier === 2 || tier === 3 ? (tier as 1 | 2 | 3) : undefined;
}

async function loadLiveNetwork(): Promise<{ stops: NetworkStop[]; lines: NetworkLine[] } | null> {
  try {
    const supabase = getSupabaseServerClient();
    const [stopsResult, linesResult] = await Promise.all([
      supabase.rpc('find_nearby_transit_stops', {
        p_lat: ALEXANDRIA_CENTER.lat,
        p_lng: ALEXANDRIA_CENTER.lng,
        p_radius_m: ALEXANDRIA_RADIUS_M,
        p_wheelchair_only: false,
        p_limit: MAX_STOPS_LIMIT,
      }),
      supabase
        .from('transit_lines')
        .select(
          'id, route_number, mode, line_name_ar, waypoints_ar, frequency_minutes, estimated_fare_egp, is_wheelchair_accessible, is_low_floor'
        )
        .limit(100),
    ]);

    if (stopsResult.error || linesResult.error) return null;
    if (!Array.isArray(stopsResult.data) || stopsResult.data.length === 0) return null;
    if (!Array.isArray(linesResult.data) || linesResult.data.length === 0) return null;

    const stops: NetworkStop[] = stopsResult.data.map((stop) => ({
      id: String(stop.id),
      name_ar: String(stop.name_ar),
      stop_type: toMode(stop.stop_type),
      line_name_ar: String(stop.line_name_ar ?? ''),
      lat: Number(stop.lat),
      lng: Number(stop.lng),
      is_wheelchair_accessible: Boolean(stop.is_wheelchair_accessible),
      has_visual_displays: Boolean(stop.has_visual_displays),
      has_audio_announcements: Boolean(stop.has_audio_announcements),
      is_quiet_friendly: Boolean(stop.is_quiet_friendly),
      tier: toTier(stop.tier),
      parent_hub_id:
        typeof stop.parent_hub_id === 'string' ? stop.parent_hub_id : null,
    }));

    const lines: NetworkLine[] = linesResult.data.map((line) => ({
      id: String(line.id),
      routeNumber: String(line.route_number ?? ''),
      mode: toMode(line.mode),
      lineName: String(line.line_name_ar ?? ''),
      waypoints: Array.isArray(line.waypoints_ar) ? line.waypoints_ar.map(String) : [],
      frequencyMinutes: Number(line.frequency_minutes ?? 15),
      estimatedFareEgp: Number(line.estimated_fare_egp ?? 5),
      isWheelchairAccessible: Boolean(line.is_wheelchair_accessible),
      isLowFloor: Boolean(line.is_low_floor),
    }));

    return { stops, lines };
  } catch {
    return null;
  }
}

export async function GET() {
  const live = await loadLiveNetwork();
  if (live) {
    return NextResponse.json(
      { ...live, source: 'supabase' } satisfies TransitNetworkResponse,
      { headers: CACHE_HEADERS }
    );
  }

  // Load the static dataset only when the live database is unreachable (Section 7.7).
  const { FALLBACK_STOPS, FALLBACK_LINES } = await import(
    '@/lib/transit/fallback-network'
  );
  const stops: NetworkStop[] = FALLBACK_STOPS.map((stop) => ({
    id: stop.id,
    name_ar: stop.name_ar,
    stop_type: toMode(stop.stop_type),
    line_name_ar: stop.line_name_ar,
    lat: stop.lat,
    lng: stop.lng,
    is_wheelchair_accessible: stop.is_wheelchair_accessible,
    has_visual_displays: stop.has_visual_displays,
    has_audio_announcements: stop.has_audio_announcements,
    is_quiet_friendly: stop.is_quiet_friendly,
    tier: stop.tier,
    parent_hub_id: stop.parent_hub_id,
  }));

  const lines: NetworkLine[] = FALLBACK_LINES.map((line, index) => ({
    id: `fallback-line-${index}-${line.routeNumber}`,
    routeNumber: line.routeNumber,
    mode: toMode(line.mode),
    lineName: line.lineName,
    waypoints: line.waypoints,
    frequencyMinutes: line.frequencyMinutes,
    estimatedFareEgp: line.estimatedFareEgp,
    isWheelchairAccessible: line.isWheelchairAccessible,
    isLowFloor: line.isLowFloor,
  }));

  return NextResponse.json(
    { stops, lines, source: 'fallback' } satisfies TransitNetworkResponse,
    { headers: CACHE_HEADERS }
  );
}
