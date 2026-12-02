import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { isOffshoreAlexandria } from '../src/lib/geo-bounds';

type StopType = 'tram' | 'bus' | 'microbus';

interface OverpassElement {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}

interface ParsedStop {
  osm_id: number;
  name_ar: string;
  stop_type: StopType;
  line_name_ar: string;
  lat: number;
  lng: number;
  is_wheelchair_accessible: boolean;
  has_visual_displays: boolean;
  has_audio_announcements: boolean;
  is_quiet_friendly: boolean;
}

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapOverpassElement(el: OverpassElement): ParsedStop | null {
  const tags = el.tags ?? {};
  const nameAr = tags['name:ar']?.trim() || tags['name']?.trim();
  if (!nameAr) return null;
  if (isOffshoreAlexandria(el.lat, el.lon)) return null;

  let stopType: StopType = 'bus';
  let lineNameAr = 'أتوبيس النقل العام';

  if (tags.railway === 'tram_stop') {
    stopType = 'tram';
    lineNameAr = tags.network?.trim() || 'ترام الإسكندرية';
  } else if (
    tags.amenity === 'bus_station' ||
    tags.amenity === 'taxi' ||
    tags.amenity === 'share_taxi'
  ) {
    stopType = 'microbus';
    lineNameAr = tags.operator?.trim() || 'موقف ميكروباص / مشروع';
  } else if (tags.highway === 'bus_stop') {
    stopType = 'bus';
    lineNameAr = tags.route_ref?.trim()
      ? `أتوبيس خط ${tags.route_ref.trim()}`
      : 'أتوبيس النقل العام';
  }

  return {
    osm_id: el.id,
    name_ar: nameAr,
    stop_type: stopType,
    line_name_ar: lineNameAr,
    lat: el.lat,
    lng: el.lon,
    is_wheelchair_accessible: tags.wheelchair === 'yes',
    has_visual_displays: tags.passenger_information_display === 'yes',
    has_audio_announcements: tags['tactile_paving'] === 'yes',
    is_quiet_friendly: stopType === 'tram',
  };
}

async function fetchOverpassBbox(label: string, bbox: string): Promise<OverpassElement[]> {
  const query = `
[out:json][timeout:45];
(
  node["railway"="tram_stop"](${bbox});
  node["highway"="bus_stop"](${bbox});
  node["amenity"~"^(bus_station|taxi|share_taxi)$"](${bbox});
);
out body;
`;
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];
  let lastErr = '';
  for (const base of endpoints) {
    try {
      const url = `${base}?data=${encodeURIComponent(query.trim())}`;
      const res = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(25000),
        headers: {
          Accept: '*/*',
          'User-Agent': 'TareeqAccessibilityApp/1.0',
        },
      });
      if (res.ok) {
        const json = (await res.json()) as { elements?: OverpassElement[] };
        console.log(`Fetched ${(json.elements ?? []).length} raw nodes for ${label} via ${base}`);
        return json.elements ?? [];
      }
      lastErr = `${base}: ${res.status} ${res.statusText}`;
    } catch (err) {
      lastErr = `${base}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  throw new Error(`Overpass API failed for ${label}: ${lastErr}`);
}

function deduplicateNearbyStops(stops: ParsedStop[], radiusM = 30): ParsedStop[] {
  const kept: ParsedStop[] = [];
  for (const candidate of stops) {
    const duplicate = kept.some(
      (existing) =>
        existing.stop_type === candidate.stop_type &&
        haversineMeters(existing.lat, existing.lng, candidate.lat, candidate.lng) <= radiusM
    );
    if (!duplicate) {
      kept.push(candidate);
    }
  }
  return kept;
}

async function main() {
  loadEnvLocal();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  console.log('Querying OpenStreetMap Overpass API for Alexandria & Central Cairo...');
  const alexElements = await fetchOverpassBbox('Alexandria', '31.15,29.85,31.32,30.08');
  const cairoElements = await fetchOverpassBbox('Central Cairo', '29.95,31.18,30.12,31.36');

  const parsed = [...alexElements, ...cairoElements]
    .map(mapOverpassElement)
    .filter((s): s is ParsedStop => s !== null);

  const uniqueStops = deduplicateNearbyStops(parsed, 30);
  console.log(
    `Fetched ${parsed.length} named inland nodes -> ${uniqueStops.length} deduplicated stops (30m).`
  );

  const existingByName = new Map<string, { id: string }>();
  const { data: existingRows, error: fetchErr } = await supabase
    .from('transit_stops')
    .select('id, name_ar');
  if (fetchErr) {
    console.warn('Could not read existing transit_stops:', fetchErr.message);
  }
  for (const row of existingRows ?? []) {
    existingByName.set(row.name_ar, row);
  }

  const toInsert = uniqueStops
    .filter((s) => !existingByName.has(s.name_ar))
    .map((stop) => ({
      name_ar: stop.name_ar,
      stop_type: stop.stop_type,
      line_name_ar: stop.line_name_ar,
      location: `SRID=4326;POINT(${stop.lng} ${stop.lat})`,
      is_wheelchair_accessible: stop.is_wheelchair_accessible,
      has_visual_displays: stop.has_visual_displays,
      has_audio_announcements: stop.has_audio_announcements,
      is_quiet_friendly: stop.is_quiet_friendly,
    }));

  let insertedCount = 0;
  for (let i = 0; i < toInsert.length; i += 50) {
    const batch = toInsert.slice(i, i + 50);
    const { error } = await supabase.from('transit_stops').insert(batch);
    if (error) {
      console.warn(`Batch insert warning (${i}..${i + batch.length}):`, error.message);
    } else {
      insertedCount += batch.length;
    }
  }

  // Print final stop counts by stop_type
  const { data: finalRows } = await supabase.from('transit_stops').select('stop_type');
  const counts: Record<string, number> = {};
  for (const r of finalRows ?? []) {
    counts[r.stop_type] = (counts[r.stop_type] ?? 0) + 1;
  }

  console.log(`Inserted ${insertedCount} new OSM stops into public.transit_stops.`);
  console.log('Current transit_stops counts by stop_type:', counts);
}

main().catch((err) => {
  console.error('OSM Overpass import failed:', err);
  process.exit(1);
});
