-- Week 2: PostGIS Spatial RPC Functions for طريق (Tareeq)

-- 1. Find nearby accessible/partial/not_accessible places within p_radius_m
CREATE OR REPLACE FUNCTION public.find_nearby_places(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_tier TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  google_place_id TEXT,
  name_ar TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  accessibility_tier public.accessibility_tier,
  has_ramp BOOLEAN,
  has_restroom BOOLEAN,
  kids_friendly BOOLEAN,
  last_synced_at TIMESTAMPTZ,
  distance_m DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  SELECT
    p.id,
    p.google_place_id,
    p.name_ar,
    ST_Y(p.location::geometry) AS lat,
    ST_X(p.location::geometry) AS lng,
    p.accessibility_tier,
    p.has_ramp,
    p.has_restroom,
    p.kids_friendly,
    p.last_synced_at,
    ST_Distance(
      p.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
    ) AS distance_m
  FROM public.places p
  WHERE ST_DWithin(
    p.location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_m
  )
    AND (p_tier IS NULL OR p.accessibility_tier::text = p_tier)
  ORDER BY distance_m ASC;
$$;

-- 2. Find nearby accessible parking lots filtered by minimum vehicle height clearance
CREATE OR REPLACE FUNCTION public.find_nearby_parking(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_min_height_cm INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  name_ar TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  total_accessible_spots INTEGER,
  available_spots_est INTEGER,
  max_height_cm INTEGER,
  is_covered BOOLEAN,
  distance_to_main_hub_m INTEGER,
  distance_m DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  SELECT
    pk.id,
    pk.name_ar,
    ST_Y(pk.location::geometry) AS lat,
    ST_X(pk.location::geometry) AS lng,
    pk.total_accessible_spots,
    pk.available_spots_est,
    pk.max_height_cm,
    pk.is_covered,
    pk.distance_to_main_hub_m,
    ST_Distance(
      pk.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
    ) AS distance_m
  FROM public.parking_lots pk
  WHERE ST_DWithin(
    pk.location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_m
  )
    AND (
      p_min_height_cm <= 0
      OR (pk.max_height_cm IS NOT NULL AND pk.max_height_cm >= p_min_height_cm)
    )
  ORDER BY distance_m ASC;
$$;
