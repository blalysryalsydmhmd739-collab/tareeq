-- Diagnostic script for النزهة and orphaned stops

-- 1. Find النزهة stop(s)
SELECT 
  id, 
  name_ar, 
  name_en, 
  tier, 
  coordinates, 
  is_wheelchair_accessible
FROM transit_stops
WHERE name_ar LIKE '%النزهة%'
ORDER BY name_ar;

-- 2. Count routes connected to النزهة
SELECT 
  ts.id as stop_id,
  ts.name_ar,
  COUNT(DISTINCT tr.id) as route_count
FROM transit_stops ts
LEFT JOIN transit_routes tr ON (
  tr.stops @> ARRAY[ts.id] OR
  tr.reverse_stops @> ARRAY[ts.id]
)
WHERE ts.name_ar LIKE '%النزهة%'
GROUP BY ts.id, ts.name_ar;

-- 3. Find ALL orphaned stops (degree = 0)
WITH stop_degrees AS (
  SELECT 
    ts.id,
    ts.name_ar,
    ts.name_en,
    ts.tier,
    COUNT(DISTINCT tr.id) as degree
  FROM transit_stops ts
  LEFT JOIN transit_routes tr ON (
    tr.stops @> ARRAY[ts.id] OR
    tr.reverse_stops @> ARRAY[ts.id]
  )
  WHERE ts.city = 'Alexandria'
  GROUP BY ts.id, ts.name_ar, ts.name_en, ts.tier
)
SELECT *
FROM stop_degrees
WHERE degree = 0
ORDER BY tier, name_ar;

-- 4. Count total orphaned stops by tier
WITH stop_degrees AS (
  SELECT 
    ts.id,
    ts.tier,
    COUNT(DISTINCT tr.id) as degree
  FROM transit_stops ts
  LEFT JOIN transit_routes tr ON (
    tr.stops @> ARRAY[ts.id] OR
    tr.reverse_stops @> ARRAY[ts.id]
  )
  WHERE ts.city = 'Alexandria'
  GROUP BY ts.id, ts.tier
)
SELECT 
  tier,
  COUNT(*) as orphaned_count
FROM stop_degrees
WHERE degree = 0
GROUP BY tier
ORDER BY tier;
