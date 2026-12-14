#!/usr/bin/env node
/**
 * Quick verification that no transit stops are offshore in Alexandria
 * Usage: node scripts/quick-coastal-verify.mjs
 */

const COASTLINE = [
  [29.88, 31.198],
  [29.915, 31.215],
  [29.965, 31.245],
  [30.01, 31.275]
];

function getCoastlineLat(lng) {
  const p = COASTLINE;
  if (lng <= p[0][0]) return p[0][1] + ((lng - p[0][0]) / (p[1][0] - p[0][0])) * (p[1][1] - p[0][1]);
  for (let i = 0; i < p.length - 1; i++) {
    if (lng <= p[i + 1][0]) return p[i][1] + ((lng - p[i][0]) / (p[i + 1][0] - p[i][0])) * (p[i + 1][1] - p[i][1]);
  }
  return p[p.length - 2][1] + ((lng - p[p.length - 2][0]) / (p[p.length - 1][0] - p[p.length - 2][0])) * (p[p.length - 1][1] - p[p.length - 2][1]);
}

// Known Alexandria coastal stops with current coordinates
const knownStops = [
  { name: "رأس التين", lat: 31.187686, lng: 29.8670 },
  { name: "الأنفوشي", lat: 31.193029, lng: 29.8780 },
  { name: "بحري", lat: 31.1950, lng: 29.8820 },
  { name: "محطة الرمل", lat: 31.2008, lng: 29.9001 },
  { name: "الأزاريطة", lat: 31.2040, lng: 29.9063 },
  { name: "الشاطبي", lat: 31.2102, lng: 29.9145 },
  { name: "كامب شيزار", lat: 31.2084, lng: 29.9365 },
  { name: "سيدي جابر", lat: 31.2192, lng: 29.9422 },
  { name: "ستانلي", lat: 31.2340, lng: 29.9495 },
  { name: "جليم", lat: 31.2410, lng: 29.9655 },
  { name: "لوران", lat: 31.2498, lng: 29.9745 },
  { name: "سيدي بشر", lat: 31.2520, lng: 29.9820 },
  { name: "المنتزه", lat: 31.2800, lng: 30.0180 },
  { name: "أبو قير", lat: 31.307133, lng: 30.0642 },
];

console.log('\n' + '='.repeat(60));
console.log('🌊 Quick Coastal Coordinates Verification');
console.log('='.repeat(60) + '\n');

let offshoreCount = 0;
let onLandCount = 0;

knownStops.forEach(stop => {
  const coastLat = getCoastlineLat(stop.lng);
  const isOffshore = stop.lat > (coastLat + 0.001);
  const distanceKm = Math.abs((stop.lat - coastLat) * 111);
  
  if (isOffshore) {
    offshoreCount++;
    console.log(`🌊 OFFSHORE: ${stop.name}`);
    console.log(`   Location: ${stop.lat}, ${stop.lng}`);
    console.log(`   Distance: ${distanceKm.toFixed(2)} km NORTH of coastline (IN SEA)`);
    console.log(`   Fixed: ${(coastLat - 0.004).toFixed(6)}, ${stop.lng}\n`);
  } else {
    onLandCount++;
    console.log(`✅ ON LAND: ${stop.name}`);
    console.log(`   Location: ${stop.lat}, ${stop.lng}`);
    console.log(`   Distance: ${distanceKm.toFixed(2)} km south of coastline\n`);
  }
});

console.log('='.repeat(60));
console.log(`Results: ${onLandCount} on land, ${offshoreCount} offshore`);
console.log('='.repeat(60) + '\n');

if (offshoreCount === 0) {
  console.log('✅ SUCCESS: All checked stops are on land!\n');
  process.exit(0);
} else {
  console.log(`❌ FAILURE: ${offshoreCount} stops are in the sea\n`);
  process.exit(1);
}
