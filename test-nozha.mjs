// Quick test: load live network and check النزهة
const response = await fetch('http://localhost:3000/api/v1/transit/network');
const data = await response.json();

console.log('=== STOPS containing "نزه" ===');
const nozhaStops = data.stops.filter(s => s.name_ar.includes('نزه'));
console.log(JSON.stringify(nozhaStops, null, 2));

console.log('\n=== LINES containing "نزه" ===');
const nozhaLines = data.lines.filter(l => 
  l.routeNumber.includes('نزه') || 
  l.lineName.includes('نزه') ||
  l.waypoints.some(w => w.includes('نزه'))
);
console.log(JSON.stringify(nozhaLines, null, 2));

console.log('\n=== ALL LINE WAYPOINTS (first 5 lines) ===');
data.lines.slice(0, 5).forEach(line => {
  console.log(`${line.routeNumber}: ${line.waypoints.join(' → ')}`);
});
