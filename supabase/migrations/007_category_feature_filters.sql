-- Category & Accessibility Feature Filters for طريق (Tareeq)

ALTER TABLE public.places
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('health', 'dining', 'services', 'shopping', 'parks', 'education', 'general')),
  ADD COLUMN IF NOT EXISTS has_parking BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION public.find_nearby_places(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_tier TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_require_ramp BOOLEAN DEFAULT FALSE,
  p_require_restroom BOOLEAN DEFAULT FALSE,
  p_require_parking BOOLEAN DEFAULT FALSE,
  p_kids_friendly BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  google_place_id TEXT,
  name_ar TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  accessibility_tier public.accessibility_tier,
  category TEXT,
  has_ramp BOOLEAN,
  has_restroom BOOLEAN,
  has_parking BOOLEAN,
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
    p.category,
    p.has_ramp,
    p.has_restroom,
    p.has_parking,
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
    AND (p_category IS NULL OR p.category = p_category)
    AND (NOT p_require_ramp OR p.has_ramp = TRUE)
    AND (NOT p_require_restroom OR p.has_restroom = TRUE)
    AND (NOT p_require_parking OR p.has_parking = TRUE)
    AND (NOT p_kids_friendly OR p.kids_friendly = TRUE)
  ORDER BY distance_m ASC;
$$;
