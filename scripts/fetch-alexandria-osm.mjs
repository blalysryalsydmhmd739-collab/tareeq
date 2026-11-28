import { writeFileSync } from 'node:fs';
import path from 'node:path';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// Alexandria bounding box: south, west, north, east
const QUERY = `
[out:json][timeout:60];
(
  node["name"]["amenity"~"hospital|clinic|pharmacy|school|university|library|restaurant|cafe|place_of_worship|bank|post_office"](31.12,29.82,31.33,30.08);
  node["name"]["shop"~"mall|supermarket|department_store"](31.12,29.82,31.33,30.08);
  node["name"]["tourism"~"museum|attraction|hotel"](31.12,29.82,31.33,30.08);
  node["name"]["leisure"~"park|garden|sports_centre"](31.12,29.82,31.33,30.08);
);
out body 320;
`;

function mapTier(wheelchair) {
  if (wheelchair === 'yes') return 'accessible';
  if (wheelchair === 'no') return 'not_accessible';
  return 'partial';
}

function tierLabelAr(tier) {
  if (tier === 'accessible') return 'مجهز بالكامل';
  if (tier === 'not_accessible') return 'غير مهيأ';
  return 'شبه مجهز';
}

async function main() {
  console.log('Fetching real Alexandria places from OpenStreetMap Overpass API...');
  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'User-Agent': 'TareeqAccessibilityApp/1.0',
    },
    body: `data=${encodeURIComponent(QUERY)}`,
  });

  if (!res.ok) {
    throw new Error(`Overpass API failed with status ${res.status}`);
  }

  const json = await res.json();
  const elements = (json.elements ?? []).filter(
    (el) => el.lat && el.lon && (el.tags?.['name:ar'] || el.tags?.name)
  );

  const unique = [];
  const seen = new Set();

  for (const el of elements) {
    const nameAr = (el.tags['name:ar'] || el.tags.name).trim();
    if (!nameAr || seen.has(nameAr)) continue;
    seen.add(nameAr);

    const tier = mapTier(el.tags.wheelchair);
    const isKidsFriendly =
      el.tags.leisure === 'park' ||
      el.tags.leisure === 'garden' ||
      el.tags.tourism === 'museum' ||
      el.tags.shop === 'mall' ||
      el.tags.amenity === 'library';

    unique.push({
      id: `osm_${el.id}`,
      google_place_id: `osm_${el.id}`,
      name_ar: nameAr,
      lat: Number(el.lat.toFixed(6)),
      lng: Number(el.lon.toFixed(6)),
      accessibility_tier: tier,
      tier_label_ar: tierLabelAr(tier),
      has_ramp: tier === 'accessible' || tier === 'partial',
      has_restroom: tier === 'accessible' || el.tags['toilets:wheelchair'] === 'yes',
      has_parking: tier === 'accessible',
      kids_friendly: Boolean(isKidsFriendly),
      formatted_address: el.tags['addr:street']
        ? `${el.tags['addr:street']}، الإسكندرية`
        : 'الإسكندرية، مصر',
    });

    if (unique.length >= 300) break;
  }

  const outJsonPath = path.resolve('src/data/alexandria-places.json');
  writeFileSync(outJsonPath, JSON.stringify(unique, null, 2), 'utf8');
  console.log(`Saved ${unique.length} real Alexandria places to ${outJsonPath}`);

  const sqlValues = unique
    .map((p) => {
      const escapedName = p.name_ar.replace(/'/g, "''");
      return `('${p.google_place_id}', '${escapedName}', extensions.ST_SetSRID(extensions.ST_MakePoint(${p.lng}, ${p.lat}), 4326)::extensions.geography, '${p.accessibility_tier}', ${p.has_ramp}, ${p.has_restroom}, ${p.kids_friendly})`;
    })
    .join(',\n  ');

  const sqlContent = `-- Real Alexandria Places (${unique.length} places from OpenStreetMap)\nINSERT INTO public.places (google_place_id, name_ar, location, accessibility_tier, has_ramp, has_restroom, kids_friendly)\nVALUES\n  ${sqlValues}\nON CONFLICT (google_place_id) DO NOTHING;\n`;

  const outSqlPath = path.resolve('supabase/seed_alexandria_300.sql');
  writeFileSync(outSqlPath, sqlContent, 'utf8');
  console.log(`Generated SQL seed at ${outSqlPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
