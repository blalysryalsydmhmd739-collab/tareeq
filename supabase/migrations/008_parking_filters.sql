-- Dedicated Accessible Parking Filters for طريق (Tareeq)

CREATE OR REPLACE FUNCTION public.find_nearby_parking(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_min_height_cm INTEGER DEFAULT 0,
  p_only_available BOOLEAN DEFAULT FALSE,
  p_covered_only BOOLEAN DEFAULT FALSE,
  p_max_hub_distance_m INTEGER DEFAULT NULL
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
    AND (NOT p_only_available OR pk.available_spots_est > 0)
    AND (NOT p_covered_only OR pk.is_covered = TRUE)
    AND (
      p_max_hub_distance_m IS NULL
      OR (pk.distance_to_main_hub_m IS NOT NULL AND pk.distance_to_main_hub_m <= p_max_hub_distance_m)
    )
  ORDER BY (pk.available_spots_est > 0) DESC, distance_m ASC;
$$;
