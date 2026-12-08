import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { haversineMeters } from '../src/lib/geo-utils';

interface RawPlace {
  id: string;
  google_place_id: string;
  name_ar: string;
  formatted_address?: string;
  lat: number;
  lng: number;
  accessibility_tier: 'accessible' | 'partial' | 'not_accessible';
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  kids_friendly: boolean;
}

const ALEXANDRIA_DISTRICTS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'محطة الرمل، وسط الإسكندرية', lat: 31.2009, lng: 29.9016 },
  { name: 'المنشية، وسط الإسكندرية', lat: 31.1982, lng: 29.8932 },
  { name: 'الشاطبي، الإسكندرية', lat: 31.2094, lng: 29.9144 },
  { name: 'الأزاريطة، الإسكندرية', lat: 31.2045, lng: 29.9078 },
  { name: 'كامب شيزار، الإسكندرية', lat: 31.2131, lng: 29.9235 },
  { name: 'سبورتنج، الإسكندرية', lat: 31.2165, lng: 29.9332 },
  { name: 'سيدي جابر، الإسكندرية', lat: 31.2196, lng: 29.9426 },
  { name: 'سموحة، شرق الإسكندرية', lat: 31.2102, lng: 29.9482 },
  { name: 'محرم بك، الإسكندرية', lat: 31.1912, lng: 29.9175 },
  { name: 'كرموز، غرب الإسكندرية', lat: 31.1828, lng: 29.8981 },
  { name: 'الورديان، غرب الإسكندرية', lat: 31.1711, lng: 29.8754 },
  { name: 'القباري، غرب الإسكندرية', lat: 31.1846, lng: 29.8825 },
  { name: 'العجمي، غرب الإسكندرية', lat: 31.1242, lng: 29.7865 },
  { name: 'رشدي، الإسكندرية', lat: 31.2261, lng: 29.9518 },
  { name: 'ستانلي، الإسكندرية', lat: 31.2336, lng: 29.9502 },
  { name: 'جليم، الإسكندرية', lat: 31.2392, lng: 29.9588 },
  { name: 'سان ستيفانو، الإسكندرية', lat: 31.2451, lng: 29.9672 },
  { name: 'لوران، الإسكندرية', lat: 31.2472, lng: 29.9741 },
  { name: 'سيدي بشر، شرق الإسكندرية', lat: 31.2625, lng: 29.9922 },
  { name: 'ميامي، شرق الإسكندرية', lat: 31.2695, lng: 30.0021 },
  { name: 'المندرة، شرق الإسكندرية', lat: 31.2818, lng: 30.0175 },
  { name: 'المنتزه، شرق الإسكندرية', lat: 31.2885, lng: 30.0245 },
];

function resolveDistrictAddress(lat: number, lng: number): string {
  let best = ALEXANDRIA_DISTRICTS[0];
  let bestDist = Infinity;
  for (const d of ALEXANDRIA_DISTRICTS) {
    const dist = haversineMeters(lat, lng, d.lat, d.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best.name;
}

async function main() {
  const jsonPath = path.resolve(process.cwd(), 'src/data/alexandria-places.json');
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as RawPlace[];

  let enrichedCount = 0;
  const enriched = raw.map((p) => {
    const addr = (p.formatted_address ?? '').trim();
    if (!addr || addr === 'الإسكندرية، مصر') {
      enrichedCount += 1;
      return { ...p, formatted_address: resolveDistrictAddress(p.lat, p.lng) };
    }
    return p;
  });

  if (enrichedCount > 0) {
    fs.writeFileSync(jsonPath, JSON.stringify(enriched, null, 2) + '\n', 'utf-8');
    console.log(`Enriched ${enrichedCount} places in alexandria-places.json with Alexandria districts.`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const batchSize = 100;
  let upserted = 0;
  for (let i = 0; i < enriched.length; i += batchSize) {
    const batch = enriched.slice(i, i + batchSize).map((p) => ({
      external_osm_id: p.id,
      google_place_id: p.google_place_id || p.id,
      name_ar: p.name_ar,
      formatted_address: p.formatted_address ?? resolveDistrictAddress(p.lat, p.lng),
      location: `SRID=4326;POINT(${p.lng} ${p.lat})`,
      accessibility_tier: p.accessibility_tier,
      has_ramp: p.has_ramp,
      has_restroom: p.has_restroom,
      has_parking: p.has_parking,
      kids_friendly: p.kids_friendly,
      last_verified_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from('places')
      .upsert(batch, { onConflict: 'google_place_id' });

    if (error) {
      console.error(`Batch ${i} upsert failed:`, error.message);
      process.exit(1);
    }
    upserted += batch.length;
  }

  console.log(`Successfully upserted ${upserted} Alexandria places into public.places.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
